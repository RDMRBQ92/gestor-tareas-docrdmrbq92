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

- React + Vite (interfaz), Electron para la versión portable `.exe` de Windows.
- Firebase (Firestore + Authentication con Google) como base de datos compartida.
- API de Gmail (app interna de Google Workspace).

## Estado por fases

1. ✅ Base: tareas, asignación, comentarios, historial y tablero Kanban (datos locales de prueba).
2. ✅ Vistas: calendario mensual, diagrama de Gantt (días/semanas/meses) e histórico con filtros, estadísticas y exportación a Excel (CSV).
3. ⏳ Correo saliente: avisos al asignar.
4. ⏳ Correo entrante: de Gmail a tarea.
5. ⏳ Conexión a Firebase y empaquetado `.exe` portable.

## Desarrollo

```bash
npm install
npm run dev
```

Los datos de la fase 1 se guardan en el navegador (`src/data/localStore.js`). Ese módulo se sustituirá por uno de Firebase con la misma interfaz.
