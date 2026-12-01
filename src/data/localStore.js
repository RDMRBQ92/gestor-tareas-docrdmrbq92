// Almacén local (localStorage) para la fase 1.
// Tiene la misma interfaz que tendrá el almacén de Firebase, de modo que
// cambiar de uno a otro no afecte al resto de la aplicación:
//   subscribe(cb) -> unsubscribe
//   createTask(data, userId) -> task
//   updateTask(id, changes, userId)
//   addComment(id, text, userId)
//   resetDemo()

import { FIELD_LABELS, formatValue } from '../constants.js';
import { demoTasks } from './demoData.js';

const KEY = 'gestor-tareas-doc.v1';

const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);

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
    state = {
      ...state,
      tasks: state.tasks.map((t) => (t.id === id ? fn(t) : t)),
    };
    persist();
  };

  return {
    subscribe(cb) {
      listeners.add(cb);
      cb(state.tasks);
      return () => listeners.delete(cb);
    },

    async createTask(data, userId) {
      const now = new Date().toISOString();
      const number = state.counter + 1;
      const task = {
        id: uid(),
        number,
        title: data.title.trim(),
        description: data.description ?? '',
        category: data.category,
        status: data.status ?? 'generacion',
        createdBy: userId,
        assignee: data.assignee || userId,
        reviewer: data.reviewer || '',
        startDate: data.startDate || '',
        dueDate: data.dueDate || '',
        progress: Number(data.progress) || 0,
        origin: data.origin ?? 'manual',
        createdAt: now,
        updatedAt: now,
        comments: [],
        history: [{ id: uid(), at: now, user: userId, action: 'Tarea creada', details: [] }],
      };
      state = { counter: number, tasks: [...state.tasks, task] };
      persist();
      return task;
    },

    async updateTask(id, changes, userId) {
      mutateTask(id, (t) => {
        const details = Object.keys(changes)
          .filter((k) => k in FIELD_LABELS && String(t[k] ?? '') !== String(changes[k] ?? ''))
          .map((k) => ({
            field: FIELD_LABELS[k],
            from: formatValue(k, t[k]),
            to: formatValue(k, changes[k]),
          }));
        if (details.length === 0) return t;
        const now = new Date().toISOString();
        const action = details.length === 1 && 'status' in changes && t.status !== changes.status
          ? 'Cambio de estado'
          : 'Tarea editada';
        return {
          ...t,
          ...changes,
          progress: changes.progress != null ? Number(changes.progress) : t.progress,
          updatedAt: now,
          history: [...t.history, { id: uid(), at: now, user: userId, action, details }],
        };
      });
    },

    async addComment(id, text, userId) {
      const now = new Date().toISOString();
      mutateTask(id, (t) => ({
        ...t,
        updatedAt: now,
        comments: [...t.comments, { id: uid(), at: now, author: userId, text: text.trim() }],
        history: [...t.history, { id: uid(), at: now, user: userId, action: 'Comentario añadido', details: [] }],
      }));
    },

    async resetDemo() {
      state = seed();
      persist();
    },
  };
}
