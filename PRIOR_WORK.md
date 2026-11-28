# Trabajo previo

El proyecto **Pladin** se concibió y desarrolló íntegramente **dentro del horario
establecido** para el hackathon/evento.

- **No existió una idea previa** al inicio del desarrollo: Pladin no contaba con
  bocetos, prototipos, repositorio, maquetas ni avances de ningún tipo antes de
  la fecha de inicio del evento.
- La problemática, los roles, los requisitos y el alcance se levantaron y
  definieron durante el tiempo oficial de trabajo.
- La documentación inicial (README, idea, plan de desarrollo, modelo de datos y
  diagramas) se elaboró en la primera fase del evento como parte del mismo
  esfuerzo.
- No se reutilizó código ni documentación de proyectos anteriores para construir
  Pladin.
- Las herramientas de IA utilizadas se limitaron a asistencia de redacción,
  desarrollo y búsqueda de información, según se detalla en `AI_USAGE.md`; el
  diseño funcional y las decisiones del producto son del equipo.

## Estado al cierre de la documentación

Al inicio del evento no había código de aplicación. Durante el evento se
implementaron y probaron:

- **Backend FastAPI + SQLite** con parciales, semanas, actividades, calendario,
  importación OOXML, alertas, replanificación y reporte operativo.
- **Frontend React + Vite** con calendario, agenda, actividades, importación,
  replanificación y pantallas de administración de demostración.
- **Siete flujos n8n** versionados, con pruebas de orquestación.
- **Arranque local dockerizado de n8n** mediante
  `scripts/run_pladin_local.py`, compatible con Windows y Linux.
- Pruebas: backend, ruff, build/lint del frontend y pruebas Node de n8n.

La documentación de estado, límites y comandos actualizados está en `README.md`,
`backend/README.md`, `frontend/pladin_frontend/README.md` y `docs/`.
