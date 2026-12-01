import { useMemo, useState } from 'react';
import { MONTHS, addDays, diffDays, todayISO, weekdayMon } from '../dates.js';
import { STATUSES, categoryOf, formatDate, formatNumber, statusOf, userName } from '../constants.js';

const ZOOMS = {
  dias: { label: 'Días', dayW: 32 },
  semanas: { label: 'Semanas', dayW: 14 },
  meses: { label: 'Meses', dayW: 5 },
};

// Diagrama de Gantt: una fila por tarea, barra desde la fecha de inicio a la
// fecha límite, rellena según el % de avance. La línea roja marca hoy.
export default function GanttView({ tasks, onOpen }) {
  const [zoom, setZoom] = useState('semanas');
  const [hideDone, setHideDone] = useState(false);
  const { dayW } = ZOOMS[zoom];
  const today = todayISO();

  const rows = useMemo(() => tasks
    .filter((t) => (t.startDate || t.dueDate) && !(hideDone && t.status === 'finalizacion'))
    .map((t) => {
      const start = t.startDate || t.dueDate;
      const end = t.dueDate || t.startDate;
      return { task: t, start, end: end < start ? start : end, estimated: !t.startDate || !t.dueDate };
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.task.number - b.task.number), [tasks, hideDone]);

  const undated = tasks.filter((t) => !t.startDate && !t.dueDate);

  if (rows.length === 0) {
    return <p className="empty-view">No hay tareas con fechas para mostrar en el Gantt.</p>;
  }

  // Rango visible: desde la primera fecha hasta la última, con margen, incluyendo hoy
  const minDate = [today, ...rows.map((r) => r.start)].sort()[0];
  const maxDate = [today, ...rows.map((r) => r.end)].sort().at(-1);
  const from = addDays(minDate, -(weekdayMon(minDate) + 7)); // empieza en lunes
  const total = diffDays(from, maxDate) + 14;
  const days = Array.from({ length: total }, (_, i) => addDays(from, i));
  const width = total * dayW;

  // Cabecera de meses
  const months = [];
  for (const d of days) {
    const key = d.slice(0, 7);
    if (months.at(-1)?.key === key) months.at(-1).span += 1;
    else months.push({ key, span: 1 });
  }

  const x = (iso) => diffDays(from, iso) * dayW;
  const overdue = (t) => t.dueDate && t.dueDate < today && t.status !== 'finalizacion';

  return (
    <div className="gantt-wrap">
      <div className="gantt-controls">
        <div className="segmented" role="group" aria-label="Escala">
          {Object.entries(ZOOMS).map(([id, z]) => (
            <button key={id} className={zoom === id ? 'active' : ''} onClick={() => setZoom(id)}>{z.label}</button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
          Ocultar finalizadas
        </label>
        <div className="legend">
          {STATUSES.map((s) => (
            <span key={s.id}><i className={`dot status-${s.id}`} /> {s.label}</span>
          ))}
          <span><i className="dot today-dot" /> Hoy</span>
        </div>
      </div>

      <div className="gantt">
        <div className="gantt-grid" style={{ gridTemplateColumns: `300px ${width}px` }}>
          {/* Cabecera */}
          <div className="g-label g-head">Tarea</div>
          <div className="g-head g-timeline-head" style={{ width }}>
            <div className="g-months">
              {months.map((m) => {
                const [y, mm] = m.key.split('-').map(Number);
                return (
                  <div key={m.key} style={{ width: m.span * dayW }}>
                    {m.span * dayW > 60 ? `${MONTHS[mm - 1]} ${y}` : MONTHS[mm - 1].slice(0, 3)}
                  </div>
                );
              })}
            </div>
            <div className="g-days">
              {days.map((d) => (
                <div
                  key={d}
                  className={`${weekdayMon(d) > 4 ? 'weekend' : ''}${d === today ? ' is-today' : ''}`}
                  style={{ width: dayW }}
                >
                  {zoom === 'dias' ? Number(d.slice(8)) : zoom === 'semanas' && weekdayMon(d) === 0 ? Number(d.slice(8)) : ''}
                </div>
              ))}
            </div>
          </div>

          {/* Filas */}
          {rows.map(({ task, start, end, estimated }) => {
            const left = x(start);
            const w = (diffDays(start, end) + 1) * dayW;
            return [
              <button key={task.id + 'l'} className="g-label g-row-label" onClick={() => onOpen(task.id)}>
                <span className={`chip cat-${task.category}`}>{categoryOf(task.category)?.short}</span>
                <span className="g-num">{formatNumber(task.number)}</span>
                <span className="g-title">{task.title}</span>
                <span className="g-who">{userName(task.assignee)}</span>
              </button>,
              <div key={task.id + 't'} className="g-track" style={{ width, '--day': `${dayW}px` }}>
                <div className="g-today" style={{ left: x(today) + dayW / 2 }} />
                <button
                  className={`g-bar status-${task.status}${estimated ? ' estimated' : ''}${overdue(task) ? ' overdue' : ''}`}
                  style={{ left, width: Math.max(w, 8) }}
                  onClick={() => onOpen(task.id)}
                  title={`${formatNumber(task.number)} · ${task.title}\n${formatDate(start)} → ${formatDate(end)}${estimated ? ' (falta una fecha)' : ''}\n${statusOf(task.status)?.label} · ${task.progress}%${overdue(task) ? '\n⚠ Fecha límite superada' : ''}`}
                >
                  <span className="g-fill" style={{ width: `${task.progress}%` }} />
                  {w > 60 && <span className="g-pct">{task.progress}%</span>}
                </button>
              </div>,
            ];
          })}
        </div>
      </div>

      {undated.length > 0 && (
        <p className="muted gantt-note">
          {undated.length} tarea(s) sin fechas no aparecen en el Gantt:{' '}
          {undated.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ', '}
              <button className="link" onClick={() => onOpen(t.id)}>{formatNumber(t.number)}</button>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
