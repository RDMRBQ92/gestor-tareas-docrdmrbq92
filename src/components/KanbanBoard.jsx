import { useState } from 'react';
import { STATUSES } from '../constants.js';
import TaskCard from './TaskCard.jsx';

export default function KanbanBoard({ tasks, onOpen, onMove }) {
  const [dragOver, setDragOver] = useState(null);

  return (
    <div className="board">
      {STATUSES.map((s) => {
        const items = tasks
          .filter((t) => t.status === s.id)
          .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.number - b.number);
        return (
          <section
            key={s.id}
            className={`column status-${s.id}${dragOver === s.id ? ' drag-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(s.id); }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const id = e.dataTransfer.getData('text/plain');
              const task = tasks.find((t) => t.id === id);
              if (task && task.status !== s.id) onMove(id, s.id);
            }}
          >
            <header className="column-head">
              <span className="column-code">{s.code}</span>
              <h2>{s.label}</h2>
              <span className="column-count">{items.length}</span>
            </header>
            <div className="column-body">
              {items.map((t) => (
                <TaskCard key={t.id} task={t} onOpen={() => onOpen(t.id)} />
              ))}
              {items.length === 0 && <p className="empty">Arrastra aquí una tarea</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
