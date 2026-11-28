# Plan de desarrollo

## Enfoque

Entrega incremental por fases. Cada fase produce algo demostrable y mantiene la documentación sincronizada. La arquitectura, las pantallas y la automatización con n8n quedan en **standby** hasta su definición.

## Fases

### Fase 0 — Documentación base (actual)

- README, PRIOR_WORK, AI_USAGE, LICENSE, `.env.example`, `.gitignore`.
- Idea del producto y plan de desarrollo.
- Modelo de datos inicial en `data/README.md`.
- Diagramas de flujo de datos y de secuencia.
- Estructura `n8n/` en standby.

**Entregable:** repositorio documental revisable y pusheable.

### Fase 1 — MVP de planificación

- Autenticación y roles (administrador, supervisor, profesor).
- Catálogos: institución, materias, cursos/paralelos, usuarios y asignaciones.
- Parciales configurables y estructura semanal.
- CRUD de actividades (título, descripción, tipo, fecha, hora, aula).
- Catálogo de temas reutilizable por materia.
- Calendario con vista semanal y mensual.
- Carga de actividades desde Excel/Word con validación y vista previa.

**Entregable:** un profesor puede planificar un parcial completo y verlo en el calendario.

### Fase 2 — IA y replanificación

- Generación de plan a partir de un tema o material cargado.
- Chatbot de planificación con dictado de voz a texto.
- Reorganización automática y manual del cronograma con justificación.
- Detección de feriados y alertas preventivas (una semana y tres días antes).
- Recordatorios push y por correo.

**Entregable:** el cronograma se reajusta con un clic y el docente recibe alertas.

### Fase 3 — Evidencias y reportes

- Carga de evidencias con descripción del insumo.
- Estados de validación de evidencias.
- Reportes de cumplimiento por profesor, paralelo y grado.
- Plantilla institucional analizada por IA para generar reportes.
- Exportación de reportes.

**Entregable:** la institución obtiene reportes de avance y atrasos.

### Fase 4 — Integración y endurecimiento

- Flujos de n8n (recordatorios, alertas, webhooks de IA).
- Revisión de evidencias con IA (si se define).
- Pruebas, accesibilidad, rendimiento y despliegue.
- Manual de usuario y de administración.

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
| El formato Word/Excel varía por institución | Definir una plantilla base y validar con vista previa antes de guardar. |
| La IA propone reorganizaciones inválidas | Toda propuesta requiere confirmación humana (automática o manual). |
| Feriados no están centralizados | Carga manual por institución y, más adelante, integración con calendario oficial. |
| Cambios de alcance durante el evento | Fases cerradas y backlog priorizado. |
| La arquitectura aún no está definida | Fase 0 no depende de stack; `.env.example` es tentativo. |

## Supuestos

- Las instituciones son escuelas y colegios públicos.
- Existe conectividad para usar la versión web y las notificaciones.
- No se gestionan datos de estudiantes.
