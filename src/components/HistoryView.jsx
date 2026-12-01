import { useMemo, useState } from 'react';
import {
  ORIGINS, STATUSES, categoryOf, formatDate, formatDateTime, formatNumber, statusOf, userName,
} from '../constants.js';
import { todayISO } from '../dates.js';
import { exportActivity, exportTasks } from '../exporters.js';

const COLUMNS = [
  { id: 'number', label: 'Nº', get: (t) => t.number },
  { id: 'title', label: 'Título', get: (t) => t.title.toLowerCase() },
  { id: 'category', label: 'Categoría', get: (t) => categoryOf(t.category)?.code },
  { id: 'status', label: 'Estado', get: (t) => statusOf(t.status)?.code },
  { id: 'assignee', label: 'Responsable', get: (t) => userName(t.assignee) },
  { id: 'reviewer', label: 'Revisor', get: (t) => (t.reviewer ? userName(t.reviewer) : '') },
  { id: 'startDate', label: 'Inicio', get: (t) => t.startDate || '' },
  { id: 'dueDate', label: 'Límite', get: (t) => t.dueDate || '' },
  { id: 'progress', label: 'Avance', get: (t) => t.progress },
  { id: 'origin', label: 'Origen', get: (t) => t.origin },
  { id: 'updatedAt', label: 'Última modificación', get: (t) => t.updatedAt },
];

// Registro histórico: tabla con todas las tareas y todos sus datos,
// filtrable, ordenable y exportable a Excel.
export default function HistoryView({ tasks, onOpen }) {
  const [status, setStatus] = useState('');
  const [origin, setOrigin] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState({ col: 'number', dir: -1 });

  const rows = useMemo(() => {
    const col = COLUMNS.find((c) => c.id === sort.col);
    return tasks
      .filter((t) =>
        (!status || t.status === status) &&
        (!origin || t.origin === origin) &&
        (!from || t.createdAt.slice(0, 10) >= from) &&
        (!to || t.createdAt.slice(0, 10) <= to))
      .sort((a, b) => {
        const va = col.get(a); const vb = col.get(b);
        return (va < vb ? -1 : va > vb ? 1 : a.number - b.number) * sort.dir;
      });
  }, [tasks, status, origin, from, to, sort]);

  const today = todayISO();
  const stats = {
    total: rows.length,
    abiertas: rows.filter((t) => t.status !== 'finalizacion').length,
    finalizadas: rows.filter((t) => t.status === 'finalizacion').length,
    vencidas: rows.filter((t) => t.dueDate && t.dueDate < today && t.status !== 'finalizacion').length,
  };

  const toggleSort = (col) =>
    setSort((s) => ({ col, dir: s.col === col ? -s.dir : 1 }));

  return (
    <div className="history-view">
      <div className="stats">
        <div><strong>{stats.total}</strong><span>Tareas</span></div>
        <div><strong>{stats.abiertas}</strong><span>Abiertas</span></div>
        <div><strong>{stats.finalizadas}</strong><span>Finalizadas</span></div>
        <div className={stats.vencidas ? 'warn' : ''}><strong>{stats.vencidas}</strong><span>Vencidas</span></div>
      </div>

      <div className="history-filters">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.code}) {s.label}</option>)}
        </select>
        <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="">Cualquier origen</option>
          {Object.entries(ORIGINS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <label>Creadas desde <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>hasta <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="spacer" />
        <button className="btn ghost small" onClick={() => exportTasks(rows)} disabled={!rows.length}>
          ⬇ Exportar tareas (Excel)
        </button>
        <button className="btn ghost small" onClick={() => exportActivity(rows)} disabled={!rows.length}>
          ⬇ Exportar actividad (Excel)
        </button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.id} aria-sort={sort.col === c.id ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => toggleSort(c.id)}>
                    {c.label}{sort.col === c.id ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={COLUMNS.length} className="empty">No hay tareas con estos filtros.</td></tr>
            )}
            {rows.map((t) => {
              const overdue = t.dueDate && t.dueDate < today && t.status !== 'finalizacion';
              return (
                <tr key={t.id} onClick={() => onOpen(t.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(t.id); }}>
                  <td className="num">{formatNumber(t.number)}</td>
                  <td className="title-cell">{t.title}</td>
                  <td><span className={`chip cat-${t.category}`}>{categoryOf(t.category)?.code}) {categoryOf(t.category)?.short}</span></td>
                  <td><span className={`status-pill status-${t.status}`}>{statusOf(t.status)?.label}</span></td>
                  <td>{userName(t.assignee)}</td>
                  <td>{t.reviewer ? userName(t.reviewer) : '—'}</td>
                  <td>{formatDate(t.startDate)}</td>
                  <td className={overdue ? 'overdue' : ''}>{formatDate(t.dueDate)}</td>
                  <td>
                    <div className="mini-progress"><span style={{ width: `${t.progress}%` }} /></div>
                    {t.progress}%
                  </td>
                  <td>{t.origin === 'email' ? '✉ Correo' : 'App'}</td>
                  <td className="muted">{formatDateTime(t.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
