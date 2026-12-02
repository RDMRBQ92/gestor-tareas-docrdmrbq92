import { useEffect, useMemo, useState } from 'react';
import Workspace from './Workspace.jsx';
import { ROLES } from './constants.js';
import { logOut, onUser, signIn } from './firebase.js';
import { createFirebaseStore, getProfile, saveProfile } from './data/firebaseStore.js';
import { desktopGmail } from './gmailClient.js';

const describe = (err) => {
  if (err?.code === 'permission-denied') {
    return 'Tu cuenta no tiene acceso a esta aplicación. Pide que añadan tu correo a la lista de usuarios permitidos.';
  }
  if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
    return 'Se cerró la ventana de inicio de sesión antes de terminar.';
  }
  if (err?.code === 'auth/unauthorized-domain') {
    return 'Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).';
  }
  return err?.message ?? String(err);
};

// Flujo: sin sesión → pantalla de acceso; con sesión sin perfil → elegir
// nombre y rol; con perfil → espacio de trabajo con los datos compartidos.
export default function FirebaseApp() {
  const [state, setState] = useState({ step: 'loading' });
  const store = useMemo(() => createFirebaseStore(), []);
  const gmail = useMemo(() => desktopGmail(), []);

  useEffect(() => onUser(async (user) => {
    if (!user) return setState({ step: 'signedOut' });
    setState({ step: 'loading' });
    try {
      const profile = await getProfile(user);
      setState(profile ? { step: 'ready', user, profile } : { step: 'profile', user });
    } catch (err) {
      setState({ step: 'denied', user, error: describe(err) });
    }
  }), []);

  if (state.step === 'loading') {
    return <div className="center-screen"><p className="muted">Cargando…</p></div>;
  }
  if (state.step === 'signedOut') return <SignInScreen />;
  if (state.step === 'denied') {
    return (
      <div className="center-screen">
        <div className="login-card">
          <Brand />
          <p className="error" role="alert">{state.error}</p>
          <p className="muted">Has entrado como <strong>{state.user.email}</strong>.</p>
          <button className="btn ghost" onClick={logOut}>Entrar con otra cuenta</button>
        </div>
      </div>
    );
  }
  if (state.step === 'profile') {
    return (
      <ProfileScreen
        user={state.user}
        onSaved={(profile) => setState({ step: 'ready', user: state.user, profile })}
        onError={(err) => setState({ step: 'denied', user: state.user, error: describe(err) })}
      />
    );
  }
  return (
    <Workspace
      store={store}
      currentUser={state.profile.id}
      onSignOut={logOut}
      gmail={gmail}
      userEmail={state.user.email}
    />
  );
}

function Brand() {
  return (
    <div className="brand login-brand">
      <span className="brand-mark">DF</span>
      <div>
        <h1>Gestor de Tareas</h1>
        <p>Documentación y Formación</p>
      </div>
    </div>
  );
}

function SignInScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const desktop = Boolean(window.desktop?.googleSignIn);

  const go = async () => {
    setBusy(true);
    setError('');
    try {
      await signIn();
    } catch (err) {
      setError(describe(err));
      setBusy(false);
    }
  };

  return (
    <div className="center-screen">
      <div className="login-card">
        <Brand />
        <p>Inicia sesión con tu cuenta de Google para acceder a las tareas del departamento.</p>
        <button className="btn primary google-btn" onClick={go} disabled={busy}>
          {busy ? 'Esperando…' : 'Entrar con Google'}
        </button>
        {busy && desktop && (
          <p className="muted small-text">
            Se ha abierto tu navegador. Completa allí el inicio de sesión y vuelve a esta ventana.
            <br />
            <button className="link" onClick={() => setBusy(false)}>Cancelar</button>
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  );
}

function ProfileScreen({ user, onSaved, onError }) {
  const [name, setName] = useState(user.displayName ?? '');
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!role) return;
    setBusy(true);
    try {
      onSaved(await saveProfile(user, { name, role }));
    } catch (err) {
      onError(err);
    }
  };

  return (
    <div className="center-screen">
      <form className="login-card" onSubmit={save}>
        <Brand />
        <h2>Bienvenido/a</h2>
        <p className="muted">Es la primera vez que entras con <strong>{user.email}</strong>. Completa tu perfil:</p>
        <label className="field">
          Nombre que verán los demás
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
        </label>
        <fieldset className="roles">
          <legend>Rol en el departamento</legend>
          {Object.entries(ROLES).map(([id, label]) => (
            <label key={id} className={`role-option${role === id ? ' selected' : ''}`}>
              <input type="radio" name="role" value={id} checked={role === id} onChange={() => setRole(id)} />
              {label}
            </label>
          ))}
        </fieldset>
        <button className="btn primary" type="submit" disabled={!role || !name.trim() || busy}>
          {busy ? 'Guardando…' : 'Continuar'}
        </button>
        <button type="button" className="link" onClick={logOut}>Entrar con otra cuenta</button>
      </form>
    </div>
  );
}
