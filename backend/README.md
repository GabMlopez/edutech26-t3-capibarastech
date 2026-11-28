# Backend de Pladin

Prototipo interno: **FastAPI + SQLite**. Cubre parciales, semanas, actividades,
consulta de calendario, importación de una plantilla OOXML, alertas,
replanificación y reporte operativo. No incluye login por usuario, roles,
aislamiento institucional, evidencias ni reportes de cumplimiento del sílabo.

> La clave de servicio no debe enviarse al frontend ni usarse como sustituto del
> login. Usa datos ficticios y mantén el servicio en una red privada.

## Requisitos

- Python 3.11 o superior (probado con 3.13 en Windows y Linux).
- `tzdata` viene en `requirements.txt`: es obligatorio en Windows porque el
  sistema no incluye la base IANA de zonas horarias que usa
  `America/Guayaquil`.

## Inicio local desde la raíz

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item .env.example .env

# Genera una clave y pégala en PLADIN_API_KEY dentro de .env
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(32))"

.\.venv\Scripts\python.exe -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000
```

### Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cp -n .env.example .env
.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(32))'
.venv/bin/python -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000
```

Swagger: `http://127.0.0.1:8000/docs`. Usa **Authorize** con `PLADIN_API_KEY`.
`GET /health` es público. La base se crea en `PLADIN_DB_PATH` al iniciar.

### Variables que usa el prototipo

| Variable | Obligatoria | Uso |
|---|---|---|
| `PLADIN_API_KEY` | Sí | Clave de servicio para `X-API-Key`. |
| `PLADIN_DB_PATH` | No | Ruta SQLite; por defecto `data/pladin.sqlite3`. |
| `PLADIN_N8N_REPLAN_URL` | Solo replanificación | Webhook `pladin-replanificar`. |
| `PLADIN_N8N_REPLAN_KEY` | Solo replanificación | Valor de `X-Pladin-Webhook-Key`. |
| `PLADIN_WHATSAPP_ENABLED` | No | `true` solo para pruebas controladas; por defecto `false`. |
| `PLADIN_WHATSAPP_CONTACTS` | No | Arreglo JSON de contactos autorizados. |

Las demás variables de `.env.example` pertenecen al diseño de producción y aún
no se leen desde el código.

### Reiniciar la base

Detén el backend y elimina el archivo configurado en `PLADIN_DB_PATH`:

```powershell
Remove-Item data\pladin.sqlite3
```

En Linux: `rm data/pladin.sqlite3`. Verifica que `PLADIN_DB_PATH` apunte a
ese archivo antes de borrarlo.

## Planificación e importación

- `POST /api/v1/parciales`: `{ "nombre": "Parcial 1", "fecha_inicio": "2026-03-02", "fecha_fin": "2026-03-31" }`.
  Crea automáticamente las semanas del rango.
- `GET /api/v1/parciales` y `GET /api/v1/parciales/{id}/semanas`.
- `POST /api/v1/actividades`: crea una actividad con `semana_id`, `titulo`,
  `tipo`, `fecha`, y opcionalmente `descripcion`, `hora_inicio`, `hora_fin`,
  `aula` y `estado`. `GET`, `PUT` y `DELETE` por ID.
- `GET /api/v1/actividades`: filtros `desde`, `hasta`, `semana_id` y paginación
  `limit`/`offset`, con respuesta `items`, `total`, `limit` y `offset`.
- `POST /api/v1/documentos/vista-previa`: multipart, campo `file`, máximo 5 MiB.
  Procesa la primera hoja o primera tabla; devuelve `format`, `activities` y
  `errors` por fila/campo, sin guardar cambios.
- `POST /api/v1/actividades/importar`: después de revisar los errores, añade
  `semana_id` a cada actividad y envía `{ "actividades": [...] }`. La operación
  completa es atómica. Reintentar una importación exitosa puede crear duplicados.

### Plantilla de importación

Primera fila, en este orden:

| titulo | descripcion | tipo | fecha | hora_inicio | hora_fin | aula |
| --- | --- | --- | --- | --- | --- | --- |
| Fracciones | Repaso | clase | 2026-03-03 | 09:00 | 10:00 | A1 |

Tipos: `clase`, `tarea`, `leccion`, `prueba`, `examen`, `tutoria`. Título, tipo
y fecha son obligatorios; si hay hora de fin debe ser posterior a la de inicio.
Máximo 500 filas; evitar fórmulas y celdas combinadas. No usar `.xls`, `.doc`
ni documentos Word sin tabla.

## Automatizaciones

- `GET /api/v1/automatizacion/alertas?fecha=AAAA-MM-DD`
- `POST /api/v1/automatizacion/feriados`
- `POST /api/v1/automatizacion/replanificar/contexto`
- `POST /api/v1/automatizacion/replanificar/propuesta` (llama a n8n)
- `POST /api/v1/automatizacion/replanificar/aplicar` (confirma cambios)
- `POST /api/v1/automatizacion/reporte`
- `GET /api/v1/automatizacion/whatsapp/contexto`
- `POST /api/v1/automatizacion/whatsapp/reservar`

## Pruebas

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend/tests -q
.\.venv\Scripts\ruff.exe check backend
```

En Linux usa `.venv/bin/python` y `.venv/bin/ruff`.

Para el recorrido completo con n8n dockerizado, vuelve a la raíz y ejecuta
`python scripts/run_pladin_local.py --seed` según el [README principal](../README.md).
El script dockerizado admite Windows y Linux; macOS todavía no está soportado.
