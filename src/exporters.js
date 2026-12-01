// Exportación a CSV compatible con Excel en español:
// separador ';' y marca BOM para que respete tildes y eñes.

import {
  ORIGINS, categoryOf, formatDate, formatDateTime, formatNumber, statusOf, userName,
} from './constants.js';
import { todayISO } from './dates.js';

const cell = (v) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function download(filename, rows) {
  const csv = '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTasks(tasks) {
  const header = [
    'Nº', 'Título', 'Descripción', 'Categoría', 'Estado', 'Avance (%)',
    'Creada por', 'Responsable', 'Revisor', 'Fecha inicio', 'Fecha límite',
    'Origen', 'Creada', 'Última modificación', 'Nº comentarios', 'Comentarios',
  ];
  const rows = tasks.map((t) => [
    formatNumber(t.number), t.title, t.description,
    categoryOf(t.category)?.label, statusOf(t.status)?.label, t.progress,
    userName(t.createdBy), userName(t.assignee), t.reviewer ? userName(t.reviewer) : '',
    t.startDate ? formatDate(t.startDate) : '', t.dueDate ? formatDate(t.dueDate) : '',
    ORIGINS[t.origin], formatDateTime(t.createdAt), formatDateTime(t.updatedAt),
    t.comments.length,
    t.comments.map((c) => `[${formatDateTime(c.at)} ${userName(c.author)}] ${c.text}`).join(' | '),
  ]);
  download(`tareas_${todayISO()}.csv`, [header, ...rows]);
}

export function exportActivity(tasks) {
  const header = ['Fecha', 'Usuario', 'Nº tarea', 'Título', 'Acción', 'Campo', 'Valor anterior', 'Valor nuevo'];
  const rows = [];
  for (const t of tasks) {
    for (const h of t.history) {
      const base = [formatDateTime(h.at), userName(h.user), formatNumber(t.number), t.title, h.action];
      if (h.details.length === 0) rows.push([...base, '', '', '', h.at]);
      else h.details.forEach((d) => rows.push([...base, d.field, d.from, d.to, h.at]));
    }
  }
  rows.sort((a, b) => a[8].localeCompare(b[8]));
  download(`actividad_${todayISO()}.csv`, [header, ...rows.map((r) => r.slice(0, 8))]);
}
