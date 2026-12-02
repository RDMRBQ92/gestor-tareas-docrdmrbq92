import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, ROLES, getUsers, setUsers, userName } from './constants.js';
import KanbanBoard from './components/KanbanBoard.jsx';
import TaskModal from './components/TaskModal.jsx';
import CalendarView from './components/CalendarView.jsx';
import GanttView from './components/GanttView.jsx';
import HistoryView from './components/HistoryView.jsx';
import InboxView from './components/InboxView.jsx';

const VIEWS = [
  { id: 'kanban', label: 'Kanban', ready: true },
  { id: 'calendario', label: 'Calendario', ready: true },
  { id: 'gantt', label: 'Gantt', ready: true },
  { id: 'historico', label: 'Histórico', ready: true },
  { id: 'bandeja', label: 'Bandeja Gmail', ready: true },
];

const errorMessage = (err) =>
  err?.code === 'permission-denied'
    ? 'Sin permiso para acceder a los datos. Comprueba que tu correo está en las reglas de Firestore.'
    : `Error de conexión con la base de datos: ${err?.message ?? err}`;

// Espacio de trabajo: vistas, filtros y edición de tareas.
// - store: almacén (Firebase o local de prueba)
// - currentUser: id del usuario actual
// - onChangeUser: solo en modo prueba, para cambiar de usuario
// - onSignOut: solo con Firebase
// - gmail: cliente de Gmail (null si no está disponible) y userEmail para sugerir la cuenta
export default function Workspace({ store, currentUser, onChangeUser, onSignOut, demo, gmail, userEmail }) {
  const [tasks, setTasks] = useState([]);
  const [users, setUsersState] = useState(getUsers());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState('kanban');
  const [editing, setEditing] = useState(null); // null | { id } | { defaults } para una nueva
  const [filters, setFilters] = useState({ category: '', person: '', search: '' });

  useEffect(() => {
    const offUsers = store.subscribeUsers(
      (list) => { setUsers(list); setUsersState(getUsers()); },
      (err) => setError(errorMessage(err))
    );
    const offTasks = store.subscribe(
      (list) => { setTasks(list); setLoaded(true); setError(''); },
      (err) => { setError(errorMessage(err)); setLoaded(true); }
    );
    return () => { offUsers(); offTasks(); };
  }, [store]);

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

  // Envuelve las operaciones para mostrar los errores en pantalla
  const run = (fn) => async (...args) => {
    try {
      setError('');
      return await fn(...args);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  };

  const moveTask = run((id, status) => {
    const changes = { status };
    if (status === 'finalizacion') changes.progress = 100;
    return store.updateTask(id, changes, currentUser);
  });

  const me = users.find((u) => u.id === currentUser);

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
          {demo ? (
            <label className="user-switch">
              <span>Usuario (prueba)</span>
              <select value={currentUser} onChange={(e) => onChangeUser(e.target.value)}>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({ROLES[u.role]})</option>
                ))}
              </select>
            </label>
          ) : (
            <div className="me">
              {me?.photoURL
                ? <img src={me.photoURL} alt="" referrerPolicy="no-referrer" />
                : <span className="avatar">{userName(currentUser).slice(0, 1)}</span>}
              <div>
                <strong>{me?.name ?? '…'}</strong>
                <span>{ROLES[me?.role] ?? ''}</span>
              </div>
              <button className="btn ghost small" onClick={onSignOut}>Salir</button>
            </div>
          )}
          <button className="btn primary" onClick={() => newTask()}>+ Nueva tarea</button>
        </div>
      </header>

      {error && <div className="banner error-banner" role="alert">{error}</div>}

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
          {users.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <span className="count">{visibleTasks.length} de {tasks.length} tareas</span>
        {demo && (
          <button
            className="btn ghost small"
            onClick={() => {
              if (confirm('¿Restablecer los datos de ejemplo? Se borrarán los cambios locales.')) store.resetDemo();
            }}
          >
            Restablecer demo
          </button>
        )}
      </section>

      <main>
        {!loaded && <p className="empty-view">Cargando tareas…</p>}
        {loaded && view === 'kanban' && <KanbanBoard tasks={visibleTasks} onOpen={openTask} onMove={moveTask} />}
        {loaded && view === 'calendario' && <CalendarView tasks={visibleTasks} onOpen={openTask} onCreate={newTask} />}
        {loaded && view === 'gantt' && <GanttView tasks={visibleTasks} onOpen={openTask} />}
        {loaded && view === 'historico' && <HistoryView tasks={visibleTasks} onOpen={openTask} />}
        {loaded && view === 'bandeja' && (
          <InboxView gmail={gmail} tasks={tasks} userEmail={userEmail} onConvert={newTask} onOpenTask={openTask} />
        )}
      </main>

      {editing && (
        <TaskModal
          key={editing.id ?? 'new'}
          task={editingTask}
          defaults={editing.defaults}
          currentUser={currentUser}
          onClose={() => setEditing(null)}
          onCreate={run((data) => store.createTask(data, currentUser))}
          onUpdate={run((id, changes) => store.updateTask(id, changes, currentUser))}
          onComment={run((id, text) => store.addComment(id, text, currentUser))}
        />
      )}
    </div>
  );
}
