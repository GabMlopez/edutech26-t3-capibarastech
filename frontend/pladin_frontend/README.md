# Frontend de Pladin

## Revisión local

Desde la raíz, en una terminal (establece una clave local aleatoria):

```sh
export PLADIN_API_KEY='<clave local>'
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

En otra terminal, con la misma clave:

```sh
cd frontend/pladin_frontend
npm ci
PLADIN_API_KEY='<misma clave local>' npm run dev
```

Abre `http://127.0.0.1:5173/profesor/planificaciones`. La API se llama por el
proxy local de Vite y la clave se agrega del lado servidor. Se puede cambiar
el destino con `PLADIN_API_URL`. Estas opciones solo son para revisión local;
no publiques Vite como servidor autenticado. Producción requiere sesión de
usuario, permisos y un proxy autenticado que inyecte la clave de servicio.

1. Crea un parcial con un rango de fechas y registra una actividad.
2. Consulta el calendario, el listado o la agenda. Para importar, usa las
   columnas documentadas en `backend/README.md`, revisa errores, selecciona
   el parcial y confirma.
3. Para replanificar, configura el webhook según `n8n/automatizaciones.md`.
   Selecciona el parcial y el día afectado. La pantalla solo muestra la
   propuesta de n8n; no aplica cambios.

Catálogos, roles, evidencias, inclusión, asistente anterior y notificaciones de
la interfaz siguen siendo pantallas de prototipo; no se presentan como
funcionalidades persistidas. No se habilita WhatsApp desde el navegador.

`npm run build` y `npm run lint` verifican el frontend.
