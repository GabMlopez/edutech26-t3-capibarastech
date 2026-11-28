# Backend de Pladin

Prototipo interno: FastAPI + SQLite. Incluye parciales, semanas, actividades,
consulta de calendario e importación de una plantilla. No hay todavía login
por usuario, roles, aislamiento institucional, IA, evidencias ni reportes.
La clave de servicio no debe enviarse al frontend ni usarse como sustituto del
login. Usa únicamente datos ficticios y mantén el servicio en una red privada.

## Inicio local desde la raíz

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cp -n .env.example .env
# Edita .env: PLADIN_API_KEY debe tener un valor aleatorio, por ejemplo:
# .venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(32))'
.venv/bin/uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000
```

Swagger: `http://127.0.0.1:8000/docs`. Usa **Authorize** con `PLADIN_API_KEY`.
`GET /health` es público. La base se crea en `PLADIN_DB_PATH` al iniciar.

## Planificación e importación

- `POST /api/v1/parciales`: `{ "nombre": "Parcial 1", "fecha_inicio": "2026-03-02", "fecha_fin": "2026-03-31" }`.
- `GET /api/v1/parciales/{id}/semanas`: devuelve IDs y rangos de semanas.
- `POST /api/v1/actividades`: crea una actividad con `semana_id`, `titulo`,
  `tipo`, `fecha`, y opcionalmente `descripcion`, `hora_inicio`, `hora_fin`,
  `aula` y `estado`. `GET`, `PUT` y `DELETE` por ID para consultar, editar y borrar.
- `GET /api/v1/actividades`: filtros `desde`, `hasta`, `semana_id` y paginación
  `limit`/`offset`, con respuesta `items`, `total`, `limit` y `offset`.
- `POST /api/v1/documentos/vista-previa`: multipart, campo `file`, máximo 5 MiB.
  Procesa la primera hoja o primera tabla; devuelve `format`, `activities` y
  `errors` por fila/campo, sin guardar cambios.
- `POST /api/v1/actividades/importar`: después de revisar los errores, añade
  `semana_id` a cada actividad y envía `{ "actividades": [...] }`. La operación
  completa es atómica. Reintentar una importación exitosa puede crear duplicados.

Encabezado de la primera fila, en este orden:

| titulo | descripcion | tipo | fecha | hora_inicio | hora_fin | aula |
| --- | --- | --- | --- | --- | --- | --- |
| Fracciones | Repaso | clase | 2026-03-03 | 09:00 | 10:00 | A1 |

Tipos: `clase`, `tarea`, `leccion`, `prueba`, `examen`, `tutoria`. Título, tipo
y fecha obligatorios; si hay hora de fin debe ser posterior a la de inicio.
Máximo 500 filas de actividades; evitar fórmulas y celdas combinadas. No usar
`.xls`, `.doc`, ni documentos Word sin tabla.

## Pruebas

```bash
.venv/bin/python -m pip install -r backend/requirements-dev.txt
.venv/bin/python -m pytest backend/tests -q
.venv/bin/ruff check backend
```

Para conectar n8n, ver `n8n/README.md`.
