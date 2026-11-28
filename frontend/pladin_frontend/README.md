# Frontend de Pladin

Aplicación **React 19 + Vite 6 + TypeScript + Tailwind** para la planificación
académica. Consume la API de FastAPI a través del proxy local de Vite; la clave
de servicio se inyecta del lado servidor y nunca se envía al navegador.

## Arranque recomendado: stack dockerizado

Desde la raíz del repositorio, con Docker en ejecución:

```powershell
# Windows
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

```bash
# Linux
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python scripts/run_pladin_local.py --seed
```

El script arranca FastAPI, Vite y un contenedor n8n, importa los flujos y
publica los webhooks. Abre `http://127.0.0.1:5173/login`.
El arranque automatizado aún no admite macOS.

## Arranque manual (sin n8n)

Requisitos: Node 22, npm 10 y el backend ya iniciado en `http://127.0.0.1:8000`.

```powershell
cd frontend\pladin_frontend
npm ci
$env:PLADIN_API_KEY = "<PLADIN_API_KEY del backend>"
npm run dev
```

```bash
cd frontend/pladin_frontend
npm ci
PLADIN_API_KEY='<PLADIN_API_KEY del backend>' npm run dev
```

También puedes crear `frontend/pladin_frontend/.env.local` (ignorado por Git):

```env
PLADIN_API_URL=http://127.0.0.1:8000
PLADIN_API_KEY=la-misma-clave-del-backend
```

El `.env` de la raíz es del backend; Vite no lo lee.

## Variables del proxy

| Variable | Uso |
|---|---|
| `PLADIN_API_URL` | Destino de `/api/v1`; por defecto `http://127.0.0.1:8000`. |
| `PLADIN_API_KEY` | Se agrega como `X-API-Key` en el proxy. |
| `PLADIN_N8N_IMPORT_URL` | Webhook de vista previa; debe terminar en `/pladin-vista-previa`. |
| `PLADIN_N8N_IMPORT_KEY` | Valor de `X-Pladin-Webhook-Key` para importar. |
| `PLADIN_N8N_CHAT_URL` | Webhook del chatbot; debe terminar en `/pladin-chatbot`. |
| `PLADIN_N8N_REPORT_URL` | Webhook del reporte; debe terminar en `/pladin-reporte`. |
| `PLADIN_N8N_WORKFLOW_KEY` | Secreto de los webhooks de chatbot y reporte. |

Los webhooks con `http://` solo se aceptan en `localhost` o `127.0.0.1`; para
un destino remoto usa HTTPS. Si una URL no termina en la ruta esperada, Vite
detiene el arranque con `Webhook n8n inválido`.

## Rutas principales

| Ruta | Pantalla |
|---|---|
| `/login` | Inicio de sesión de demostración. |
| `/profesor/planificaciones` | Calendario mensual, parciales y progreso. |
| `/profesor/planificaciones/agenda` | Agenda semanal. |
| `/profesor/actividades` | Listado y detalle de actividades. |
| `/profesor/gestion-academica` | Asignaturas, cursos y paralelos. |
| `/profesor/replanificar` | Propuesta de replanificación vía n8n. |
| `/profesor/asistente` | Asistente y chatbot (Ollama opcional). |
| `/profesor/evidencias` | Fotos de evidencia guardadas en el navegador. |
| `/profesor/inclusion` | Ajustes de inclusión en el navegador. |
| `/profesor/notificaciones` | Centro de notificaciones de demostración. |
| `/admin/dashboard` | Panel institucional del administrador. |
| `/supervisor/dashboard` | Panel del supervisor. |

## Cuentas de demostración

`admin@pladin.test`, `supervisor@pladin.test` y `profesor@pladin.test` con clave
inicial `PladinDemo#2026`. El administrador debe cambiarla al entrar. La sesión
dura lo que la pestaña.

**Importante:** las cuentas, catálogos, asignaciones, evidencias, ajustes de
inclusión y fotos se guardan en `localStorage`/`sessionStorage`. No son un
control de acceso del backend ni deben usarse con datos reales.

## Qué es real y qué es demostración

- **Persistido en SQLite:** parciales, semanas y actividades. La agenda, el
  calendario, la importación y la replanificación leen y escriben en la API.
- **n8n:** la vista previa de documentos y las propuestas de replanificación
  pasan por los webhooks cuando están configurados; sin n8n, la importación usa
  la vista previa directa de FastAPI.
- **Simulado en el navegador:** generación de planes con IA, notificaciones,
  evidencias, inclusión y catálogos institucionales.
- **Chatbot:** usa Ollama local a través de n8n. Si Ollama no está disponible,
  el flujo devuelve un error controlado y conserva los datos recuperados.
- **WhatsApp:** no se habilita ni se envía desde el navegador.

## Calidad

```powershell
npm ci
npm run build
npm run lint
npm run format:check
```

Para comprobar también el backend y los flujos n8n, ejecuta los comandos de
verificación desde la raíz descritos en el [README principal](../../../README.md).

`npm run build` ejecuta `tsc -b` y `vite build`; el resultado queda en `dist/`.

## Notas de seguridad

- No publiques Vite como servidor autenticado. El proxy local solo escucha en
  `127.0.0.1` y rechaza peticiones con `Origin`/`Host` ajenos.
- Producción requiere sesión de usuario, permisos por rol y un proxy
  autenticado que inyecte la clave de servicio.
- No copies secretos en capturas, consola del navegador ni en el repositorio.
