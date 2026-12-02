import { Suspense, lazy, useMemo, useState } from 'react';
import Workspace from './Workspace.jsx';
import { DEMO_USERS, createLocalStore } from './data/localStore.js';
import { demoGmail } from './gmailClient.js';

// Modo prueba (npm run demo): datos locales de ejemplo, sin Firebase.
const DEMO = import.meta.env.MODE === 'demo';

const FirebaseApp = lazy(() => import('./FirebaseApp.jsx'));

const USER_KEY = 'gestor-tareas-doc.user';

function DemoApp() {
  const store = useMemo(() => createLocalStore(), []);
  const gmail = useMemo(() => demoGmail(), []);
  const [user, setUser] = useState(() => {
    try { return localStorage.getItem(USER_KEY) || DEMO_USERS[0].id; } catch { return DEMO_USERS[0].id; }
  });
  const change = (id) => {
    setUser(id);
    try { localStorage.setItem(USER_KEY, id); } catch { /* opcional */ }
  };
  return <Workspace store={store} currentUser={user} onChangeUser={change} demo gmail={gmail} />;
}

export default function App() {
  if (DEMO) return <DemoApp />;
  return (
    <Suspense fallback={<div className="center-screen"><p className="muted">Cargando…</p></div>}>
      <FirebaseApp />
    </Suspense>
  );
}
