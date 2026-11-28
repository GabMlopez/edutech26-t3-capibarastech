# Pladin

**Pladin** (planea, diseña, instruye) es una plataforma web y móvil de planificación académica para colegios y escuelas. Permite a supervisores de área y profesores organizar el avance de una asignatura por parciales y semanas, registrar actividades de cada clase, visualizarlas en un calendario con recordatorios y reorganizar el cronograma cuando ocurre un atraso o un feriado.

## Estado actual

| Componente | Estado | Ubicación |
|---|---|---|
| **Backend** | Funcional: parciales, semanas, actividades, calendario, importación OOXML, alertas, replanificación y reporte operativo. | `backend/` |
| **Frontend** | Funcional para planificación, actividades, agenda, importación, replanificación y administración de demostración. | `frontend/pladin_frontend/` |
| **n8n** | Siete flujos versionados: chatbot, vista previa, replanificación, alertas, feriados, reporte y WhatsApp. | `n8n/` |
| **IA conversacional** | Chatbot con Ollama local mediante n8n. | `n8n/chatbot.json` |
| **Generación de planes con IA** | Simulada en el prototipo; no utiliza un modelo real. | `frontend/.../ai-assistant.service.ts` |
| **Autenticación** | Demostración en navegador mediante `localStorage`/`sessionStorage`; no representa control de acceso real del backend. | `frontend/.../auth/demo.ts` |

> **Importante:** este proyecto corresponde a un prototipo de demostración. La API utiliza una clave de servicio compartida, el frontend simula los roles y los datos de demostración se almacenan en el navegador. No utilizar datos reales ni exponer el servicio a Internet sin implementar autenticación, autorización y un proxy autenticado.

---

# Cómo ejecutar la demo

## Requisitos

Antes de ejecutar Pladin se necesita:

- **Python 3.11 o superior**.
- **Node.js 22** y npm 10.
- **Docker Desktop** en Windows o Docker Engine en Linux, en ejecución.
- Puertos disponibles:
  - `5173` — Frontend
  - `8000` — API
  - `5678` — n8n
  - `11434` — Ollama, opcional

## Windows

Desde la raíz del repositorio, abrir PowerShell y ejecutar:

```powershell
python -m venv .venv

.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

## Linux

Desde la raíz del repositorio:

```bash
python3 -m venv .venv

.venv/bin/python -m pip install -r backend/requirements.txt

.venv/bin/python scripts/run_pladin_local.py --seed
```

El script inicia:

| Servicio | Ejecución | Puerto |
|---|---|---:|
| FastAPI + SQLite | Host | `8000` |
| React + Vite | Host | `5173` |
| n8n | Contenedor Docker temporal | `5678` |
| Ollama | Opcional | `11434` |

La primera ejecución puede tardar algunos minutos porque Docker debe descargar la imagen de n8n.

Cuando el script termine, acceder a:

- **Aplicación:** `http://127.0.0.1:5173/profesor/planificaciones`
- **API / Swagger:** `http://127.0.0.1:8000/docs`
- **n8n:** `http://127.0.0.1:5678`

Para detener los servicios, utilizar `Ctrl+C` en la terminal donde se ejecuta el script.

El contenedor y el volumen temporal de n8n se eliminan automáticamente. La base SQLite de demostración se conserva en:

```text
data/pladin.sqlite3
```

### Funcionamiento en Windows y Linux

En Windows, el contenedor de n8n se comunica con FastAPI mediante `host.docker.internal`. El script configura automáticamente las URLs de los flujos.

En Linux se utiliza la red del host.

---

# Cuentas de demostración

La pantalla de inicio de sesión está disponible en:

`http://127.0.0.1:5173/login`

Las cuentas se crean automáticamente en el navegador durante el primer inicio de sesión.

| Rol | Correo | Clave |
|---|---|---|
| Profesor | `profesor@pladin.test` | `PladinDemo#2026` |
| Supervisor | `supervisor@pladin.test` | `PladinDemo#2026` |
| Administrador | `admin@pladin.test` | `PladinDemo#2026` |

> Las cuentas son exclusivamente para demostración. La autenticación actual se ejecuta en el navegador y no constituye un sistema de autenticación seguro para producción.

---

# Recorrido recomendado de la demo

Para comprobar las principales funcionalidades del prototipo:

### 1. Profesor

Ingresar con:

```text
profesor@pladin.test
PladinDemo#2026
```

Desde el perfil de profesor se puede revisar:

- Planificaciones por parcial.
- Organización semanal.
- Actividades.
- Agenda y calendario.
- Importación de actividades.
- Replanificación.
- Asistente de IA.

### 2. Supervisor

Ingresar con:

```text
supervisor@pladin.test
PladinDemo#2026
```

Permite revisar la supervisión de la planificación y el seguimiento de las actividades.

### 3. Administrador

Ingresar con:

```text
admin@pladin.test
PladinDemo#2026
```

Permite revisar las funcionalidades administrativas disponibles en el prototipo.

---

# Chatbot con Ollama

El chatbot conversacional utiliza Ollama local mediante n8n.

Los demás flujos pueden ejecutarse sin Ollama.

Para habilitar el chatbot:

```bash
docker run -d \
  --name pladin-ollama \
  -p 127.0.0.1:11434:11434 \
  -e OLLAMA_NO_CLOUD=1 \
  -v pladin-ollama:/root/.ollama \
  ollama/ollama:latest
```

Después descargar el modelo:

```bash
docker exec pladin-ollama ollama pull qwen2.5:3b
```

Si el contenedor ya existe pero está detenido:

