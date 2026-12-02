// Cliente de Gmail para la interfaz.
// - En la app de escritorio habla con el proceso principal (electron/gmail.cjs).
// - En el modo prueba usa correos de ejemplo.
// - En el navegador no está disponible (devuelve null).

const unwrap = async (promise) => {
  const r = await promise;
  if (!r?.ok) {
    const err = new Error(r?.message ?? 'Error desconocido');
    err.code = r?.code;
    throw err;
  }
  return r.data;
};

export function desktopGmail() {
  const g = window.desktop?.gmail;
  if (!g) return null;
  return {
    status: () => unwrap(g.status()),
    connect: (hint) => unwrap(g.connect(hint)),
    cancel: () => unwrap(g.cancel()),
    disconnect: () => unwrap(g.disconnect()),
    list: (opts) => unwrap(g.list(opts)),
    get: (id) => unwrap(g.get(id)),
  };
}

// ---------- Modo prueba ----------

const ago = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

const DEMO_MESSAGES = [
  {
    id: 'demo1', threadId: 'demo1', unread: true, date: ago(2),
    from: { name: 'Laura Gómez', email: 'laura.gomez@empresa.com' },
    subject: 'Solicitud: curso de prevención de riesgos para el equipo de almacén',
    text: 'Hola,\n\nNecesitaríamos organizar un curso de prevención de riesgos laborales para las 12 personas del equipo de almacén antes de final de mes.\n\n¿Podéis proponer fechas y formador?\n\nGracias,\nLaura',
    attachments: ['listado_asistentes.xlsx'],
  },
  {
    id: 'demo2', threadId: 'demo2', unread: true, date: ago(5),
    from: { name: 'Calidad', email: 'calidad@empresa.com' },
    subject: 'Revisión del procedimiento PR-07 (control documental)',
    text: 'Buenos días:\n\nAdjuntamos los comentarios de auditoría sobre el procedimiento PR-07. Es necesario actualizar los apartados 3 y 5 y publicar la nueva versión.\n\nUn saludo,\nDepartamento de Calidad',
    attachments: ['comentarios_PR-07.pdf'],
  },
  {
    id: 'demo3', threadId: 'demo3', unread: false, date: ago(26),
    from: { name: 'Pedro Martín', email: 'pedro.martin@empresa.com' },
    subject: 'Manual de usuario de la nueva aplicación de compras',
    text: 'Hola equipo,\n\nEl lanzamiento de la nueva aplicación de compras está previsto para el día 20. ¿Podríais preparar un manual de usuario breve y una guía rápida de una página?\n\nPedro',
    attachments: [],
  },
  {
    id: 'demo4', threadId: 'demo4', unread: false, date: ago(50),
    from: { name: 'RR. HH.', email: 'rrhh@empresa.com' },
    subject: 'Plan de acogida: incorporaciones de enero',
    text: 'Os informamos de que en enero se incorporan 4 personas. Por favor, preparad la sesión de acogida y el material de bienvenida.',
    attachments: [],
  },
];

export function demoGmail() {
  let connected = true;
  const account = 'departamento@ejemplo.com';
  const summary = ({ text, attachments, ...m }) => ({ ...m, snippet: text.replace(/\s+/g, ' ').slice(0, 140) });
  return {
    async status() { return { configured: true, connected, email: connected ? account : '' }; },
    async connect() { connected = true; return { connected, email: account }; },
    async cancel() {},
    async disconnect() { connected = false; return { connected }; },
    async list({ query = '' } = {}) {
      const q = query.replace(/in:inbox|is:unread|is:starred/g, '').trim().toLowerCase();
      const onlyUnread = query.includes('is:unread');
      const messages = DEMO_MESSAGES
        .filter((m) => (!onlyUnread || m.unread) && (!q || `${m.subject} ${m.text} ${m.from.name}`.toLowerCase().includes(q)))
        .map(summary);
      return { messages, nextPageToken: null };
    },
    async get(id) {
      const m = DEMO_MESSAGES.find((x) => x.id === id);
      return { ...m, to: account, account, link: 'https://mail.google.com/' };
    },
  };
}
