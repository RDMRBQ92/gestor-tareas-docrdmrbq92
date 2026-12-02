# Gestor de Tareas · Documentación y Formación

Aplicación de escritorio para Windows para gestionar las tareas del departamento de Documentación y Formación entre dos usuarios (manager y técnico).

## Funcionalidades previstas

- **Tareas numeradas** de forma correlativa (#0001, #0002…).
- **Categorías:** 1) Gestión general · 2) Área de Documentación · 3) Área de Formación.
- **Asignación** a otro usuario o a uno mismo, con responsable de ejecución y revisor.
- **Kanban** con 5 estados: Generación → Propuesta → Ejecución → Revisión → Finalización.
- **Edición, comentarios** e historial de cambios por tarea.
- **Vistas:** tablero Kanban, calendario, diagrama de Gantt e histórico con filtros.
- **Gmail (Google Workspace):** convertir correos en tareas desde una bandeja dentro de la app.
- **Avisos por correo** al departamento y a la persona asignada (ejecución o revisión).

## Tecnología

- React + Vite (interfaz) y Electron para la versión portable `.exe` de Windows.
- Firebase (Firestore + Authentication con Google) como base de datos compartida.
- API de Gmail (app interna de Google Workspace).

## Estado por fases

1. ✅ Base: tareas, asignación, comentarios, historial y tablero Kanban.
2. ✅ Vistas: calendario mensual, diagrama de Gantt (días/semanas/meses) e histórico con filtros, estadísticas y exportación a Excel (CSV).
3. ✅ Datos compartidos en Firebase con inicio de sesión de Google y app de escritorio portable para Windows.
4. ✅ Bandeja de Gmail: ver correos dentro de la app y convertirlos en tareas (solo lectura).
5. ⏳ Correo saliente: avisos al asignar.

## Quién puede entrar

El acceso lo controlan **solo las reglas de Firestore** (ver `firestore.rules`): únicamente los correos de esa lista pueden leer o escribir. La primera vez que alguien entra, la app le pide su nombre y su rol (manager o técnico) y crea su perfil.

Para pasar a las cuentas definitivas basta con cambiar los correos de las reglas en la consola de Firebase; no hay que tocar el código.

## Uso

### App de escritorio (Windows)

```bash
npm install
npm run dist:win
```

Genera `release/GestorTareas-<versión>-portable.exe`, que se ejecuta sin instalar. Al no estar firmado, Windows puede mostrar "Windows protegió su PC": pulsa *Más información → Ejecutar de todas formas*.

Al pulsar **Entrar con Google** se abre el navegador del sistema para iniciar sesión (Google no permite hacerlo dentro de la ventana de la app) y después la sesión queda guardada en la app.

### Desarrollo

```bash
npm run dev    # con Firebase, en el navegador
npm run demo   # modo prueba con datos de ejemplo locales, sin Firebase
npm run app    # app de escritorio (Electron) en este equipo
```

## Estructura

- `src/Workspace.jsx`: espacio de trabajo (vistas, filtros, edición).
- `src/FirebaseApp.jsx`: acceso con Google y perfil de usuario.
- `src/data/firebaseStore.js`: datos en Firestore (`tasks`, `users`, `meta/counter`).
- `src/data/localStore.js`: datos locales del modo prueba.
- `src/data/taskLogic.js`: creación, edición, comentarios e historial de tareas.
- `electron/gmail.cjs`: acceso a Gmail (OAuth de escritorio con PKCE; el permiso se guarda cifrado en el equipo).
- `electron/google-oauth.json`: cliente OAuth de Google de tipo "App de escritorio".
- `src/components/InboxView.jsx`: bandeja de Gmail.
- `electron/main.cjs`: app de escritorio, servidor local en `http://localhost:47321` e inicio de sesión vía navegador (`login.html`).
