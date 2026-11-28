# Automatizaciones de Pladin

Importa los JSON sin publicarlos. En cada nodo HTTP selecciona una credencial
Header Auth con `X-API-Key` y reemplaza `http://127.0.0.1:8000` por la URL HTTPS
autorizada de FastAPI si usas Cloud. En cada webhook configura otra credencial
Header Auth con `X-Pladin-Webhook-Key`. Solo usa datos ficticios: la API tiene
una clave de servicio compartida, no implementa permisos individuales y no debe
llamarse directamente desde el navegador de un usuario final.

| Archivo | Disparador | Entrada y resultado |
| --- | --- | --- |
| `chatbot.json` | POST `pladin-chatbot` | `mensaje`, `desde` y `hasta` opcionales en pareja. `agenda` y `actividades de hoy` consultan SQLite a través de FastAPI; n8n clasifica preguntas permitidas, ofrece sugerencias y devuelve enlaces de navegación o actividades guardadas. Las preguntas ajenas a Pladin no consultan la base. Cuando hay actividades, n8n pide a Ollama un resumen generativo de sus tipos y estados agregados; nunca envía mensajes libres, títulos o datos de usuario al modelo. La lista sigue viniendo de SQLite y el flujo no escribe actividades. El lanzador conecta el asistente al webhook local; el acceso por roles sigue siendo de demostración. |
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

### Replanificación: recorrido integrado

1. El servidor del frontend (o un proxy autenticado, no JavaScript del navegador) llama a `POST /api/v1/automatizacion/replanificar/propuesta` con el `X-API-Key` del backend guardado del lado servidor y un cuerpo como `{"parcial_id":1,"fecha_no_laborable":"2026-03-05"}`.
2. FastAPI invoca el webhook `pladin-replanificar` usando `PLADIN_N8N_REPLAN_URL` y `PLADIN_N8N_REPLAN_KEY` (valor de la credencial `X-Pladin-Webhook-Key`). En Cloud, usar la URL HTTPS del webhook publicado tras verificar la configuración.
3. n8n consulta `POST /api/v1/automatizacion/replanificar/contexto` con su credencial independiente `X-API-Key`. Por ello el backend actualizado debe ser alcanzable por HTTPS desde n8n Cloud.
4. n8n calcula los días hábiles, excluye feriados, fines de semana y días ocupados, asigna una actividad por día y separa las que quedaron sin cupo. La API devuelve `decision`, `propuestas`, `sin_cupo` y `aplicado: false` al frontend para mostrar la propuesta. No hay escritura.

El caso de presentación debe usar registros de prueba creados en FastAPI, no un calendario fijo insertado en n8n. No publicar hasta conectar la API y verificar el recorrido con el frontend.

### WhatsApp Cloud: resumen diario opcional

`notificaciones-whatsapp.json` consulta FastAPI a las 07:00 (Ecuador continental),
agrupa por número y reserva un solo intento por número y día en SQLite. La
reserva no se libera si falla el envío para evitar reintentos que dupliquen
mensajes; `aceptado_por_meta` no significa entregado. No guarda ejecuciones.

1. Desplegar el backend actualizado. Configurar `PLADIN_WHATSAPP_CONTACTS` en
   el entorno privado como un arreglo JSON de objetos `parcial_id`, `rol`
   (`docente` o `supervisor`), `telefono` (E.164) y `consentimiento` (booleano).
   No versionar los contactos. Los recordatorios van al docente de su parcial;
   los atrasos van a docente y supervisor asignados; los feriados son generales
   para los destinatarios autorizados. No enviar nombres ni títulos de clases.
2. Configurar los dos nodos de FastAPI con la URL HTTPS y la credencial privada
   `X-API-Key`. En el nodo de Meta sustituir `0` por el **Phone Number ID** del
   remitente, y asociar una credencial Header Auth `Authorization` con valor
   `Bearer <token de Meta>`. Nunca pegar el token en el JSON del flujo ni en el chat.
3. Aprobar en WhatsApp Manager la plantilla `pladin_alerta_diaria`, idioma `es`,
   con cuatro variables de texto en el cuerpo, en orden: fecha, atrasos,
   feriados y recordatorios. Ejemplo: `Resumen Pladin del {{1}}. Atrasos: {{2}}.
   Feriados próximos: {{3}}. Recordatorios: {{4}}.`
4. Con `PLADIN_WHATSAPP_ENABLED=false`, verificar el flujo sin enviar. Probar
   primero con un número autorizado del equipo y activar `true` y publicar
   solo después de validar credenciales, consentimiento y destinatarios.

### IA generativa local del chatbot

En Linux, con el puerto 11434 libre y sin otro Ollama escuchando:

```bash
docker run -d --name pladin-ollama -p 127.0.0.1:11434:11434 -e OLLAMA_NO_CLOUD=1 -v pladin-ollama:/root/.ollama ollama/ollama:latest
docker exec pladin-ollama ollama pull qwen2.5:1.5b
.venv/bin/python scripts/run_pladin_local.py --seed
```

Si el contenedor ya existe pero está detenido, usa `docker start pladin-ollama` en vez de crearlo de nuevo. En el asistente del profesor, elige una agenda con actividades para ver «Resumen IA». En n8n, sigue los nodos **Construir contexto para IA → ¿Hay agenda para resumir? → Generar resumen con Ollama → Validar resumen de IA**. Si Ollama no está disponible o el resumen no supera las validaciones de formato, solo aparecen los registros reales. No se genera un resumen para una agenda vacía ni para navegación. La URL local de Ollama no funciona desde n8n Cloud.
