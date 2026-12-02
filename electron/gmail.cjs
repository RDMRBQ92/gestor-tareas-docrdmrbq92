// Acceso a Gmail desde la app de escritorio (proceso principal).
//
// - Autorización OAuth de Google para apps de escritorio: se abre el
//   navegador del sistema, el usuario acepta y Google redirige a un servidor
//   temporal en 127.0.0.1 (flujo "loopback" con PKCE).
// - El token de renovación se guarda cifrado con el sistema operativo
//   (safeStorage: DPAPI en Windows) en la carpeta de datos de la app.
// - La interfaz nunca recibe los tokens: solo pide listas y mensajes.
// - Las peticiones usan net.fetch de Electron, que respeta el proxy del sistema.

const { app, net, safeStorage, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/gmail.readonly',
];
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const AUTH_TIMEOUT_MS = 5 * 60 * 1000;

function loadClient() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'google-oauth.json'), 'utf8'));
    if (cfg.clientId && !cfg.clientId.startsWith('PEGAR') && cfg.clientSecret) return cfg;
  } catch {
    /* sin configurar */
  }
  return null;
}

const tokenFile = () => path.join(app.getPath('userData'), 'gmail-token.bin');

class GmailError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

let cache = null; // { refreshToken, email, accessToken, expiresAt }
let pendingAuth = null; // { server, timer, reject }

function readSaved() {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(tokenFile());
    const json = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
    const { refreshToken, email } = JSON.parse(json);
    if (refreshToken) cache = { refreshToken, email };
  } catch {
    cache = null;
  }
  return cache;
}

function save(data) {
  const json = JSON.stringify({ refreshToken: data.refreshToken, email: data.email });
  const out = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json, 'utf8');
  fs.mkdirSync(path.dirname(tokenFile()), { recursive: true });
  fs.writeFileSync(tokenFile(), out, { mode: 0o600 });
  cache = data;
}

function forget() {
  cache = null;
  try { fs.unlinkSync(tokenFile()); } catch { /* ya no existe */ }
}

async function postForm(url, params) {
  const res = await net.fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

const emailFromIdToken = (idToken) => {
  try {
    return JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8')).email ?? '';
  } catch {
    return '';
  }
};

// ---------- Autorización ----------

function cancelPendingAuth(reason) {
  if (!pendingAuth) return;
  const { server, timer, reject } = pendingAuth;
  pendingAuth = null;
  clearTimeout(timer);
  server.close();
  reject(new GmailError('cancelled', reason));
}

function connect(loginHint) {
  const client = loadClient();
  if (!client) throw new GmailError('not-configured', 'Falta configurar el cliente de Google para Gmail.');
  cancelPendingAuth('Se ha iniciado un nuevo intento de conexión.');

  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(24).toString('hex');

  return new Promise((resolve, reject) => {
    const page = (title, text) =>
      `<!doctype html><meta charset="utf-8"><title>${title}</title>` +
      '<body style="font-family:Segoe UI,system-ui,sans-serif;display:grid;place-items:center;min-height:90vh">' +
      `<div style="max-width:420px;text-align:center"><h2>${title}</h2><p>${text}</p></div>`;

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/') return res.writeHead(404).end();
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');
      if (url.searchParams.get('state') !== state || (!code && !error)) {
        return res.writeHead(400).end();
      }
      const finish = (fn) => {
        clearTimeout(pendingAuth?.timer);
        pendingAuth = null;
        server.close();
        fn();
      };
      if (error) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(page('Conexión cancelada', 'No se ha dado acceso a Gmail. Puedes cerrar esta pestaña.'));
        return finish(() => reject(new GmailError('denied', 'No se ha dado permiso para acceder a Gmail.')));
      }
      try {
        const { ok, body } = await postForm(TOKEN_URL, {
          code,
          client_id: client.clientId,
          client_secret: client.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: verifier,
        });
        if (!ok || !body.refresh_token) {
          throw new GmailError('token', `Google no ha devuelto el permiso (${body.error_description ?? body.error ?? 'sin detalle'}).`);
        }
        const granted = String(body.scope ?? '').split(' ');
        if (!granted.includes('https://www.googleapis.com/auth/gmail.readonly')) {
          throw new GmailError('scope', 'No se marcó la casilla para leer el correo de Gmail. Vuelve a conectar y márcala.');
        }
        const data = {
          refreshToken: body.refresh_token,
          email: emailFromIdToken(body.id_token ?? ''),
          accessToken: body.access_token,
          expiresAt: Date.now() + (body.expires_in - 60) * 1000,
        };
        save(data);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(page('¡Gmail conectado!', 'Ya puedes cerrar esta pestaña y volver al Gestor de Tareas.'));
        finish(() => resolve({ connected: true, email: data.email }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(page('No se ha podido conectar', 'Vuelve a la aplicación para ver el detalle.'));
        finish(() => reject(err));
      }
    });

    let redirectUri = '';
    server.listen(0, '127.0.0.1', () => {
      redirectUri = `http://127.0.0.1:${server.address().port}`;
      const params = new URLSearchParams({
        client_id: client.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES.join(' '),
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state,
      });
      if (loginHint) params.set('login_hint', loginHint);
      const timer = setTimeout(
        () => cancelPendingAuth('Se ha agotado el tiempo para conectar Gmail. Vuelve a intentarlo.'),
        AUTH_TIMEOUT_MS
      );
      pendingAuth = { server, timer, reject };
      shell.openExternal(`${AUTH_URL}?${params}`);
    });
    server.on('error', (err) => reject(new GmailError('server', err.message)));
  });
}

async function disconnect() {
  const saved = readSaved();
  forget();
  if (saved?.refreshToken) {
    await postForm(REVOKE_URL, { token: saved.refreshToken }).catch(() => {});
  }
  return { connected: false };
}

