// Almacén compartido en Firestore. Misma interfaz que localStore.js.
//
// Colecciones:
//   tasks/{id}      una tarea, con sus comentarios e historial
//   meta/counter    { value } último número de tarea asignado
//   users/{uid}     { name, email, role, photoURL } perfil de cada usuario

import {
  collection, doc, getDoc, getFirestore, onSnapshot, runTransaction, setDoc,
} from 'firebase/firestore';
import { app } from '../firebase.js';
import { applyChanges, applyComment, buildTask } from './taskLogic.js';

const db = getFirestore(app);
const tasksCol = collection(db, 'tasks');
const usersCol = collection(db, 'users');
const counterRef = doc(db, 'meta', 'counter');

const withoutId = ({ id, ...rest }) => rest; // eslint-disable-line no-unused-vars

export function createFirebaseStore() {
  // Lee la tarea, aplica el cambio y la guarda en una transacción, para que
  // dos cambios simultáneos no se pisen.
  const mutateTask = (id, fn) => {
    const ref = doc(tasksCol, id);
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('La tarea ya no existe.');
      const current = snap.data();
      const next = fn(current);
      if (next !== current) tx.set(ref, withoutId(next));
    });
  };

  return {
    subscribe(onTasks, onError) {
      return onSnapshot(
        tasksCol,
        (snap) => onTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        onError
      );
    },

    subscribeUsers(onUsers, onError) {
      return onSnapshot(
        usersCol,
        (snap) => onUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        onError
      );
    },

    async createTask(data, userId) {
      const ref = doc(tasksCol);
      return runTransaction(db, async (tx) => {
        const counter = await tx.get(counterRef);
        const number = (counter.exists() ? counter.data().value : 0) + 1;
        const task = buildTask(data, userId, number);
        tx.set(counterRef, { value: number });
        tx.set(ref, task);
        return { id: ref.id, ...task };
      });
    },

    updateTask(id, changes, userId) {
      return mutateTask(id, (t) => applyChanges(t, changes, userId));
    },

    addComment(id, text, userId) {
      return mutateTask(id, (t) => applyComment(t, text, userId));
    },
  };
}

// Perfil del usuario que ha iniciado sesión. Devuelve null si aún no existe.
export async function getProfile(user) {
  const snap = await getDoc(doc(usersCol, user.uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveProfile(user, { name, role }) {
  const profile = {
    name: name.trim() || user.displayName || user.email,
    email: user.email,
    role,
    photoURL: user.photoURL ?? '',
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(usersCol, user.uid), profile, { merge: true });
  return { id: user.uid, ...profile };
}
