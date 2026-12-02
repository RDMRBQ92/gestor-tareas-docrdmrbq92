import { useEffect, useState } from 'react';
import {
  CATEGORIES, ORIGINS, STATUSES, getUsers,
  formatDateTime, formatNumber, userName,
} from '../constants.js';

const EMPTY = {
  title: '', description: '', category: '', status: 'generacion',
  assignee: '', reviewer: '', startDate: '', dueDate: '', progress: 0,
};

const EDITABLE = Object.keys(EMPTY);

export default function TaskModal({ task, defaults, currentUser, onClose, onCreate, onUpdate, onComment }) {
  const isNew = !task;
  const emailRef = task?.emailRef ?? defaults?.emailRef ?? null;
  const [tab, setTab] = useState('detalles');
  const [form, setForm] = useState(() =>
    isNew
      ? { ...EMPTY, assignee: currentUser, ...defaults }
      : Object.fromEntries(EDITABLE.map((k) => [k, task[k] ?? '']))
  );
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('El título es obligatorio.');
    if (!form.category) return setError('Elige una categoría.');
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) {
      return setError('La fecha límite no puede ser anterior a la de inicio.');
    }
    setSaving(true);
    try {
      if (isNew) await onCreate(form);
      else await onUpdate(task.id, { ...form, title: form.title.trim() });
      onClose();
    } catch (err) {
      setError(`No se ha podido guardar: ${err?.message ?? err}`);
      setSaving(false);
    }
  };

  const sendComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await onComment(task.id, comment);
      setComment('');
    } catch (err) {
      setError(`No se ha podido enviar el comentario: ${err?.message ?? err}`);
    }
  };

  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header className="modal-head">
          <div>
            <span className="modal-number">{isNew ? 'Nueva tarea' : formatNumber(task.number)}</span>
            <h2 id="modal-title">{isNew ? 'Crear tarea' : task.title}</h2>
            {!isNew && (
              <p className="modal-sub">
                Creada por {userName(task.createdBy)} · {formatDateTime(task.createdAt)} · {ORIGINS[task.origin]}
              </p>
            )}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>

        {!isNew && (
          <nav className="tabs">
            {[
              ['detalles', 'Detalles'],
              ['comentarios', `Comentarios (${task.comments.length})`],
              ['historial', `Historial (${task.history.length})`],
            ].map(([id, label]) => (
              <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
            ))}
          </nav>
        )}

        {tab === 'detalles' && (
          <form className="form" onSubmit={save}>
            {emailRef && (
              <div className="email-ref full">
                <span>✉ {isNew ? 'Se creará a partir del correo de' : 'Creada a partir del correo de'} <strong>{emailRef.from}</strong> · {formatDateTime(emailRef.date)}</span>
                {emailRef.link && <a href={emailRef.link} target="_blank" rel="noreferrer">Abrir en Gmail ↗</a>}
              </div>
            )}
            <label className="full">
              Título *
              <input value={form.title} onChange={set('title')} autoFocus={isNew} maxLength={150} />
            </label>
            <label className="full">
              Descripción
              <textarea rows={emailRef ? 8 : 4} value={form.description} onChange={set('description')} />
            </label>
            <label>
              Categoría *
              <select value={form.category} onChange={set('category')}>
                <option value="">Elegir…</option>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.code}) {c.label}</option>)}
              </select>
            </label>
            <label>
              Estado
              <select value={form.status} onChange={set('status')}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.code}) {s.label}</option>)}
              </select>
            </label>
            <label>
              Responsable (ejecución)
              <select value={form.assignee} onChange={set('assignee')}>
                {getUsers().map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === currentUser ? ' (yo)' : ''}</option>)}
              </select>
            </label>
            <label>
              Revisor / confirmación
              <select value={form.reviewer} onChange={set('reviewer')}>
                <option value="">Sin revisor</option>
                {getUsers().map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === currentUser ? ' (yo)' : ''}</option>)}
              </select>
            </label>
            <label>
              Fecha de inicio
              <input type="date" value={form.startDate} onChange={set('startDate')} />
            </label>
            <label>
              Fecha límite
              <input type="date" value={form.dueDate} onChange={set('dueDate')} />
            </label>
            <label className="full">
              Avance: <strong>{form.progress}%</strong>
              <input type="range" min="0" max="100" step="5" value={form.progress} onChange={set('progress')} />
            </label>
            {error && <p className="error full" role="alert">{error}</p>}
            <div className="actions full">
              <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? 'Guardando…' : isNew ? 'Crear tarea' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        )}

        {tab === 'comentarios' && (
          <div className="panel">
            <ul className="comments">
              {task.comments.length === 0 && <li className="empty">Todavía no hay comentarios.</li>}
              {task.comments.map((c) => (
                <li key={c.id}>
                  <div className="comment-head">
                    <strong>{userName(c.author)}</strong>
                    <span>{formatDateTime(c.at)}</span>
                  </div>
                  <p>{c.text}</p>
                </li>
              ))}
            </ul>
            <form className="comment-form" onSubmit={sendComment}>
              <textarea
                rows={3}
                placeholder="Escribe un comentario…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <button className="btn primary" type="submit" disabled={!comment.trim()}>Comentar</button>
            </form>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        )}

        {tab === 'historial' && (
          <div className="panel">
            <ol className="history">
              {[...task.history].reverse().map((h) => (
                <li key={h.id}>
                  <div className="comment-head">
                    <strong>{h.action}</strong>
                    <span>{userName(h.user)} · {formatDateTime(h.at)}</span>
                  </div>
                  {h.details.length > 0 && (
                    <ul className="changes">
                      {h.details.map((d, i) => (
                        <li key={i}>
                          <em>{d.field}:</em> {d.from} → <strong>{d.to}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
