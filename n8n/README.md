# Automatización con n8n

## Archivos incluidos

Los ocho flujos están versionados en este directorio:

| Archivo | Disparador | Estado |
|---|---|---|
| `vista-previa-documentos.json` | POST `pladin-vista-previa` | Importado por el script local. |
| `chatbot.json` | POST `pladin-chatbot` | Importado por el script local. |
| `generar-semana.json` | POST `pladin-generar-semana` | Importación manual hasta integrar el script local. |
| `replanificar.json` | POST `pladin-replanificar` | Importado por el script local. |
| `reporte.json` | POST `pladin-reporte` | Importado por el script local. |
| `alertas.json` | Programado (07:00 Ecuador) | Manual; no lo importa el script. |
| `feriados.json` | POST `pladin-feriados` | Manual. |
| `notificaciones-whatsapp.json` | Programado (07:00 Ecuador) | Manual; no envía por defecto. |

## Despliegue completo con Docker Compose

Desde la raíz del repositorio, `docker compose up -d` inicializa credenciales,
importa y publica los flujos compatibles, conserva n8n en un volumen y descarga
el modelo Ollama `qwen2.5:3b`. El flujo de WhatsApp se importa pero permanece
desactivado porque necesita credenciales de un proveedor externo. Revisa
[flujo.md](../flujo.md) para el recorrido de demo y las cuentas.

## Despliegue local de desarrollo

Desde la raíz del repositorio, con Docker en ejecución:

```powershell
# Windows
.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

```bash
# Linux
.venv/bin/python scripts/run_pladin_local.py --seed
```

El script:

1. Crea un contenedor n8n efímero (`docker.n8n.io/n8nio/n8n:stable`).
2. Genera credenciales Header Auth temporales.
3. Importa y publica los cuatro flujos principales.
4. Reescribe las URLs de los flujos para que el contenedor llegue a FastAPI:
   - Windows: `http://host.docker.internal:8000`.
   - Linux: `http://127.0.0.1:8000` con `--network host`.
5. Expone n8n en `http://127.0.0.1:5678` (Windows) o en la red del host
(Linux).

El contenedor y su volumen se eliminan al detener el script con `Ctrl+C`.

## Importación manual

1. Levanta FastAPI según `backend/README.md`.
2. Abre el editor de n8n y usa **Import from File** con el JSON deseado.
3. En los nodos HTTP configura una credencial **Header Auth** con
   `X-API-Key` y el valor de `PLADIN_API_KEY`.
4. En cada webhook configura otra credencial **Header Auth** con
   `X-Pladin-Webhook-Key` y un secreto exclusivo.
5. Si n8n corre en Docker Desktop (Windows), reemplaza en los nodos HTTP
   `http://127.0.0.1:8000` por `http://host.docker.internal:8000`. En Linux con
   `--network host` no hace falta.
6. Pulsa **Listen for test event** y llama al webhook de prueba:

```powershell
# Windows PowerShell
curl.exe -i -H "X-Pladin-Webhook-Key: $env:PLADIN_WEBHOOK_KEY" -F "file=@plan.xlsx" "http://localhost:5678/webhook-test/pladin-vista-previa"
```

```bash
# Linux
curl -i -H "X-Pladin-Webhook-Key: $PLADIN_WEBHOOK_KEY" -F 'file=@plan.xlsx' 'http://localhost:5678/webhook-test/pladin-vista-previa'
```

El campo multipart se llama `file`. El nodo HTTP reenvía ese campo con el mismo
nombre y el flujo devuelve el código y el JSON de la API.

## Seguridad

- No publiques los JSON con credenciales ni pegues secretos en el editor.
- Usa una red privada y HTTPS cuando n8n y FastAPI no estén en el mismo host.
- Los flujos no guardan ejecuciones; no compartas capturas con secretos.
- Prueba los casos `200`, `401`, `413` y `422` con datos ficticios antes de
  publicar un webhook.
- El flujo de WhatsApp queda en modo de reserva/ensayo; no envía mensajes si
  `PLADIN_WHATSAPP_ENABLED=false`.

## Ollama para el chatbot

El chatbot requiere Ollama. En Windows el contenedor n8n lo alcanza con
`host.docker.internal:11434`; en Linux con `127.0.0.1:11434`. El script reescribe
la URL automáticamente.

```bash
docker run -d --name pladin-ollama -p 127.0.0.1:11434:11434 -e OLLAMA_NO_CLOUD=1 -v pladin-ollama:/root/.ollama ollama/ollama:latest
docker exec pladin-ollama ollama pull qwen2.5:3b
```

## Propuestas semanales (sin escritura)

`generar-semana.json` recibe JSON con `parcial_id` (entero positivo), `tema`
(texto), `desde`/`hasta` (fechas AAAA-MM-DD en un máximo de siete días) y
`hora_inicio`/`hora_fin` (HH:MM). `feriados` es una lista **opcional** de fechas
proporcionadas por el llamante; no se sincroniza automáticamente con un
calendario nacional ni se verifica contra los feriados guardados en FastAPI.
El flujo lee las semanas del parcial en FastAPI y consulta a Ollama local; la
respuesta contiene `decision: "propuesta"`, `aplicado: false` y actividades con
`semana_id` y `tema`. **No** llama a `POST /actividades/importar` ni guarda datos.
El docente debe revisar y confirmar por separado en la API. Requiere las
credenciales Header Auth indicadas arriba y Ollama local con `qwen2.5:3b`.
Las alertas a 7 y 3 días usan únicamente fechas de feriados previamente
guardadas en FastAPI; este flujo no registra feriados ni envía mensajes.

## Otros flujos

Ver [Automatizaciones](automatizaciones.md) para chatbot, feriados, vista previa
de replanificación, resumen diario de alertas, reporte operativo y WhatsApp.