async function accessToken() {
  const saved = readSaved();
  if (!saved) throw new GmailError('not-connected', 'Gmail no está conectado.');
  if (saved.accessToken && Date.now() < saved.expiresAt) return saved.accessToken;
  const client = loadClient();
  if (!client) throw new GmailError('not-configured', 'Falta configurar el cliente de Google para Gmail.');
  const { ok, body } = await postForm(TOKEN_URL, {
    client_id: client.clientId,
    client_secret: client.clientSecret,
    refresh_token: saved.refreshToken,
    grant_type: 'refresh_token',
  });
  if (!ok) {
    if (body.error === 'invalid_grant') {
      forget();
      throw new GmailError('reauth', 'El permiso de Gmail ha caducado o se ha retirado. Vuelve a conectar Gmail.');
    }
    throw new GmailError('token', `No se ha podido renovar el acceso a Gmail (${body.error ?? 'error'}).`);
  }
  cache = { ...saved, accessToken: body.access_token, expiresAt: Date.now() + (body.expires_in - 60) * 1000 };
  return cache.accessToken;
}

async function api(pathAndQuery) {
  const token = await accessToken();
  const res = await net.fetch(`${API}${pathAndQuery}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    cache = { ...cache, accessToken: null, expiresAt: 0 };
    throw new GmailError('reauth', 'Gmail ha rechazado el acceso. Vuelve a conectar Gmail.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.error?.message ?? `HTTP ${res.status}`;
    if (/has not been used|is disabled/i.test(msg)) {
      throw new GmailError('api-disabled', 'La API de Gmail no está activada en el proyecto de Google Cloud.');
    }
    throw new GmailError('api', `Error de Gmail: ${msg}`);
  }
  return body;
}

// ---------- Lectura de mensajes ----------

const header = (headers, name) =>
  headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

function parseFrom(value) {
  const m = value.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || m[2], email: m[2] } : { name: value, email: value };
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

async function list({ query = '', pageToken = '' } = {}) {
  const params = new URLSearchParams({ maxResults: '25', q: query || 'in:inbox' });
  if (pageToken) params.set('pageToken', pageToken);
  const res = await api(`/messages?${params}`);
  const ids = res.messages ?? [];
  const messages = await mapLimit(ids, 8, async ({ id }) => {
    const m = await api(`/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
    const h = m.payload?.headers;
    return {
      id: m.id,
      threadId: m.threadId,
      from: parseFrom(header(h, 'From')),
      subject: header(h, 'Subject') || '(sin asunto)',
      date: new Date(Number(m.internalDate)).toISOString(),
      snippet: decodeEntities(m.snippet ?? ''),
      unread: (m.labelIds ?? []).includes('UNREAD'),
    };
  });
  return { messages, nextPageToken: res.nextPageToken ?? null };
}

const decodeB64 = (data) => Buffer.from(data ?? '', 'base64url').toString('utf8');

function findPart(part, mime) {
  if (!part) return null;
  if (part.mimeType === mime && part.body?.data) return part;
  for (const p of part.parts ?? []) {
    const found = findPart(p, mime);
    if (found) return found;
  }
  return null;
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

// Convierte HTML en texto plano (nunca se muestra HTML del correo en la app)
function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|tr|li|h[1-6]|table|blockquote)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function get(id) {
  if (!/^[A-Za-z0-9_-]+$/.test(String(id))) throw new GmailError('api', 'Identificador de mensaje no válido.');
  const m = await api(`/messages/${id}?format=full`);
  const h = m.payload?.headers;
  const plain = findPart(m.payload, 'text/plain');
  const html = findPart(m.payload, 'text/html');
  const text = plain ? decodeB64(plain.body.data) : html ? htmlToText(decodeB64(html.body.data)) : decodeEntities(m.snippet ?? '');
  const attachments = [];
  (function walk(p) {
    if (!p) return;
    if (p.filename) attachments.push(p.filename);
    (p.parts ?? []).forEach(walk);
  })(m.payload);
  const account = readSaved()?.email ?? '';
  return {
    id: m.id,
    threadId: m.threadId,
    from: parseFrom(header(h, 'From')),
    to: header(h, 'To'),
    subject: header(h, 'Subject') || '(sin asunto)',
    date: new Date(Number(m.internalDate)).toISOString(),
    text: text.replace(/\r\n/g, '\n').trim(),
    attachments,
    account,
    link: `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(account)}#all/${m.threadId}`,
  };
}

function status() {
  if (!loadClient()) return { configured: false, connected: false };
  const saved = readSaved();
  return { configured: true, connected: Boolean(saved), email: saved?.email ?? '' };
}

// Registra los canales IPC. Los errores se devuelven como datos para que la
// interfaz pueda distinguir el caso (p. ej. volver a conectar).
function registerGmail(ipcMain) {
  const wrap = (fn) => async (_event, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      return { ok: false, code: err.code ?? 'error', message: err.message ?? String(err) };
    }
  };
  ipcMain.handle('gmail:status', wrap(() => status()));
  ipcMain.handle('gmail:connect', wrap((hint) => connect(typeof hint === 'string' ? hint : '')));
  ipcMain.handle('gmail:cancel', wrap(() => cancelPendingAuth('Conexión cancelada.')));
  ipcMain.handle('gmail:disconnect', wrap(() => disconnect()));
  ipcMain.handle('gmail:list', wrap((opts) => list({
    query: typeof opts?.query === 'string' ? opts.query.slice(0, 500) : '',
    pageToken: typeof opts?.pageToken === 'string' ? opts.pageToken : '',
  })));
  ipcMain.handle('gmail:get', wrap((id) => get(id)));
}

module.exports = { registerGmail };
