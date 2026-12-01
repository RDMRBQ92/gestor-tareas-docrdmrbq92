import { useEffect, useMemo, useState } from 'react';
import { createLocalStore } from './data/localStore.js';
import { CATEGORIES, USERS } from './constants.js';
import KanbanBoard from './components/KanbanBoard.jsx';
import TaskModal from './components/TaskModal.jsx';
import CalendarView from './components/CalendarView.jsx';
import GanttView from './components/GanttView.jsx';
import HistoryView from './components/HistoryView.jsx';

const store = createLocalStore();
const USER_KEY = 'gestor-tareas-doc.user';

const VIEWS = [
  { id: 'kanban', label: 'Kanban', ready: true },
  { id: 'calendario', label: 'Calendario', ready: true },
  { id: 'gantt', label: 'Gantt', ready: true },
  { id: 'historico', label: 'Histórico', ready: true },
  { id: 'bandeja', label: 'Bandeja Gmail', ready: false },
];

function readUser() {
  try {
    return localStorage.getItem(USER_KEY) || USERS[0].id;
  } catch {
    return USERS[0].id;
  }
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [currentUser, setCurrentUser] = useState(readUser);
  const [view, setView] = useState('kanban');
  const [editing, setEditing] = useState(null); // null | { id } | { defaults } para una nueva
  const [filters, setFilters] = useState({ category: '', person: '', search: '' });

  useEffect(() => store.subscribe(setTasks), []);

  const changeUser = (id) => {
    setCurrentUser(id);
    try { localStorage.setItem(USER_KEY, id); } catch { /* opcional */ }
  };

  const visibleTasks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return tasks.filter((t) =>
      (!filters.category || t.category === filters.category) &&
      (!filters.person || t.assignee === filters.person || t.reviewer === filters.person) &&
      (!q || t.title.toLowerCase().includes(q) || String(t.number).includes(q))
    );
  }, [tasks, filters]);

  const editingTask = editing?.id ? tasks.find((t) => t.id === editing.id) : null;
  const openTask = (id) => setEditing({ id });
  const newTask = (defaults = {}) => setEditing({ defaults });

  const moveTask = (id, status) => {
    const changes = { status };
    if (status === 'finalizacion') changes.progress = 100;
    store.updateTask(id, changes, currentUser);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">DF</span>
          <div>
            <h1>Gestor de Tareas</h1>
            <p>Documentación y Formación</p>
          </div>
        </div>
        <nav className="views" aria-label="Vistas">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              className={`view-tab${v.id === view ? ' active' : ''}`}
              disabled={!v.ready}
              onClick={() => setView(v.id)}
              aria-current={v.id === view ? 'page' : undefined}
              title={v.ready ? '' : 'Disponible en una próxima fase'}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <div className="topbar-right">
          <label className="user-switch">
            <span>Usuario</span>
            <select value={currentUser} onChange={(e) => changeUser(e.target.value)}>
              {USERS.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </label>
          <button className="btn primary" onClick={() => newTask()}>+ Nueva tarea</button>
        </div>
      </header>

      <section className="toolbar">
        <input
          type="search"
          placeholder="Buscar por título o número…"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
        >
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.code}) {c.label}</option>
          ))}
        </select>
        <select
          value={filters.person}
          onChange={(e) => setFilters({ ...filters, person: e.target.value })}
        >
          <option value="">Todas las personas</option>
          {USERS.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <span className="count">{visibleTasks.length} de {tasks.length} tareas</span>
        <button
          className="btn ghost small"
          onClick={() => {
            if (confirm('¿Restablecer los datos de ejemplo? Se borrarán los cambios locales.')) store.resetDemo();
          }}
        >
          Restablecer demo
        </button>
      </section>

      <main>
        {view === 'kanban' && <KanbanBoard tasks={visibleTasks} onOpen={openTask} onMove={moveTask} />}
        {view === 'calendario' && <CalendarView tasks={visibleTasks} onOpen={openTask} onCreate={newTask} />}
        {view === 'gantt' && <GanttView tasks={visibleTasks} onOpen={openTask} />}
        {view === 'historico' && <HistoryView tasks={visibleTasks} onOpen={openTask} />}
      </main>

      {editing && (
        <TaskModal
          key={editing.id ?? 'new'}
          task={editingTask}
          defaults={editing.defaults}
          currentUser={currentUser}
          onClose={() => setEditing(null)}
          onCreate={(data) => store.createTask(data, currentUser)}
          onUpdate={(id, changes) => store.updateTask(id, changes, currentUser)}
          onComment={(id, text) => store.addComment(id, text, currentUser)}
        />
      )}
    </div>
  );
}
