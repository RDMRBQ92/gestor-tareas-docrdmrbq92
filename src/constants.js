// Catálogos de la aplicación. Cambiar aquí si se añaden categorías o estados.

export const CATEGORIES = [
  { id: 'gestion', code: 1, label: 'Gestión general', short: 'GG' },
  { id: 'documentacion', code: 2, label: 'Área de Documentación', short: 'DOC' },
  { id: 'formacion', code: 3, label: 'Área de Formación', short: 'FOR' },
];

export const STATUSES = [
  { id: 'generacion', code: 1, label: 'Generación' },
  { id: 'propuesta', code: 2, label: 'Propuesta' },
  { id: 'ejecucion', code: 3, label: 'Ejecución' },
  { id: 'revision', code: 4, label: 'Revisión' },
  { id: 'finalizacion', code: 5, label: 'Finalización' },
];

// Usuarios provisionales. En la fase de Firebase se sustituyen por las
// cuentas reales de Google Workspace.
export const USERS = [
  { id: 'manager', name: 'Manager', role: 'Manager', email: 'manager@empresa.com' },
  { id: 'tecnico', name: 'Técnico', role: 'Técnico', email: 'tecnico@empresa.com' },
];

export const ORIGINS = {
  manual: 'Creada en la app',
  email: 'Correo de Gmail',
};

export const FIELD_LABELS = {
  title: 'Título',
  description: 'Descripción',
  category: 'Categoría',
  status: 'Estado',
  assignee: 'Responsable',
  reviewer: 'Revisor',
  startDate: 'Fecha de inicio',
  dueDate: 'Fecha límite',
  progress: 'Avance',
};

export const byId = (list, id) => list.find((x) => x.id === id);
export const userName = (id) => byId(USERS, id)?.name ?? '—';
export const categoryOf = (id) => byId(CATEGORIES, id);
export const statusOf = (id) => byId(STATUSES, id);
export const formatNumber = (n) => `#${String(n).padStart(4, '0')}`;

export function formatValue(field, value) {
  if (value === '' || value == null) return '—';
  switch (field) {
    case 'category': return categoryOf(value)?.label ?? value;
    case 'status': return statusOf(value)?.label ?? value;
    case 'assignee':
    case 'reviewer': return userName(value);
    case 'startDate':
    case 'dueDate': return formatDate(value);
    case 'progress': return `${value}%`;
    default: return String(value);
  }
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
