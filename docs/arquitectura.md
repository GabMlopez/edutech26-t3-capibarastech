# Arquitectura

> **Prototipo local con n8n dockerizado.** FastAPI y SQLite cubren la
> planificación; React/Vite es el cliente; n8n corre en un contenedor efímero y
> orquesta importación, replanificación, alertas y chatbot. La autenticación
> real, el despliegue a Internet y el almacenamiento de evidencias siguen
> pendientes.

## Vista de contexto

```mermaid
flowchart LR
    U[Profesor / Supervisor / Administrador] -->|HTTPS local| W[Frontend React + Vite]
    W -->|proxy /api/v1| A[FastAPI]
    W -->|proxy /integraciones/n8n| N[n8n en Docker]
    A -->|SQLite| DB[(data/pladin.sqlite3)]
    A -->|webhook servidor a servidor| N
    N -->|X-API-Key| A
    N -->|HTTP local| O[Ollama opcional]
```

## Stack implementado

| Capa | Tecnología | Estado |
|---|---|---|
| Frontend | React 19, Vite 6, TypeScript, Tailwind, Radix | Funcional; roles y catálogos demo en el navegador. |
| Backend | FastAPI 0.165, Pydantic 2, SQLite | Funcional para planificación, importación y automatizaciones. |
| Automatización | n8n `stable` en Docker | Siete flujos versionados; el script importa y publica cuatro. |
| IA conversacional | Ollama (`qwen2.5:3b`) vía n8n | Opcional; sin Ollama el resto sigue funcionando. |
| Generación de planes | Servicio simulado en el frontend | No usa un modelo real todavía. |
| Pruebas | pytest, ruff, ESLint, `node --test` | Backend 24, n8n 8; build y lint del frontend. |

## Despliegue local dockerizado

`scripts/run_pladin_local.py` es el punto de entrada:

1. Verifica que Docker esté en ejecución.
2. Crea un contenedor n8n efímero con un volumen temporal.
3. Genera credenciales Header Auth para webhooks y para la API.
4. Importa y publica los flujos de `n8n/` (`replanificar`, `chatbot`,
   `reporte`, `vista-previa-documentos`).
5. Reescribe las URLs `127.0.0.1` de los flujos según el sistema:
   - Windows: `host.docker.internal` para llegar al host.
   - Linux: red del host.
6. Arranca FastAPI en `127.0.0.1:8000` y Vite en `127.0.0.1:5173`.
7. Con `--seed`, crea un parcial sintético y actividades para probar la
   replanificación.

| Servicio | Ubicación | Puerto |
|---|---|---|
| Frontend | Host | `5173` |
| API | Host | `8000` |
| n8n | Contenedor Docker | `5678` |
| Ollama | Host o contenedor aparte | `11434` |

En Windows el puerto de n8n se publica con `-p 127.0.0.1:5678:5678`; en
Linux se usa `--network host`. El script automatizado no admite macOS. El contenedor y su volumen se eliminan al
detener el script. SQLite persiste en `data/pladin.sqlite3`.

## Componentes

- **Autenticación:** demostración en el navegador (PBKDF2 en `localStorage`).
  No protege la API. La API usa una clave de servicio compartida.
- **Planificación:** parciales, semanas generadas automáticamente, actividades y
  calendario. Persistencia real en SQLite.
- **Ingestión de documentos:** vista previa `.xlsx`/`.docx` sin persistencia;
  confirmación atómica mediante `POST /actividades/importar`.
- **Calendario y agenda:** consultas por rango y por semana desde el frontend.
- **Replanificación:** n8n calcula días hábiles, excluye feriados, fines de
  semana y días ocupados; FastAPI solo aplica cambios tras confirmación.
- **Reportes:** conteo por estado y porcentaje de actividades dictadas; no mide
  cumplimiento del sílabo.
- **Evidencias e inclusión:** prototipo local del navegador; no hay subida real.

## Seguridad

- `PLADIN_API_KEY` solo vive en el backend y en el proxy de Vite.
- Los webhooks de n8n usan `X-Pladin-Webhook-Key`; las llamadas de n8n a FastAPI
  usan una credencial `X-API-Key` independiente.
- El proxy de Vite escucha en `127.0.0.1` y rechaza `Origin`/`Host` ajenos.
- No se envían notificaciones reales por WhatsApp; el flujo queda en modo
  reserva/ensayo.
- No se recolectan datos de estudiantes (LOPDP).

## Decisiones

| Tema | Decisión actual | Pendiente |
|---|---|---|
| Frontend | React + Vite + TypeScript | PWA/móvil y accesibilidad formal. |
| Backend | FastAPI + SQLite | Autenticación, roles y migraciones. |
| Automatización | n8n en Docker, flujos versionados | Entrega real de notificaciones y deduplicación. |
| IA | Ollama local para chatbot; plan simulado | Proveedor de generación, dictado y revisión de evidencias. |
| Evidencias | Solo fotos locales del navegador | Almacenamiento S3/local y validación. |
| Reportes | Reporte operativo por estado | Reporte de cumplimiento por institución/curso. |
| Despliegue | Local con Docker para n8n | Hosting, HTTPS, respaldos y observabilidad. |

## Restricciones conocidas

- Debe funcionar en **web y móvil**.
- Roles diferenciados: administrador, supervisor y profesor.
- Sin gestión de datos de estudiantes.
- Orientado a instituciones públicas.
- La planificación personal del profesor queda fuera del sistema.

## Diagramas

- `docs/diagramas/flujo-datos.md` — flujo objetivo del producto.
- `docs/diagramas/secuencia.md` — secuencias objetivo (diseño, no estado
  necesariamente implementado).
