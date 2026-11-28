# Plan de desarrollo

## Enfoque

Entrega incremental por fases. Cada fase produce algo demostrable y mantiene la
documentación sincronizada. El prototipo prioriza el recorrido **planificación →
importación → calendario → replanificación** con n8n dockerizado.

## Estado por fase

| Fase | Estado | Entregado |
|---|---|---|
| 0 — Documentación base | **Completada** | README, PRIOR_WORK, AI_USAGE, LICENSE, `.env.example`, modelo de datos, diagramas y plan. |
| 1 — MVP de planificación | **Parcial** | Parciales, semanas, CRUD de actividades, calendario, agenda e importación. Faltan autenticación real y catálogos persistidos. |
| 2 — IA y replanificación | **Parcial** | Replanificación determinista con n8n, chatbot con Ollama y detección de feriados. Generación de planes simulada; notificaciones push pendientes. |
| 3 — Evidencias y reportes | **Iniciada** | Evidencias e inclusión locales; reporte operativo. Faltan almacenamiento y reportes de cumplimiento. |
| 4 — Integración y endurecimiento | **Parcial** | Flujos n8n, arranque dockerizado, pruebas y límites de seguridad documentados. Faltan despliegue, HTTPS, respaldos y monitoreo. |

## Fases

### Fase 0 — Documentación base (completada)

- README, PRIOR_WORK, AI_USAGE, LICENSE, `.env.example` y `.gitignore`.
- Idea del producto y plan de desarrollo.
- Modelo de datos inicial en `data/README.md`.
- Diagramas de flujo de datos y de secuencia.
- Estructura `n8n/` y especificación de orquestación.

**Entregable:** repositorio documental revisable.

### Fase 1 — MVP de planificación (parcial)

- Autenticación y roles reales.
- Catálogos persistidos: institución, materias, cursos, usuarios y asignaciones.
- Parciales configurables y estructura semanal.
- CRUD de actividades.
- Catálogo de temas reutilizable.
- Calendario semanal y mensual.
- Carga desde Excel/Word con validación y vista previa.

**Entregable:** un profesor planifica un parcial completo y lo ve en el
calendario. Hoy la planificación y la importación funcionan; los catálogos y la
autenticación son de demostración.

### Fase 2 — IA y replanificación (parcial)

- Generación de plan a partir de un tema o material.
- Chatbot de planificación con dictado de voz a texto.
- Reorganización automática y manual con justificación.
- Detección de feriados y alertas preventivas.
- Recordatorios push y por correo.

**Entregable:** el cronograma se reajusta con confirmación y el docente recibe
alertas. Hoy existen propuesta y aplicación de replanificación, chatbot local y
alertas; la generación de planes está simulada.

### Fase 3 — Evidencias y reportes

- Carga de evidencias con descripción del insumo.
- Estados de validación.
- Reportes de cumplimiento por profesor, paralelo y grado.
- Plantilla institucional analizada por IA.
- Exportación de reportes.

**Entregable:** la institución obtiene reportes de avance y atrasos.

### Fase 4 — Integración y endurecimiento

- Entrega real de notificaciones y deduplicación.
- Revisión de evidencias con IA (si se define).
- Pruebas de carga, accesibilidad y seguridad.
- Despliegue con HTTPS, respaldos y observabilidad.
- Manual de usuario y administración.

**Entregable:** versión desplegable y operable por la institución.

## Backlog priorizado

| Prioridad | Historia | Fase |
|---|---|---|
| Alta | Como profesor quiero crear actividades con título, descripción, fecha, hora y aula. | 1 |
| Alta | Como supervisor quiero definir parciales y semanas de mi asignatura. | 1 |
| Alta | Como profesor quiero cargar mi plan desde Excel/Word. | 1 |
| Alta | Como usuario quiero ver mis actividades en un calendario. | 1 |
| Alta | Como profesor quiero reorganizar el cronograma tras un atraso. | 2 |
| Alta | Como profesor quiero recibir recordatorios en el móvil. | 2 |
| Media | Como supervisor quiero asignar profesores a clases. | 1 |
| Media | Como profesor quiero generar un plan con IA desde un material. | 2 |
| Media | Como docente quiero dictar comandos por voz. | 2 |
| Media | Como supervisor quiero reportes de cumplimiento filtrados. | 3 |
| Media | Como profesor quiero subir evidencias con descripción del insumo. | 3 |
| Media | Como administrador quiero cargar la plantilla institucional de reportes. | 3 |
| Baja | Como institución quiero alertas automáticas de feriados vía n8n. | 4 |
| Baja | Como institución quiero validación de evidencias con IA. | 4 (por definir) |

## Definición de terminado

- Funcionalidad demostrable con datos ficticios.
- Roles y permisos verificados.
- Documentación y diagramas actualizados.
- Sin secretos en el repositorio.
- Pruebas mínimas del flujo principal.

## Riesgos y supuestos

| Riesgo | Mitigación |
|---|---|
| El formato Word/Excel varía por institución | Plantilla base y vista previa antes de guardar. |
| La IA propone reorganizaciones inválidas | Confirmación humana y validación de fechas/ocupación. |
| Feriados no centralizados | Carga manual por institución. |
| Docker no disponible en el equipo | Arranque manual de backend y frontend; n8n opcional. |
| La autenticación es demo | No usar datos reales hasta implementar login y permisos. |
| Cambios de alcance | Fases cerradas y backlog priorizado. |

## Supuestos

- Las instituciones son escuelas y colegios públicos.
- Existe conectividad para la versión web y las notificaciones.
- No se gestionan datos de estudiantes.
