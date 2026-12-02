// Página puente de inicio de sesión para la app de escritorio.
// La abre la app en el navegador del sistema (http://localhost:PUERTO/login.html),
// inicia sesión con Google y devuelve las credenciales a la app local.

import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from './firebase.js';
import './styles.css';

const state = new URLSearchParams(location.search).get('state');
const btn = document.getElementById('go');
const msg = document.getElementById('msg');
const err = document.getElementById('err');

if (!state) {
  btn.hidden = true;
  msg.textContent = 'Abre esta página desde la aplicación de escritorio.';
}

btn.addEventListener('click', async () => {
  btn.disabled = true;
  err.hidden = true;
  try {
    const result = await signInWithPopup(auth, googleProvider());
    const cred = GoogleAuthProvider.credentialFromResult(result);
    const res = await fetch('/auth/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, idToken: cred.idToken, accessToken: cred.accessToken }),
    });
    if (!res.ok) throw new Error('La aplicación no ha aceptado el inicio de sesión. Vuelve a intentarlo desde la app.');
    await signOut(auth); // la sesión queda solo en la app, no en el navegador
    btn.hidden = true;
    msg.innerHTML = '<strong>¡Listo!</strong> Ya puedes cerrar esta pestaña y volver a la aplicación.';
  } catch (e) {
    err.textContent = e?.message ?? String(e);
    err.hidden = false;
    btn.disabled = false;
  }
});
