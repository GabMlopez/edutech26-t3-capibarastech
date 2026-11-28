# Automatizaciones de Pladin

Los flujos se importan sin publicar. En cada nodo HTTP usa una credencial
**Header Auth** con `X-API-Key`; en cada webhook, otra con
`X-Pladin-Webhook-Key`. Solo usa datos ficticios: la API tiene una clave de
servicio compartida, no implementa permisos individuales y no debe llamarse
directamente desde el navegador de un usuario final.

## Arranque local con n8n dockerizado

La forma recomendada es el script de la raíz:

```powershell
# Windows
.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

```bash
# Linux
.venv/bin/python scripts/run_pladin_local.py --seed
```

El script importa y publica `replanificar`, `chatbot`, `reporte` y
`vista-previa-documentos`, y reescribe las URLs de loopback para que el
contenedor llegue al host. En Windows usa `host.docker.internal`; en Linux usa
la red del host. macOS no está soportado actualmente. Los flujos `alertas`, `feriados` y `notificaciones-whatsapp`
se importan manualmente.

## Flujos

| Archivo | Disparador | Entrada y resultado |
| --- | --- | --- |
| `chatbot.json` | POST `pladin-chatbot` | `mensaje`, últimas cuatro interacciones en `historial`, y `desde`/`hasta` opcionales. Ollama conversa en español y clasifica la intención; n8n valida la salida y solo permite una consulta de agenda de lectura vía FastAPI. |
| `replanificar.json` | POST `pladin-replanificar` | `parcial_id`, `fecha_no_laborable` y opcional `feriados`. Sugiere fechas hábiles libres dentro del parcial. No aplica cambios ni valida disponibilidad de profesor/aula. |
| `feriados.json` | POST `pladin-feriados` | `fecha` y `nombre`. Actualiza el único registro de esa fecha; reserva este webhook para el equipo autorizado. |
| `alertas.json` | Diario, 07:00 Ecuador | Consulta feriados a 3 y 7 días, atrasos de ayer y recordatorios de hoy/mañana. Produce un resumen; no envía notificaciones. |
| `reporte.json` | POST `pladin-reporte` | `desde` y `hasta` opcionales en pareja. Cuenta actividades por estado y calcula porcentaje de actividades dictadas excluyendo canceladas. No mide cumplimiento del sílabo. |
| `vista-previa-documentos.json` | POST `pladin-vista-previa` | Reenvía un `.xlsx`/`.docx` a FastAPI y devuelve la vista previa; nunca guarda actividades. |

Ejemplo de cuerpo JSON: `{ "mensaje": "Plan: Fracciones" }`. Para inspeccionar el
resumen de alertas en una fecha de prueba:

```bash
curl -H "X-API-Key: $PLADIN_API_KEY" \
  "http://127.0.0.1:8000/api/v1/automatizacion/alertas?fecha=2026-03-02"
```

Los rangos sin fechas abarcan hoy y los seis días siguientes.

## Decisiones dentro de n8n

- **Chatbot:** clasifica el mensaje, valida el rango solo al consultar agenda y
  responde localmente para ayuda o error. Las consultas válidas llegan a FastAPI.
- **Documentos:** `decision` distingue listo para revisar, corrección de filas,
  ausencia de filas válidas y archivo vacío. `guardado` nunca es verdadero en la
  vista previa. Un error HTTP de FastAPI se devuelve como tal.
- **Replanificación:** `decision` indica confirmación requerida, ajuste manual o
  sin cambios. `cambios` enumera actividad, fecha y semana propuestas. El flujo
  no aplica cambios.
- **Alertas:** un resumen por audiencia como máximo, sin duplicados dentro de la
  ejecución. Se ordena por atrasos, feriados y recordatorios. No hay entrega de
  mensajes; el nodo genera asunto y texto para una futura integración.

La especificación, plan y tareas están en `specs/001-orquestacion-n8n/`.

## Replanificación: recorrido integrado

1. El servidor del frontend (o un proxy autenticado, no JavaScript del navegador)
   llama a `POST /api/v1/automatizacion/replanificar/propuesta` con el
   `X-API-Key` del backend guardado del lado servidor y un cuerpo como
   `{"parcial_id":1,"fecha_no_laborable":"2026-03-05"}`.
2. FastAPI invoca el webhook `pladin-replanificar` usando
   `PLADIN_N8N_REPLAN_URL` y `PLADIN_N8N_REPLAN_KEY` (valor de la credencial
   `X-Pladin-Webhook-Key`).
3. n8n consulta `POST /api/v1/automatizacion/replanificar/contexto` con su
   credencial independiente `X-API-Key`. En Docker Desktop, la URL del nodo debe
   ser `http://host.docker.internal:8000`; el script la ajusta automáticamente.
