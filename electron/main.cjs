// Proceso principal de la app de escritorio (Electron).
//
// La interfaz se sirve desde un pequeño servidor local en http://localhost:PORT
// (solo accesible desde este equipo). Así:
//  - Firebase la reconoce como "localhost", dominio autorizado por defecto.
//  - El inicio de sesión con Google se hace en el navegador del sistema
//    (Google no lo permite dentro de ventanas de Electron) y la página puente
//    login.html devuelve las credenciales a /auth/callback.

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { registerGmail } = require('./gmail.cjs');

const PORT = 47321; // fijo: la sesión guardada depende del origen (puerto incluido)
const ORIGIN = `http://localhost:${PORT}`;
const DIST = path.join(__dirname, '..', 'dist');
const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

let win = null;
let pendingSignIn = null; // { state, resolve, reject, timer }

function finishSignIn(error, value) {
  if (!pendingSignIn) return;
  const { resolve, reject, timer } = pendingSignIn;
  clearTimeout(timer);
  pendingSignIn = null;
  if (error) reject(error);
  else resolve(value);
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function handleCallback(req, res) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 64 * 1024) req.destroy();
  });
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      const valid = pendingSignIn && safeEqual(data.state, pendingSignIn.state) &&
        typeof data.idToken === 'string';
      if (!valid) {
        res.writeHead(400).end();
        return;
      }
      finishSignIn(null, { idToken: data.idToken, accessToken: data.accessToken ?? null });
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
      if (win) {
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
      }
    } catch {
      res.writeHead(400).end();
    }
  });
}

function handleRequest(req, res) {
  const url = new URL(req.url, ORIGIN);

  if (url.pathname === '/auth/callback') {
    if (req.method === 'POST') return handleCallback(req, res);
    return res.writeHead(405).end();
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();

  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return res.writeHead(400).end();
  }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST + path.sep)) return res.writeHead(403).end();

  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end('No encontrado');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

// Escucha solo en la interfaz local (IPv4 e IPv6, porque "localhost" puede
// resolverse a cualquiera de las dos). Nunca es accesible desde la red.
function startServer() {
  const listenOn = (host) => new Promise((resolve) => {
    const server = http.createServer(handleRequest);
    server.once('error', (error) => resolve({ host, error }));
    server.listen(PORT, host, () => resolve({ host }));
  });
  return Promise.all([listenOn('127.0.0.1'), listenOn('::1')]);
}

ipcMain.handle('google-sign-in', () => {
  finishSignIn(new Error('Se ha iniciado un nuevo intento de inicio de sesión.'));
  const state = crypto.randomBytes(24).toString('hex');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => finishSignIn(new Error('Se ha agotado el tiempo para iniciar sesión. Vuelve a intentarlo.')),
      SIGN_IN_TIMEOUT_MS
    );
    pendingSignIn = { state, resolve, reject, timer };
    shell.openExternal(`${ORIGIN}/login.html?state=${state}`);
  });
});

registerGmail(ipcMain);

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: 'Gestor de Tareas · Documentación y Formación',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.once('ready-to-show', () => win.show());

  // Los enlaces externos se abren en el navegador, nunca dentro de la app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(ORIGIN)) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  win.loadURL(`${ORIGIN}/index.html`);
  win.on('closed', () => { win = null; });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    const results = await startServer();
    const ipv4 = results.find((r) => r.host === '127.0.0.1');
    if (ipv4.error) {
      dialog.showErrorBox(
        'No se puede iniciar el Gestor de Tareas',
        `El puerto ${PORT} está ocupado por otro programa (${ipv4.error.code}).\n` +
        'Cierra otras copias de la aplicación y vuelve a intentarlo.'
      );
      app.quit();
      return;
    }
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
