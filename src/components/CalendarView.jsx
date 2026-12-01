import { useMemo, useState } from 'react';
import { MONTHS, WEEKDAYS, addDays, todayISO, toISODate, weekdayMon } from '../dates.js';
import { categoryOf, formatNumber, statusOf, userName } from '../constants.js';

// Calendario mensual. Cada tarea aparece en su fecha de inicio y en su fecha
// límite. Doble clic en un día vacío crea una tarea con esa fecha límite.
export default function CalendarView({ tasks, onOpen, onCreate }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const first = toISODate(new Date(cursor.y, cursor.m, 1));
  const gridStart = addDays(first, -weekdayMon(first));
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const weeks = Math.ceil((weekdayMon(first) + daysInMonth) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const today = todayISO();

  const byDay = useMemo(() => {
    const map = {};
    const push = (day, task, kind) => (map[day] ??= []).push({ task, kind });
    for (const t of tasks) {
      if (t.startDate && t.startDate !== t.dueDate) push(t.startDate, t, 'inicio');
      if (t.dueDate) push(t.dueDate, t, 'limite');
    }
    return map;
  }, [tasks]);

  const undated = tasks.filter((t) => !t.startDate && !t.dueDate).length;

  const move = (delta) => {
    const d = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <div className="calendar">
      <div className="calendar-nav">
        <button className="btn ghost small" onClick={() => move(-1)} aria-label="Mes anterior">‹</button>
        <h2>{MONTHS[cursor.m]} {cursor.y}</h2>
        <button className="btn ghost small" onClick={() => move(1)} aria-label="Mes siguiente">›</button>
        <button
          className="btn ghost small"
          onClick={() => { const d = new Date(); setCursor({ y: d.getFullYear(), m: d.getMonth() }); }}
        >
          Hoy
        </button>
        <div className="legend">
          <span><i className="dot start" /> Inicio</span>
          <span><i className="dot due" /> Fecha límite</span>
          {undated > 0 && <span className="muted">{undated} sin fechas (no se muestran)</span>}
          <span className="muted">Doble clic en un día para crear una tarea</span>
        </div>
      </div>

      <div className="calendar-grid" style={{ gridTemplateRows: `auto repeat(${weeks}, minmax(110px, 1fr))` }}>
        {WEEKDAYS.map((w) => <div key={w} className="weekday">{w}</div>)}
        {days.map((day) => {
          const inMonth = day.slice(0, 7) === first.slice(0, 7);
          const items = byDay[day] ?? [];
          return (
            <div
              key={day}
              className={`day${inMonth ? '' : ' out'}${day === today ? ' today' : ''}${weekdayMon(day) > 4 ? ' weekend' : ''}`}
              onDoubleClick={(e) => { if (e.target === e.currentTarget || e.target.classList.contains('day-num')) onCreate({ dueDate: day }); }}
            >
              <span className="day-num">{Number(day.slice(8))}</span>
              {items.map(({ task, kind }) => (
                <button
                  key={task.id + kind}
                  className={`cal-item cat-${task.category} ${kind}${task.status === 'finalizacion' ? ' done' : ''}`}
                  onClick={() => onOpen(task.id)}
                  title={`${formatNumber(task.number)} · ${task.title}\n${categoryOf(task.category)?.label} · ${statusOf(task.status)?.label}\nResponsable: ${userName(task.assignee)}\n${kind === 'inicio' ? 'Inicio' : 'Fecha límite'}`}
                >
                  <i className={`dot ${kind === 'inicio' ? 'start' : 'due'}`} />
                  <span className="cal-num">{formatNumber(task.number)}</span> {task.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