4. n8n calcula los días hábiles, excluye feriados, fines de semana y días
   ocupados, asigna una actividad por día y separa las que quedaron sin cupo. La
   API devuelve `decision`, `propuestas`, `sin_cupo` y `aplicado: false` al
   frontend para mostrar la propuesta. No hay escritura hasta confirmar.
5. Al confirmar, `POST /api/v1/automatizacion/replanificar/aplicar` valida de
   nuevo fechas, feriados y ocupación, y actualiza SQLite en una transacción.

El caso de presentación debe usar registros de prueba creados en FastAPI, no un
calendario fijo insertado en n8n. Con el script, `--seed` crea el parcial
sintético y la fecha sugerida.

## WhatsApp Cloud: resumen diario opcional

`notificaciones-whatsapp.json` consulta FastAPI a las 07:00 (Ecuador
continental), agrupa por número y reserva un solo intento por número y día en
SQLite. La reserva no se libera si falla el envío para evitar reintentos que
dupliquen mensajes; `aceptado_por_meta` no significa entregado. No guarda
ejecuciones.

1. Desplegar el backend actualizado. Configurar `PLADIN_WHATSAPP_CONTACTS` en el
   entorno privado como un arreglo JSON de objetos `parcial_id`, `rol`
   (`docente` o `supervisor`), `telefono` (E.164) y `consentimiento` (booleano).
   No versionar los contactos. Los recordatorios van al docente de su parcial;
   los atrasos van a docente y supervisor; los feriados son generales para los
   destinatarios autorizados. No enviar nombres ni títulos de clases.
2. Configurar los dos nodos de FastAPI con la URL correcta y la credencial
   privada `X-API-Key`. En el nodo de Meta sustituir `0` por el **Phone Number
   ID** del remitente y asociar una credencial Header Auth `Authorization` con
   valor `Bearer <token de Meta>`. Nunca pegues el token en el JSON del flujo.
3. Aprobar en WhatsApp Manager la plantilla `pladin_alerta_diaria`, idioma `es`,
   con cuatro variables de texto en el cuerpo, en orden: fecha, atrasos,
   feriados y recordatorios.
4. Con `PLADIN_WHATSAPP_ENABLED=false`, verifica el flujo sin enviar. Activa
   `true` y publica solo después de validar credenciales, consentimiento y
   destinatarios.

## IA generativa local del chatbot

En Windows/macOS con Docker Desktop, o en Linux con Docker Engine:

```bash
docker run -d --name pladin-ollama -p 127.0.0.1:11434:11434 -e OLLAMA_NO_CLOUD=1 -v pladin-ollama:/root/.ollama ollama/ollama:latest
docker exec pladin-ollama ollama pull qwen2.5:3b
```

Si el contenedor ya existe pero está detenido, usa `docker start pladin-ollama`.
La URL local de Ollama no funciona desde n8n Cloud: en ese caso configura un
Ollama accesible por HTTPS.

En el asistente del profesor, elige una agenda con actividades para ver
«Resumen IA». En n8n, sigue **Preparar conversación → Clasificar con Ollama →
Validar decisión de IA → Redactar conversación**. Para agenda, la rama consulta
FastAPI y puede pedir al modelo un resumen basado en las categorías de SQLite;
los títulos y fechas se muestran desde la respuesta original, no a partir de
texto generado. El historial solo existe mientras el asistente está montado; el
workflow no guarda datos de ejecución. Si Ollama falla antes de clasificar, se
indica el error; si falla al redactar el resumen después de consultar, se
conservan los registros recuperados. El acceso por roles sigue siendo de
demostración.

## Pendiente

- Elegir proveedor para generación y transcripción.
- Conectar canal de entrega y destinatarios reales.
- Deduplicar envíos entre ejecuciones.
- Reportar por institución/docente.
- Aplicar la replanificación con trazabilidad de aprobación.
