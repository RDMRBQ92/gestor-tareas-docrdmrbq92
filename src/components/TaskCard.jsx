import { categoryOf, formatDate, formatNumber, todayISO, userName } from '../constants.js';

const initials = (id) => userName(id).slice(0, 1).toUpperCase();

export default function TaskCard({ task, onOpen }) {
  const cat = categoryOf(task.category);
  const overdue = task.dueDate && task.dueDate < todayISO() && task.status !== 'finalizacion';

  return (
    <article
      className={`card cat-${task.category}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
      tabIndex={0}
      role="button"
      aria-label={`Abrir tarea ${formatNumber(task.number)}: ${task.title}`}
    >
      <div className="card-top">
        <span className="card-number">{formatNumber(task.number)}</span>
        <span className={`chip cat-${task.category}`}>{cat?.code}) {cat?.short}</span>
        {task.origin === 'email' && <span className="origin" title="Creada desde un correo">✉</span>}
      </div>
      <h3>{task.title}</h3>
      <div className="progress" aria-label={`Avance ${task.progress}%`}>
        <span style={{ width: `${task.progress}%` }} />
      </div>
      <div className="card-bottom">
        <div className="people">
          <span className="avatar" title={`Responsable: ${userName(task.assignee)}`}>
            {initials(task.assignee)}
          </span>
          {task.reviewer && (
            <span className="avatar reviewer" title={`Revisor: ${userName(task.reviewer)}`}>
              {initials(task.reviewer)}
            </span>
          )}
        </div>
        <div className="meta">
          {task.comments.length > 0 && <span title="Comentarios">💬 {task.comments.length}</span>}
          {task.dueDate && (
            <span className={overdue ? 'due overdue' : 'due'} title={overdue ? 'Fecha límite superada' : 'Fecha límite'}>
              {formatDate(task.dueDate)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
