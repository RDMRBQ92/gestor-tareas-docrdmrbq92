// Tareas de ejemplo para probar la app antes de conectar Firebase.

const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const base = (createdBy) => {
  const at = new Date().toISOString();
  return {
    createdAt: at,
    updatedAt: at,
    comments: [],
    history: [{ id: 'h0', at, user: createdBy, action: 'Tarea creada', details: [] }],
  };
};

export function demoTasks() {
  return [
    {
      ...base('manager'),
      title: 'Planificación del plan de formación 2027',
      description: 'Definir calendario de acciones formativas y presupuesto.',
      category: 'gestion', status: 'propuesta', createdBy: 'manager',
      assignee: 'manager', reviewer: 'tecnico',
      startDate: addDays(-3), dueDate: addDays(10), progress: 20, origin: 'manual',
    },
    {
      ...base('manager'),
      title: 'Actualizar manual de procedimientos v3.2',
      description: 'Revisar capítulos 4 y 5 con los cambios normativos.',
      category: 'documentacion', status: 'ejecucion', createdBy: 'manager',
      assignee: 'tecnico', reviewer: 'manager',
      startDate: addDays(-6), dueDate: addDays(4), progress: 55, origin: 'email',
    },
    {
      ...base('tecnico'),
      title: 'Curso de acogida para nuevas incorporaciones',
      description: 'Preparar materiales y reservar aula.',
      category: 'formacion', status: 'generacion', createdBy: 'tecnico',
      assignee: 'tecnico', reviewer: '',
      startDate: addDays(2), dueDate: addDays(20), progress: 0, origin: 'manual',
    },
    {
      ...base('tecnico'),
      title: 'Glosario de términos técnicos',
      description: 'Unificar terminología en toda la documentación.',
      category: 'documentacion', status: 'revision', createdBy: 'tecnico',
      assignee: 'tecnico', reviewer: 'manager',
      startDate: addDays(-12), dueDate: addDays(-1), progress: 90, origin: 'manual',
    },
    {
      ...base('manager'),
      title: 'Encuesta de satisfacción del curso de Excel',
      description: 'Analizar resultados y elaborar informe.',
      category: 'formacion', status: 'finalizacion', createdBy: 'manager',
      assignee: 'manager', reviewer: 'tecnico',
      startDate: addDays(-20), dueDate: addDays(-8), progress: 100, origin: 'email',
    },
  ];
}