```bash
docker start pladin-ollama
```

> La descarga inicial del modelo puede ocupar varios GB.

Con Ollama activo, abrir el asistente del profesor y seleccionar una agenda con actividades para probar el resumen generado por IA.

---

# Arranque manual sin n8n

Si solo se necesita probar planificación, importación y replanificación básica sin los flujos de n8n, ejecutar los servicios por separado.

### API

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000
```

### Frontend

```powershell
cd frontend\pladin_frontend

npm ci

$env:PLADIN_API_KEY = "<valor de PLADIN_API_KEY del .env>"

npm run dev
```

Para este modo se debe crear `.env` a partir de `.env.example` y definir al menos:

```text
PLADIN_API_KEY
```

Sin n8n, la importación utiliza la vista previa directa de FastAPI y la pantalla de replanificación no puede generar propuestas mediante los flujos de automatización.

---

# Problema que resuelve

Los docentes dedican una parte importante de su tiempo a decidir y controlar **qué** deben dictar en cada clase, en lugar de concentrarse en **cómo enseñar**.

La planificación suele estar dispersa en documentos Word o Excel, sin trazabilidad del avance, sin alertas por atrasos y sin una forma sencilla de reajustar el cronograma cuando se pierde una clase o se aproxima un feriado.

Esto puede provocar:

- Sílabo desactualizado.
- Temas sin cubrir.
- Atrasos difíciles de controlar.
- Poca visibilidad institucional.
- Tiempo administrativo adicional para los docentes.

---

# Propuesta

Pladin centraliza la planificación académica y automatiza tareas repetitivas:

- Planificación por **parciales**, con organización **semanal**.
- Registro de actividades con **título, descripción, tipo, fecha, hora y aula**.
- Visualización mediante **calendario**.
- Carga de actividades de forma individual o masiva desde documentos **Word/Excel**.
- **Generación de planes con IA**, actualmente simulada en el prototipo.
- **Chatbot conversacional** mediante Ollama y n8n.
- **Reorganización del calendario** asistida por automatizaciones.
- Confirmación humana antes de aplicar cambios de replanificación.
- **Alertas** relacionadas con actividades y planificación.
- **Reportes operativos** de actividades y porcentaje de avance.
- Gestión institucional de usuarios, materias, cursos y asignaciones en modo demostración.

---

# Usuarios

| Rol | Responsabilidad principal |
|---|---|
| **Administrador general** | Gestiona usuarios, supervisores, materias, cursos/paralelos y configuraciones institucionales. |
| **Supervisor / jefe de área** | Define el calendario y los temas del parcial, asigna profesores y supervisa el cumplimiento. |
| **Profesor** | Ejecuta la planificación de sus materias, registra actividades, evidencias, justifica atrasos y reorganiza su cronograma. |

---

# Alcance

Pladin cubre la **planificación académica**:

- Sílabo por parcial.
- Planificación semanal.
- Actividades.
- Calendario.
- Recordatorios.
- Evidencias.
- Replanificación asistida.
- Automatizaciones.
- Reportes institucionales.

El producto está orientado a escuelas y colegios públicos.

---

# Fuera del alcance

- Planificación **personal** del profesor, como agenda privada o tareas personales.
- Gestión de estudiantes.
- Matrícula.
- Calificaciones.
- Asistencia.
- Uso en instituciones privadas.
- Revisión automática de evidencias mediante IA; funcionalidad actualmente **por definir**.

---

# Verificación

### Dependencias de backend

Instalar las dependencias de desarrollo una sola vez:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
```

### Backend

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -q

.\.venv\Scripts\ruff.exe check backend
```

### Frontend

```powershell
cd frontend\pladin_frontend

npm ci

npm run build

npm run lint
```

### Flujos n8n

Desde la raíz del repositorio:

```powershell
node --test n8n/tests/*.mjs
```

En Linux se debe utilizar `.venv/bin/python` y `.venv/bin/ruff` en lugar de los ejecutables de Windows.

---

# Estructura del repositorio

```text
backend/                 FastAPI, SQLite, importación y automatizaciones
frontend/pladin_frontend React + Vite + TypeScript
n8n/                     Flujos versionados y pruebas de orquestación
scripts/                 Arranque local con n8n dockerizado
data/                    Modelo de datos y SQLite local (ignorado por Git)
docs/                    Arquitectura, pantallas, idea y plan
specs/                   Especificaciones de la orquestación n8n
```

---

# Documentación

- [Backend](backend/README.md) — API, variables de entorno, importación y pruebas.
- [Frontend](frontend/pladin_frontend/README.md) — rutas, cuentas demo y configuración local.
- [n8n](n8n/README.md) — importación de flujos, credenciales y límites.
- [Automatizaciones](n8n/automatizaciones.md) — chatbot, replanificación, alertas y WhatsApp.
- [Arquitectura](docs/arquitectura.md) — stack actual y decisiones pendientes.
- [Pantallas](docs/pantallas.md) — estado real de la interfaz.
- [Plan de desarrollo](docs/plan-desarrollo.md) — fases y avance.
- [Datos](data/README.md) — esquema implementado y modelo objetivo.
- [Trabajo previo](PRIOR_WORK.md) — antecedentes del proyecto.
- [Uso de IA](AI_USAGE.md) — uso de herramientas de inteligencia artificial.

---

# Valor

Pladin devuelve al docente el tiempo que actualmente invierte en administrar su planificación para que pueda dedicarlo a enseñar.

Al mismo tiempo, proporciona a la institución una visión más clara y trazable del cumplimiento académico.
