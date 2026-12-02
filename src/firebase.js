// Conexión con Firebase e inicio de sesión con Google.
// Esta configuración identifica el proyecto; no es secreta. El acceso a los
// datos lo controlan las reglas de seguridad de Firestore (lista de correos).

import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut,
} from 'firebase/auth';

export const firebaseConfig = {
  apiKey: 'AIzaSyBrFTjd2L2HgA1uBwJ7tTAO_5Rhq67Q9iw',
  authDomain: 'taskmanager-bc608.firebaseapp.com',
  projectId: 'taskmanager-bc608',
  storageBucket: 'taskmanager-bc608.firebasestorage.app',
  messagingSenderId: '514244301453',
  appId: '1:514244301453:web:e830617a0f9a8d979508c4',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

// En la app de escritorio, Google no permite iniciar sesión dentro de la
// ventana de Electron, así que se abre el navegador del sistema y este nos
// devuelve las credenciales (ver electron/main.cjs y src/bridge.js).
export async function signIn() {
  if (window.desktop?.googleSignIn) {
    const { idToken, accessToken } = await window.desktop.googleSignIn();
    return signInWithCredential(auth, GoogleAuthProvider.credential(idToken, accessToken));
  }
  return signInWithPopup(auth, googleProvider());
}

export const logOut = () => signOut(auth);
export const onUser = (cb) => onAuthStateChanged(auth, cb);
