# Especificación: orquestación académica en n8n

**Rama de trabajo**: `feat/backend-fastapi`
**Estado**: Implementación local

## Historias de usuario

### P1 — Importar planificación con revisión (docs/diagramas/secuencia.md §1)
Como docente, quiero que el flujo distinga plantillas listas, filas con errores y archivos no importables, para corregirlos antes de confirmar en la API. Dado un resultado válido, parcial, vacío o inválido, el flujo indica la acción, mantiene los datos de vista previa y nunca guarda actividades.

### P1 — Chatbot con enrutamiento (docs/idea.md §5)
Como docente, quiero pedir ayuda, consultar el calendario o pedir un plan. Dado `Plan: Fracciones` o una consulta de agenda válida, n8n identifica la intención y llama a FastAPI. Dado ayuda, una entrada inválida o una instrucción no reconocida, responde sin tocar la API. El borrador no se guarda.

### P2 — Alertas y replanificación (docs/idea.md §4–5)
Como docente o supervisor, quiero que las alertas estén separadas por destinatario y prioridad. Dado un resumen con alertas duplicadas, se genera como máximo un digest por audiencia; si no hay avisos no se produce nada para entregar. Dada una propuesta de replanificación, n8n señala si está lista para revisión y enumera los cambios sin aplicarlos; si está truncada o hay actividades sin cupo, deriva a ajuste manual.

## Requisitos

- FR-001: conservar la validación de archivos y persistencia en FastAPI; n8n decide el siguiente paso usando el resultado.
- FR-002: validar solicitudes, elegir rutas y mantener estados HTTP de error del backend cuando corresponda.
- FR-003: clasificar recordatorios para docentes, y atrasos/feriados para docentes y supervisores; ordenar por prioridad y deduplicar por audiencia dentro del resumen. No hay envío real.
- FR-004: tratar fechas de replanificación como propuestas que necesitan confirmación; no exponer como aplicadas.
- FR-005: no almacenar credenciales ni publicar estos cambios en producción. Sin IA generativa, voz ni confirmación persistida en esta fase.

## Criterios de éxito

- SC-001: pruebas de decisión cubren entradas válidas, inválidas, parciales y fallos del backend.
- SC-002: una prueba con n8n real recorre ramas webhook y consulta/agrupación del digest con datos ficticios.
- SC-003: no se crean ni modifican actividades al importar una vista previa, consultar el chatbot o pedir una replanificación.

## Ampliación de replanificación

FR-006: n8n valida la entrada, consulta un contexto de solo lectura, descarta fines de semana, feriados y días ocupados, asigna hasta una actividad por día libre y separa las actividades sin cupo. El editor ofrece una demostración manual ficticia sin backend.
