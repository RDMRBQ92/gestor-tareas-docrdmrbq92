import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatNumber } from '../constants.js';

const FOLDERS = [
  { id: 'in:inbox', label: 'Recibidos' },
  { id: 'in:inbox is:unread', label: 'No leídos' },
  { id: 'is:starred', label: 'Destacados' },
  { id: 'in:anywhere', label: 'Todo el correo' },
];

const MAX_DESCRIPTION = 8000;

function shortDate(iso) {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

// Datos iniciales de una tarea creada a partir de un correo
export function taskFromEmail(msg) {
  const header = `Correo de ${msg.from.name} <${msg.from.email}> · ${formatDateTime(msg.date)}`;
  const files = msg.attachments?.length ? `\nAdjuntos (en Gmail): ${msg.attachments.join(', ')}` : '';
  let body = msg.text || '';
  if (body.length > MAX_DESCRIPTION) body = `${body.slice(0, MAX_DESCRIPTION)}\n[…texto recortado; ver el correo completo en Gmail]`;
  return {
    title: msg.subject.slice(0, 150),
    description: `${header}${files}\n\n${body}`,
    origin: 'email',
    emailRef: {
      messageId: msg.id,
      threadId: msg.threadId,
      from: `${msg.from.name} <${msg.from.email}>`,
      subject: msg.subject,
      date: msg.date,
      account: msg.account ?? '',
      link: msg.link ?? '',
    },
  };
}

// Bandeja de Gmail: lista de correos, vista previa y conversión en tarea.
export default function InboxView({ gmail, tasks, userEmail, onConvert, onOpenTask }) {
  const [status, setStatus] = useState(null);
  const [folder, setFolder] = useState(FOLDERS[0].id);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(FOLDERS[0].id);
  const [list, setList] = useState({ messages: [], nextPageToken: null });
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  // Correos que ya son tareas: id del mensaje → tarea
  const converted = useMemo(() => {
    const map = new Map();
    for (const t of tasks) if (t.emailRef?.messageId) map.set(t.emailRef.messageId, t);
    return map;
  }, [tasks]);

  const handleError = useCallback((err) => {
    setError(err.message);
    if (err.code === 'reauth' || err.code === 'not-connected') {
      setStatus((s) => ({ ...s, connected: false }));
    }
  }, []);

  useEffect(() => {
    if (!gmail) return;
    gmail.status().then(setStatus).catch(handleError);
  }, [gmail, handleError]);

  const load = useCallback(async (q, pageToken) => {
    setLoading(true);
    setError('');
    try {
      const res = await gmail.list({ query: q, pageToken });
      setList((prev) => (pageToken
        ? { messages: [...prev.messages, ...res.messages], nextPageToken: res.nextPageToken }
        : res));
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [gmail, handleError]);

  useEffect(() => {
    if (status?.connected) load(query);
  }, [status?.connected, query, load]);

  useEffect(() => {
    if (!selected) return setPreview(null);
    let cancelled = false;
    setPreview({ loading: true });
    gmail.get(selected)
      .then((m) => { if (!cancelled) setPreview(m); })
      .catch((err) => { if (!cancelled) { setPreview(null); handleError(err); } });
    return () => { cancelled = true; };
  }, [selected, gmail, handleError]);

  const connect = async () => {
    setConnecting(true);
    setError('');
    try {
      setStatus({ configured: true, ...(await gmail.connect(userEmail)) });
    } catch (err) {
      if (err.code !== 'cancelled') handleError(err);
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    if (!confirm('¿Desconectar Gmail de esta aplicación? Podrás volver a conectarlo cuando quieras.')) return;
    try {
      setStatus({ configured: true, ...(await gmail.disconnect()) });
      setList({ messages: [], nextPageToken: null });
      setSelected(null);
    } catch (err) {
      handleError(err);
    }
  };

  const applySearch = (e) => {
    e.preventDefault();
    setSelected(null);
    setQuery([folder, search.trim()].filter(Boolean).join(' '));
  };

  if (!gmail) {
    return (
      <div className="inbox-empty">
        <h2>Bandeja de Gmail</h2>
        <p>La bandeja de Gmail solo está disponible en la aplicación de escritorio para Windows.</p>
      </div>
    );
  }
  if (!status) return <p className="empty-view">Comprobando Gmail…</p>;
  if (!status.configured) {
    return (
      <div className="inbox-empty">
        <h2>Bandeja de Gmail</h2>
        <p>Falta configurar el acceso a Gmail en esta versión de la aplicación (cliente de Google Cloud).</p>
      </div>
    );
  }
  if (!status.connected) {
    return (
      <div className="inbox-empty">
        <h2>Conecta tu Gmail</h2>
        <p>
          Conecta tu cuenta para ver aquí tus correos y convertirlos en tareas con un clic.
          La aplicación solo <strong>lee</strong> el correo: no envía, borra ni modifica nada.
        </p>
        <button className="btn primary google-btn" onClick={connect} disabled={connecting}>
          {connecting ? 'Esperando…' : 'Conectar Gmail'}
        </button>
        {connecting && (
          <p className="muted small-text">
            Se ha abierto tu navegador. Elige tu cuenta, marca la casilla de Gmail y acepta.{' '}
            <button className="link" onClick={() => gmail.cancel().catch(() => {})}>Cancelar</button>
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );
  }

  const existing = preview && !preview.loading ? converted.get(preview.id) : null;

  return (
    <div className="inbox">
      <div className="inbox-bar">
        <form className="inbox-search" onSubmit={applySearch}>
          <select
            value={folder}
            onChange={(e) => {
              setFolder(e.target.value);
              setSelected(null);
              setQuery([e.target.value, search.trim()].filter(Boolean).join(' '));
            }}
            aria-label="Carpeta"
          >
            {FOLDERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
          <input
            type="search"
            placeholder="Buscar en Gmail (p. ej. from:calidad curso)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn ghost small" type="submit">Buscar</button>
          <button className="btn ghost small" type="button" onClick={() => load(query)} disabled={loading}>
            ↻ Actualizar
          </button>
        </form>
        <div className="inbox-account">
          <span className="muted">✉ {status.email}</span>
          <button className="link" onClick={disconnect}>Desconectar</button>
        </div>
      </div>

      {error && <div className="banner error-banner inline" role="alert">{error}</div>}

      <div className="inbox-panes">
        <ul className="mail-list" aria-label="Correos">
          {list.messages.map((m) => {
            const task = converted.get(m.id);
            return (
              <li key={m.id}>
                <button
                  className={`mail-item${m.unread ? ' unread' : ''}${selected === m.id ? ' active' : ''}`}
                  onClick={() => setSelected(m.id)}
                >
                  <div className="mail-top">
                    <span className="mail-from">{m.from.name}</span>
                    <span className="mail-date">{shortDate(m.date)}</span>
                  </div>
                  <div className="mail-subject">{m.subject}</div>
                  <div className="mail-snippet">{m.snippet}</div>
                  {task && <span className="mail-task">✓ Tarea {formatNumber(task.number)}</span>}
                </button>
              </li>
            );
          })}
          {!loading && list.messages.length === 0 && <li className="empty">No hay correos.</li>}
          {loading && <li className="empty">Cargando correos…</li>}
          {!loading && list.nextPageToken && (
            <li className="more">
              <button className="btn ghost small" onClick={() => load(query, list.nextPageToken)}>Cargar más</button>
            </li>
          )}
        </ul>

        <section className="mail-preview" aria-live="polite">
          {!preview && <p className="empty">Selecciona un correo para verlo.</p>}
          {preview?.loading && <p className="empty">Abriendo correo…</p>}
          {preview && !preview.loading && (
            <>
              <header className="preview-head">
                <h2>{preview.subject}</h2>
                <p>
                  <strong>{preview.from.name}</strong> <span className="muted">&lt;{preview.from.email}&gt;</span>
                </p>
                <p className="muted small-text">
                  {formatDateTime(preview.date)}{preview.to ? ` · Para: ${preview.to}` : ''}
                </p>
                {preview.attachments.length > 0 && (
                  <p className="muted small-text">📎 {preview.attachments.join(', ')}</p>
                )}
                <div className="preview-actions">
                  {existing ? (
                    <button className="btn primary" onClick={() => onOpenTask(existing.id)}>
                      Ver tarea {formatNumber(existing.number)}
                    </button>
                  ) : (
                    <button className="btn primary" onClick={() => onConvert(taskFromEmail(preview))}>
                      + Convertir en tarea
                    </button>
                  )}
                  {preview.link && (
                    <a className="btn ghost" href={preview.link} target="_blank" rel="noreferrer">Abrir en Gmail ↗</a>
                  )}
                </div>
              </header>
              <div className="preview-body">{preview.text || <span className="muted">(correo sin texto)</span>}</div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
