# Automatizaciones de Pladin

Importa los JSON sin publicarlos. En cada nodo HTTP selecciona una credencial
Header Auth con `X-API-Key` y reemplaza `http://127.0.0.1:8000` por la URL HTTPS
autorizada de FastAPI si usas Cloud. En cada webhook configura otra credencial
Header Auth con `X-Pladin-Webhook-Key`. Solo usa datos ficticios: la API tiene
una clave de servicio compartida, no implementa permisos individuales y no debe
llamarse directamente desde el navegador de un usuario final.

| Archivo | Disparador | Entrada y resultado |
| --- | --- | --- |
| `chatbot.json` | POST `pladin-chatbot` | `mensaje`, `desde` y `hasta` opcionales en pareja. `calendario` consulta actividades y `Plan: tema` produce un borrador por plantilla. No usa IA generativa, no transcribe voz y no escribe actividades. |
| `replanificar.json` | POST `pladin-replanificar` | `parcial_id`, `fecha_no_laborable` y opcional `feriados` (lista de fechas). Sugiere fechas hábiles libres dentro del parcial. No aplica cambios y no valida disponibilidad de profesor/aula. |
| `feriados.json` | POST `pladin-feriados` | `fecha` y `nombre`. Actualiza el único registro de esa fecha; reserva este webhook para el equipo autorizado. |
| `alertas.json` | Diario, 07:00 Ecuador continental | Consulta feriados a 3 y 7 días, atrasos de ayer y recordatorios de hoy/mañana. Produce un resumen; no envía notificaciones. Ejecutar manualmente para revisar antes de conectarlo a un canal. |
| `reporte.json` | POST `pladin-reporte` | `desde` y `hasta` opcionales en pareja. Cuenta actividades por estado y calcula porcentaje de actividades dictadas excluyendo canceladas. No mide cumplimiento del sílabo. |

Ejemplo de cuerpo JSON: `{ "mensaje": "Plan: Fracciones" }`. Para inspeccionar
el resumen de alertas en una fecha de prueba llama a
`GET /api/v1/automatizacion/alertas?fecha=2026-03-02` desde un cliente autorizado.
Los rangos sin fechas abarcan hoy y los seis días siguientes. Los documentos se
procesan en el flujo separado `vista-previa-documentos.json`.

Pendiente: elegir proveedor para generación y transcripción, conectar canal de
entrega y destinatarios, deduplicar envíos, reportar por institución/docente y
aplicar la replanificación tras confirmación con trazabilidad.

## Decisiones dentro de n8n

- Chatbot: clasifica el mensaje, valida el rango solo al consultar agenda y responde localmente para ayuda o error. Las consultas válidas llegan a FastAPI.
- Documentos: `decision` distingue listo para revisar, corrección de filas, ausencia de filas válidas y archivo vacío. `guardado` nunca es verdadero en la vista previa. Un error HTTP de FastAPI se devuelve como tal.
- Replanificación: `decision` indica confirmación requerida, ajuste manual o sin cambios. `cambios` enumera actividad, fecha y semana propuestas. No hay aplicación de cambios en este flujo.
- Alertas: un resumen por audiencia como máximo, sin duplicados dentro de la ejecución. Se ordena por atrasos, feriados y recordatorios. Los recordatorios no van al supervisor. No hay entrega de mensajes; el nodo genera asunto y texto para una futura integración.

La especificación, plan y tareas están en `specs/001-orquestacion-n8n/`.

### Replanificación: motor en n8n y demostración

El webhook valida datos y consulta `POST /api/v1/automatizacion/replanificar/contexto` para leer un snapshot. n8n calcula los días hábiles, excluye feriados, fines de semana y días ocupados, asigna una actividad por día y separa las que quedaron sin cupo. No guarda cambios ni verifica disponibilidad de profesores o aulas.

En el editor, ejecuta **Ejecutar demo sin backend** y abre **Mostrar resultado de demo**. La muestra contiene tres actividades: dos reciben fechas y una queda sin cupo. No requiere credenciales, no consulta FastAPI y no usa datos reales. Para usar el webhook real, despliega el backend actualizado y configura la URL HTTPS y las credenciales de servicio.
