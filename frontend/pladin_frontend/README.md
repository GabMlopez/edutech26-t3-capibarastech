# Frontend de Pladin

## Revisión local integrada (Linux y Docker)

Con las dependencias Python y npm instaladas según la sección siguiente, ejecuta
`.venv/bin/python scripts/run_pladin_local.py --seed` desde la raíz. Arranca
FastAPI, Vite y un n8n local configurado. El argumento `--seed` inserta ejemplos
sintéticos a través de la API, y SQLite conserva los datos en `data/pladin.sqlite3`.
Abre `http://127.0.0.1:5173/profesor/replanificar`, elige el parcial sintético y
la fecha que indica su nombre. Genera la propuesta y confirma para guardar. No
se envían notificaciones reales. Detén los servicios con Ctrl+C.

## Revisión local sin n8n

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
   Selecciona el parcial y el día afectado. La pantalla muestra la propuesta de n8n y guarda los cambios en SQLite solo al confirmar.

Catálogos, roles, evidencias, inclusión, asistente anterior y notificaciones de
la interfaz siguen siendo pantallas de prototipo; no se presentan como
funcionalidades persistidas. No se habilita WhatsApp desde el navegador.

`npm run build` y `npm run lint` verifican el frontend.

## Acceso por roles de demostración

`http://127.0.0.1:5173/login` · cuentas de demostración:
`admin@pladin.test`, `supervisor@pladin.test`, `profesor@pladin.test`. Clave
inicial de los ejemplos: `PladinDemo#2026`. El administrador debe cambiarla
al entrar por primera vez. La sesión dura lo que la pestaña; los cambios a
cuentas, asignaciones de ejemplo y fotos quedan en este navegador. No es un
control de acceso del backend; no debe usarse con datos reales.

En **Administración → Gestión de usuarios**, el administrador registra al
profesor o supervisor, con teléfono en formato internacional y consentimiento
opcional. En **Contactos para avisos por WhatsApp** puede vincular la cuenta
activa a un parcial y preparar `PLADIN_WHATSAPP_CONTACTS`; copiar ese JSON solo
al entorno privado del backend. No activa el flujo ni envía mensajes.

La importación permite elegir el parcial por nombre tras revisar el documento.
El proxy local puede enviar la vista previa al webhook existente con
`PLADIN_N8N_IMPORT_URL` y `PLADIN_N8N_IMPORT_KEY`; sin esos valores usa la vista
previa de FastAPI. El archivo conserva el formato tabular existente; no detecta
automáticamente un nombre de parcial dentro de Word o Excel.

Dictado: solo se habilita con procesamiento local del navegador. Las fotos se
guardan bajo el perfil de demostración y no se mandan a una IA. Las páginas
previas de asistente, inclusión y notificaciones conservan los límites de su
prototipo. EduToolsEC se consultó como referencia, no se copió código.
