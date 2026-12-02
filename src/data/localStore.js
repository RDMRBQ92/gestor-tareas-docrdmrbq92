// Almacén local (localStorage) para el modo de prueba (npm run demo).
// Tiene la misma interfaz que el almacén de Firebase:
//   subscribe(onTasks, onError) -> unsubscribe
//   subscribeUsers(onUsers) -> unsubscribe
//   createTask(data, userId) / updateTask(id, changes, userId) / addComment(id, text, userId)

import { applyChanges, applyComment, buildTask, uid } from './taskLogic.js';
import { demoTasks } from './demoData.js';

const KEY = 'gestor-tareas-doc.v1';

export const DEMO_USERS = [
  { id: 'manager', name: 'Manager', role: 'manager', email: 'manager@ejemplo.com' },
  { id: 'tecnico', name: 'Técnico', role: 'tecnico', email: 'tecnico@ejemplo.com' },
];

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* datos corruptos o almacenamiento no disponible: se regenera */
  }
  return seed();
}

function seed() {
  const tasks = demoTasks().map((t, i) => ({ ...t, id: uid(), number: i + 1 }));
  return { counter: tasks.length, tasks };
}

export function createLocalStore() {
  let state = load();
  const listeners = new Set();

  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* sin persistencia: la app sigue funcionando en memoria */
    }
    listeners.forEach((cb) => cb(state.tasks));
  };

  const mutateTask = (id, fn) => {
    state = { ...state, tasks: state.tasks.map((t) => (t.id === id ? fn(t) : t)) };
    persist();
  };

  return {
    subscribe(cb) {
      listeners.add(cb);
      cb(state.tasks);
      return () => listeners.delete(cb);
    },
    subscribeUsers(cb) {
      cb(DEMO_USERS);
      return () => {};
    },
    async createTask(data, userId) {
      const number = state.counter + 1;
      const task = { id: uid(), ...buildTask(data, userId, number) };
      state = { counter: number, tasks: [...state.tasks, task] };
      persist();
      return task;
    },
    async updateTask(id, changes, userId) {
      mutateTask(id, (t) => applyChanges(t, changes, userId));
    },
    async addComment(id, text, userId) {
      mutateTask(id, (t) => applyComment(t, text, userId));
    },
    async resetDemo() {
      state = seed();
      persist();
    },
  };
}
