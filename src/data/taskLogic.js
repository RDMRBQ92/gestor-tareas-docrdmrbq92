// Lógica común de las tareas (sin dependencias de almacenamiento).
// La usan tanto el almacén local de pruebas como el de Firebase.

import { FIELD_LABELS, formatValue } from '../constants.js';

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// Construye una tarea nueva (sin id: lo pone el almacén)
export function buildTask(data, userId, number) {
  const now = new Date().toISOString();
  return {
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
    emailRef: data.emailRef ?? null,
    createdAt: now,
    updatedAt: now,
    comments: [],
    history: [{ id: uid(), at: now, user: userId, action: 'Tarea creada', details: [] }],
  };
}

// Aplica cambios y registra en el historial qué ha cambiado.
// Devuelve la misma tarea si no hay cambios reales.
export function applyChanges(task, changes, userId) {
  const details = Object.keys(changes)
    .filter((k) => k in FIELD_LABELS && String(task[k] ?? '') !== String(changes[k] ?? ''))
    .map((k) => ({
      field: FIELD_LABELS[k],
      from: formatValue(k, task[k]),
      to: formatValue(k, changes[k]),
    }));
  if (details.length === 0) return task;
  const now = new Date().toISOString();
  const statusOnly = 'status' in changes && task.status !== changes.status && details.length === 1;
  return {
    ...task,
    ...changes,
    progress: changes.progress != null ? Number(changes.progress) : task.progress,
    updatedAt: now,
    history: [
      ...task.history,
      { id: uid(), at: now, user: userId, action: statusOnly ? 'Cambio de estado' : 'Tarea editada', details },
    ],
  };
}

export function applyComment(task, text, userId) {
  const now = new Date().toISOString();
  return {
    ...task,
    updatedAt: now,
    comments: [...task.comments, { id: uid(), at: now, author: userId, text: text.trim() }],
    history: [...task.history, { id: uid(), at: now, user: userId, action: 'Comentario añadido', details: [] }],
  };
}
