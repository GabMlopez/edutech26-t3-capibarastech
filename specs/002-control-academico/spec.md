# Feature Specification: Control académico por asignaciones
**Feature Branch**: feat/implementacion-programa-v2
**Created**: 2026-11-28
**Status**: Implementation requested
**Input**: Alta 1–6 y Baja 1–5 del usuario.

## User Scenarios & Testing
### User Story 1 — Aislamiento docente (P1)
El profesor ve exclusivamente sus materias y cursos; administración y supervisión mantienen las asignaciones.
Acceptance: dos docentes no consultan ni modifican registros ajenos aunque cambien identificadores. Se muestran todas las materias asignadas incluso sin actividades.
### User Story 2 — Sílabo y actividad asistida (P1)
El supervisor carga temas por materia/parcial. El docente dicta o escribe un prompt, revisa cinco campos completados y guarda usando tema, curso, aula y horario autorizados.
Acceptance: 10 temas completados de 20 muestran 10/20; actividades repetidas no duplican temas y cancelaciones no cuentan. Un tema desconocido se rechaza. El estado inicial no se elige; el atraso depende de la fecha.
### User Story 3 — Supervisión y reportes (P1)
El supervisor prepara parciales/temas desde documentos y revisa antes de confirmar. Genera reportes por materia, profesor, curso y tema.
Acceptance: vistas previas no escriben; los filtros se reflejan en métricas y contenido; los campos curriculares faltantes se señalan para completar.
### User Story 4 — Interfaz (P2)
Fechas del asistente dentro del periodo, tres parciales mínimos, creación exclusiva de supervisor, acciones con botones, contraseña con ojo y sin botón Evidencias en Planificaciones.
Acceptance: fechas externas y altas por docentes rechazadas; contraseña alternable sin enviar formulario.
### Edge Cases
Sin asignaciones, temas u horarios; datos históricos sin propietario; todas las actividades canceladas; voz sin soporte/permisos/red; documentos incompletos; revocación de asignaciones.

## Requirements
### Functional Requirements
- FR-001: Persistir identidad, asignaciones, aulas y horarios y controlar acceso en el servidor.
- FR-002: Persistir temas por asignatura y parcial; solo supervisor del área administra.
- FR-003: Seleccionar temas del catálogo; contar temas distintos completados/total sin cancelaciones.
- FR-004: Completar materia, tema, título, tipo y descripción desde dictado o texto, con revisión antes de guardar.
- FR-005: Quitar estado inicial y horas editables; guardar horario del curso y fecha local.
- FR-006: Buscar aulas por curso y mostrar todas las materias asignadas.
- FR-007: Errores de conexión y español comprensibles con escritura manual disponible.
- FR-008: Importación de planificación con propuesta revisable y reportes con cuatro filtros.
- FR-009: Tres parciales mínimos; docentes no crean parciales.
- FR-010: Limitar fechas al periodo en asistente.
- FR-011: Quitar Evidencias en Planificaciones, acciones como botones de la paleta y ojo toggle en login.
### Key Entities
Usuario, sesión, asignación docente/materia/curso, aula, horario, parcial, tema, actividad y reporte.

## Success Criteria
### Measurable Outcomes
- SC-001: Cero accesos cruzados con dos docentes y dos asignaturas.
- SC-002: Conteos exactos 10/20 y 0/0, sin duplicados o cancelaciones.
- SC-003: Cinco campos completados desde instrucción reconocible; ninguna escritura en vista previa.
- SC-004: Datos conservados al reiniciar; fechas externas y creación docente rechazadas.

## Assumptions
“ros” significa registros. Los tres parciales son calendario demostrativo revisable. Los reportes curriculares son borradores para revisión institucional, no certificaciones ni resoluciones distritales. No llegaron adjuntos de errores: se solicitó su texto. Los registros históricos no se atribuyen automáticamente a docentes. Las cuentas locales anteriores se conservan como respaldo, no como autoridad del servidor.
