# Pladin

## Stack completo con Docker Compose

Este modo levanta en conjunto la aplicación (interfaz + API), n8n y Ollama,
carga datos de demo sin borrar los existentes, importa y activa los flujos
configurados y descarga el modelo de Ollama. Requiere Docker Desktop o Docker
Engine con Compose v2 y conexión a Internet.

Descarga los archivos del stack (incluye el Compose y los flujos n8n):

```bash
git clone https://github.com/GabMlopez/edutech26-t3-capibarastech.git
cd edutech26-t3-capibarastech
```

Configura secretos propios; conserva `N8N_ENCRYPTION_KEY` entre reinicios:

```bash
cp .env.docker.example .env
# Edita .env: cambia los tres valores CAMBIA_POR_* por secretos propios.
docker compose pull
docker compose up -d
```

Abre `http://localhost:8080`. En el primer inicio, la descarga del modelo toma
unos minutos. El servicio de n8n queda accesible solo desde el mismo equipo en
`http://localhost:5678`. Guía de cuentas, recorrido para el jurado y detalle de
automatizaciones: [flujo.md](flujo.md).

## Solo aplicación (interfaz + API)

La imagen pública es [`erickoz/plandi:tagname`](https://hub.docker.com/r/erickoz/plandi).
Esta opción ejecuta la interfaz y la API; no inicia n8n ni Ollama, así que las
automatizaciones y el chatbot requieren el Compose anterior.

```bash
docker pull erickoz/plandi:tagname
docker volume create pladin_data
docker run -d --name pladin -p 8080:80 \
  -e PLADIN_API_KEY=pon_aqui_una_clave_larga \
  -v pladin_data:/app/data --restart unless-stopped \
  erickoz/plandi:tagname
```

La base, el estado de n8n y el modelo persisten en volúmenes. El modo de una
sola imagen descrito abajo ejecuta solo la aplicación; para chatbot y
automatizaciones usa el Compose de arriba.

**Pladin** (planea, diseña, instruye) es una plataforma web y móvil de planificación académica para colegios y escuelas. Permite a supervisores de área y profesores organizar el avance de una asignatura por parciales y semanas, registrar actividades de cada clase, visualizarlas en un calendario con recordatorios y reorganizar el cronograma cuando ocurre un atraso o un feriado.

## Estado actual

| Componente | Estado | Dónde |
|---|---|---|
| **Backend** | Funcional: parciales, semanas, actividades, calendario, importación OOXML, alertas, replanificación y reporte operativo. | `backend/` |
| **Frontend** | Funcional para planificación, actividades, agenda, importación, replanificación y administración de demostración. | `frontend/pladin_frontend/` |
| **n8n** | Ocho flujos versionados; Compose configura y publica los compatibles automáticamente. WhatsApp queda en reserva. | `n8n/` |
| **IA conversacional** | Chatbot con Ollama y n8n en el stack Compose. | `n8n/chatbot.json` |
| **Generación de planes con IA** | n8n y Ollama generan una propuesta que el profesor revisa antes de guardarla. | `n8n/generar-semana.json` |
| **Autenticación** | Demostración en el navegador (`localStorage`/`sessionStorage`); no es control de acceso del backend. | `frontend/.../auth/demo.ts` |

> **Alcance del prototipo.** Usa únicamente datos ficticios de demostración. Consulta [flujo.md](flujo.md) para cuentas, recorrido del jurado y detalle de automatizaciones.

# Arquitectura

La arquitectura actual del prototipo está organizada en cuatro componentes principales:

```text
┌──────────────────────────────┐
│        Usuario               │
│ Profesor / Supervisor /      │
│ Administrador                │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│      Frontend React/Vite     │
│                              │
│ Planificación · Agenda       │
│ Actividades · Importación    │
│ Replanificación · Reportes   │
└──────────────┬───────────────┘
               │ HTTP
               ▼
┌──────────────────────────────┐
│       Backend FastAPI        │
│                              │
│ Parciales · Semanas          │
│ Actividades · Calendario     │
│ Importación · Alertas        │
│ Replanificación · Reportes   │
└──────────┬─────────┬─────────┘
           │         │
           ▼         ▼
      ┌────────┐  ┌─────────────┐
      │ SQLite │  │   n8n       │
      │        │  │ Automatiza- │
      │ Datos  │  │ ciones      │
      └────────┘  └──────┬──────┘
                          │
                          ▼
                   ┌─────────────┐
                   │   Ollama    │
                   │ IA local    │
                   │ (opcional)  │
                   └─────────────┘
```

### Componentes

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| **Frontend** | React + Vite + TypeScript | Interfaz de planificación, actividades, agenda, importación, replanificación y administración de demostración. |
| **Backend** | FastAPI + Python | API para parciales, semanas, actividades, calendario, importación, alertas, replanificación y reportes. |
| **Base de datos** | SQLite | Persistencia local de los datos del prototipo. |
| **Automatización** | n8n | Orquestación de chatbot, alertas, feriados, replanificación, reportes y otras integraciones. |
| **IA conversacional** | Ollama + Qwen | Chatbot local integrado mediante n8n. |
| **Almacenamiento de archivos** | Local en prototipo | Procesamiento de documentos utilizados para importación y vista previa. |

### Flujo principal

El usuario interactúa con el frontend, que consume la API de FastAPI. El backend persiste la información de planificación en SQLite.

Los procesos que requieren automatización se integran mediante n8n. Para el chatbot, n8n se comunica con Ollama ejecutado localmente.

La importación de documentos permite enviar archivos al backend para generar una vista previa antes de incorporarlos a la planificación.

### Arquitectura y seguridad del prototipo

El sistema actual es un **prototipo local**. La autenticación y los roles del frontend son demostrativos y la API utiliza una clave de servicio compartida.

Por este motivo, la arquitectura actual no debe considerarse una arquitectura de producción. Antes de desplegar el sistema públicamente se debe implementar:

- Autenticación real.
- Autorización basada en roles en el backend.
- Gestión segura de secretos.
- Proxy autenticado entre servicios.
- Almacenamiento de evidencias apropiado para producción.
- Respaldos y observabilidad.
- Protección de datos conforme a la normativa aplicable.

### Decisiones pendientes

Las principales decisiones que quedan abiertas para una versión de producción son:

| Tema | Estado actual |
|---|---|
| Frontend móvil | Pendiente de definir PWA o aplicación móvil. |
| Almacenamiento de evidencias | Local en prototipo; se evaluará almacenamiento de objetos compatible con S3. |
| Proveedor de IA | Ollama local para demostración; proveedor de producción pendiente. |
| Notificaciones | Pendiente de definir push, correo e integración con n8n. |
| Despliegue | Pendiente definir hosting, dominios, respaldos y observabilidad. |

---


## Arranque rápido dockerizado (n8n)

El despliegue local levanta **n8n en un contenedor Docker efímero**, **FastAPI** y **Vite** en el host. El script importa los flujos de `n8n/`, genera credenciales temporales, crea la base SQLite y, con `--seed`, carga un parcial sintético para probar la replanificación.

### Requisitos

- Python 3.11 o superior (Python 3.13.5 verificado).
- Node.js 22 y npm 10 (el frontend instala dependencias solo si falta `node_modules`).
- Docker Desktop en Windows o Docker Engine en Linux, **en ejecución**.
- Puertos libres: `5173` (frontend), `8000` (API), `5678` (n8n) y, opcionalmente, `11434` (Ollama).

### Windows (PowerShell, desde la raíz)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

### Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python scripts/run_pladin_local.py --seed
```

La primera ejecución descarga la imagen de n8n y puede tardar varios minutos. El
script admite Windows y Linux; macOS aún no está soportado. Cuando termine, abre:

- Aplicación: `http://127.0.0.1:5173/profesor/planificaciones`
- API / Swagger: `http://127.0.0.1:8000/docs`
- n8n: `http://127.0.0.1:5678`

Para detener todo usa `Ctrl+C` en la terminal del script. El contenedor y el volumen temporal de n8n se eliminan automáticamente; SQLite conserva los datos en `data/pladin.sqlite3`.

### Qué corre en cada lugar

| Servicio | Dónde corre | Puerto |
|---|---|---|
| FastAPI + SQLite | Host (recarga en caliente) | `8000` |
| Vite + React | Host (recarga en caliente) | `5173` |
| n8n | Contenedor Docker efímero | `5678` |
| Ollama (opcional) | Host o contenedor aparte | `11434` |

En Windows el contenedor de n8n llega a FastAPI mediante
`host.docker.internal`; el script reescribe las URLs de los flujos
automáticamente. En Linux se usa la red del host.

### Chatbot con Ollama (opcional)

El resto de flujos funciona sin Ollama; solo el chatbot lo necesita.

```bash
docker run -d --name pladin-ollama -p 127.0.0.1:11434:11434 -e OLLAMA_NO_CLOUD=1 -v pladin-ollama:/root/.ollama ollama/ollama:latest
docker exec pladin-ollama ollama pull qwen2.5:3b
```

Si el contenedor ya existe pero está detenido: `docker start pladin-ollama`. La primera descarga del modelo pesa varios GB. Con Ollama activo, abre el asistente del profesor y elige una agenda con actividades para ver el resumen generado.

### Arranque manual sin n8n

Si solo necesitas planificación, importación y replanificación **sin** los flujos de n8n, ejecuta por separado:

```powershell
# Terminal 1 - API
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000

# Terminal 2 - Frontend
cd frontend\pladin_frontend
npm ci
$env:PLADIN_API_KEY = "<valor de PLADIN_API_KEY del .env>"
npm run dev
```

Copia `.env.example` a `.env` y define al menos `PLADIN_API_KEY` (ver `backend/README.md`). Sin n8n, la importación usa la vista previa directa de FastAPI y la pantalla de replanificación no puede generar propuestas.

## Cuentas de demostración

Abre `http://127.0.0.1:5173/login`. Las cuentas se crean en el navegador la primera vez que inicias sesión:

| Rol | Correo | Clave |
|---|---|---|
| Profesor | `profesor@pladin.test` | `PladinDemo#2026` |
| Supervisor | `supervisor@pladin.test` | `PladinDemo#2026` |
| Administrador | `admin@pladin.test` | `PladinDemo#2026` |

El administrador debe cambiar la clave en el primer ingreso. La sesión dura lo que la pestaña; los cambios de cuentas, catálogos y fotos quedan en ese navegador. Esto es una demostración de interfaz, no un sistema de autenticación.

## Verificación

```powershell
# Preparar dependencias de verificación (una vez)
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt

# Backend
.\.venv\Scripts\python.exe -m pytest backend/tests -q
.\.venv\Scripts\ruff.exe check backend

# Frontend
cd frontend\pladin_frontend
npm ci
npm run build
npm run lint

# Flujos n8n (desde la raíz del repositorio)
node --test n8n/tests/*.mjs
```

En Linux sustituye `.venv\Scripts\python.exe` por `.venv/bin/python` y
`.venv\Scripts\ruff.exe` por `.venv/bin/ruff`.

## Estructura del repositorio

```text
backend/                 FastAPI, SQLite, importación y automatizaciones
frontend/pladin_frontend React + Vite + TypeScript
n8n/                     Flujos versionados y pruebas de orquestación
scripts/                 Arranque local con n8n dockerizado
data/                    Modelo de datos y SQLite local (ignorado por Git)
docs/                    Arquitectura, pantallas, idea y plan
specs/                   Especificaciones de la orquestación n8n
```

## Documentación

- [Backend](backend/README.md) — API, variables de entorno, importación y pruebas.
- [Frontend](frontend/pladin_frontend/README.md) — rutas, cuentas demo y proxy local.
- [n8n](n8n/README.md) — importación de flujos, credenciales y límites.
- [Automatizaciones](n8n/automatizaciones.md) — chatbot, replanificación, alertas y WhatsApp.
- [Arquitectura](docs/arquitectura.md) — stack actual y decisiones pendientes.
- [Pantallas](docs/pantallas.md) — estado real de la interfaz.
- [Plan de desarrollo](docs/plan-desarrollo.md) — fases y avance.
- [Datos](data/README.md) — esquema implementado y modelo objetivo.
- [Trabajo previo](PRIOR_WORK.md) y [uso de IA](AI_USAGE.md).

> **Importante:** este proyecto corresponde a un prototipo de demostración. La API utiliza una clave de servicio compartida, el frontend simula los roles y los datos de demostración se almacenan en el navegador. No utilizar datos reales ni exponer el servicio a Internet sin implementar autenticación, autorización y un proxy autenticado.

---

# Cómo ejecutar la demo

- Planificación por **parciales** (3, 4, 5 o los que defina la institución) con organización **semanal** de actividades.
- Cada actividad tiene **título, descripción, tipo, fecha, hora y aula**, y se refleja en un **calendario** accesible desde el celular.
- Carga de actividades **una a una** o de forma masiva desde un **documento Word/Excel** con un formato definido.
- **Generación de planes con IA** (simulada en el prototipo) y **chatbot** con Ollama local.
- **Reorganización del calendario** asistida por n8n, con confirmación humana antes de aplicar cambios.
- **Reportes operativos** de actividades por estado y porcentaje de avance.
- Gestión institucional de usuarios, materias, cursos y asignaciones en modo demostración.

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
| **Administrador general** | Gestiona la institución: usuarios, supervisores, materias, cursos/paralelos y la plantilla institucional de reportes. |
| **Supervisor / jefe de área** | Define el calendario y los temas del parcial de su asignatura, asigna profesores y supervisa el cumplimiento. |
| **Profesor** | Ejecuta la planificación de sus materias: registra actividades, evidencias, justifica atrasos y reorganiza su cronograma. |

# Documentación

Planificación académica por parcial y semana, actividades, calendario, recordatorios, evidencias, replanificación asistida y reportes institucionales, para escuelas y colegios públicos.

---

- Planificación **personal** del profesor (agenda privada, tareas personales).
- Gestión de estudiantes, matrícula, calificaciones o asistencia.
- Uso en instituciones privadas.
- Revisión automática de evidencias con IA: funcionalidad **por definir**.

Pladin devuelve al docente el tiempo que actualmente invierte en administrar su planificación para que pueda dedicarlo a enseñar.

Al mismo tiempo, proporciona a la institución una visión más clara y trazable del cumplimiento académico.

## Evidencia

El prototipo Pladin cuenta con funcionalidades implementadas y verificables mediante la interfaz web, los servicios del backend y los flujos de automatización de n8n.

### Evidencia funcional

| Funcionalidad | Evidencia | Ubicación |
|---|---|---|
| **Planificación académica** | Gestión de parciales, semanas y actividades de planificación. | `frontend/pladin_frontend/` · `backend/` |
| **Gestión de actividades** | Registro, consulta y organización de actividades académicas. | `frontend/pladin_frontend/` · `backend/` |
| **Calendario y agenda** | Visualización de las actividades programadas. | `frontend/pladin_frontend/` |
| **Importación de documentos** | Procesamiento de archivos Word/Excel y generación de una vista previa antes de importar. | `backend/` · `n8n/` |
| **Replanificación** | Automatización de propuestas para reorganizar actividades ante atrasos. | `n8n/` · `frontend/pladin_frontend/` |
| **Alertas y feriados** | Flujos automatizados para gestionar alertas y eventos relacionados con feriados. | `n8n/` |
| **Chatbot conversacional** | Integración de n8n con Ollama para responder consultas mediante IA local. | `n8n/chatbot.json` |
| **Reportes operativos** | Consulta del estado de las actividades y porcentaje de avance. | `backend/` · `frontend/pladin_frontend/` |
| **Administración** | Interfaces demostrativas para gestionar usuarios, materias, cursos y asignaciones. | `frontend/pladin_frontend/` |

### Pruebas automatizadas

El repositorio incluye pruebas para verificar el funcionamiento de los componentes principales:

**Backend — pruebas unitarias e integración**

```powershell
.venv\Scripts\python.exe -m pytest backend/tests -q
```

**Backend — análisis de calidad**

```powershell
.venv\Scripts\ruff.exe check backend
```

**Frontend — compilación y validación**

```powershell
cd frontend/pladin_frontend
npm run build
npm run lint
```

**Automatizaciones — pruebas de flujos n8n**

```powershell
node --test n8n/tests/*.mjs
```

### Evidencia documental

El repositorio incluye documentación técnica complementaria para consultar la implementación:

- `backend/README.md`: endpoints, configuración, importación y pruebas.
- `frontend/pladin_frontend/README.md`: rutas, funcionamiento y configuración del frontend.
- `n8n/README.md`: configuración y ejecución de los flujos.
- `n8n/automatizaciones.md`: descripción de las automatizaciones implementadas.
- `docs/pantallas.md`: descripción y estado de las interfaces.
- `docs/diagramas/flujo-datos.md`: representación del flujo de datos.
- `docs/diagramas/secuencia.md`: secuencias de interacción del sistema.
- `data/README.md`: estructura y modelo de datos.

> **Consideración:** las evidencias corresponden al prototipo funcional. Algunas capacidades, como la generación de planes con IA y la autenticación, mantienen un comportamiento demostrativo y no representan funcionalidades listas para producción.
