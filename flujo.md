# Demo de Pladin: recorrido y automatizaciones

## Qué mostrar al jurado

Pladin organiza la planificación de una institución por parcial, asignatura,
curso, profesor, tema y fecha. La demostración incluye una base de ejemplo con
varias materias y cursos, horarios y aulas, temas cargados por parcial, y
actividades en estados dictada, planificada y reprogramada. Los temas incluyen
contenidos de Física, Matemáticas, Ciencias Naturales y Lengua y Literatura.

El servicio `demo-seed` añade estos datos sin borrar ni reemplazar registros
previos. La carga es repetible: no duplica las cuentas, los temas ni las
actividades ya sembradas. Los cambios quedan en el volumen `pladin_data`.

## Cuentas para recorrer la demo

Todas las cuentas demostrativas usan `PladinDemo#2026`.

| Pantalla / rol | Correo |
|---|---|
| Administración general (cuenta de demo) | `admin.demo@pladin.test` |
| Supervisor de Física | `supervisor@pladin.test` |
| Supervisor de Matemáticas | `supervisor.matematicas@pladin.test` |
| Profesor de Física (2.º BGU A y 9.º EGB A) | `profesor@pladin.test` |
| Profesora de Matemáticas y Ciencias Naturales | `ana@pladin.test` |
| Profesor de Lengua y Física | `carlos@pladin.test` |

## Recorrido sugerido (5–7 minutos)

1. Inicia como supervisor y abre **Control académico**. Elige el parcial y una
   asignatura para enseñar el avance por temas, por ejemplo cuántos temas tienen
   actividades dictadas frente al total cargado.
2. Abre el reporte y filtra por asignatura, curso, profesor o tema. Muestra que
   el conteo se basa en los temas y actividades guardados en el parcial.
3. Inicia como profesor. Revisa la agenda semanal, el horario y el aula que
   corresponden a las materias y cursos asignados.
4. En el asistente de planificación, elige un tema ya cargado por el supervisor
   y genera una propuesta. La propuesta debe revisarse antes de guardarse.
5. Muestra una actividad dictada, una futura y otra reprogramada con su
   justificación para explicar seguimiento y cambios de calendario.
6. En el asistente conversacional, pregunta por la planificación: el flujo de
   n8n consulta Ollama local con el modelo `qwen2.5:3b`.

## Qué abrir en esta laptop

Para presentar la instancia de desarrollo que usa la base local recién
preparada, abre `http://127.0.0.1:5173/login`. Si no está levantada, ejecuta
`.venv/bin/python scripts/run_pladin_local.py --seed` desde la raíz; esa opción
usa `data/pladin.sqlite3` y carga el mismo catálogo y actividades de demo.
También está disponible el stack dockerizado en `http://localhost:8080`; no
confundas los puertos porque cada instancia tiene su propio almacenamiento.

Inicia sesión con el supervisor `supervisor@pladin.test` o el profesor
`profesor@pladin.test`; ambos usan `PladinDemo#2026`. Para recorrer todo el
catálogo, entra como administración con `admin.demo@pladin.test` y la misma
clave. La guía de cuentas anterior contiene los demás perfiles.

## Flujos n8n incluidos

| Flujo | Qué permite mostrar |
|---|---|
| `replanificar.json` | Prepara una propuesta de reprogramación por atraso. El sistema espera confirmación antes de aplicar cambios. |
| `chatbot.json` | Responde preguntas sobre la planificación usando Ollama y los datos disponibles de Pladin. |
| `reporte.json` | Solicita un reporte operativo de actividades y estados a la API. |
| `vista-previa-documentos.json` | Envía un archivo Word o Excel para revisar su contenido antes de importarlo. |
| `generar-semana.json` | Propone actividades semanales a partir del parcial, tema, rango y horario. No guarda actividades automáticamente. |
| `alertas.json` | Programa un resumen diario de alertas a las 07:00, hora de Ecuador. |
| `feriados.json` | Registra un feriado en la API mediante webhook. |
| `notificaciones-whatsapp.json` | Flujo de demostración en reserva; no se publica porque no se configura un proveedor de WhatsApp. |

En el primer arranque, `n8n-init` crea las credenciales internas, ajusta las
direcciones de API/Ollama para la red Docker, importa los flujos y publica los
que están listos. El flujo de WhatsApp queda sin activar. `ollama-init` descarga
el modelo automáticamente; el primer arranque tarda más por esa descarga.

## Arrancar y replicar

Desde la raíz del repositorio:

```bash
cp .env.docker.example .env
```

Edita `.env`: crea tres secretos propios para `PLADIN_API_KEY`,
`PLADIN_N8N_REPLAN_KEY` y `N8N_ENCRYPTION_KEY`. Conserva la misma clave de
encriptación de n8n entre reinicios, ya que protege sus credenciales guardadas.
Luego levanta todos los servicios:

```bash
docker compose pull
docker compose up -d
```

Abre `http://localhost:8080`. n8n queda en `http://localhost:5678` accesible
solo desde el mismo equipo; Ollama no publica un puerto al exterior. Para ver
el progreso del primer arranque:

```bash
docker compose logs -f pladin demo-seed n8n-init ollama-init n8n
```

La imagen única de la aplicación (`erickoz/plandi:tagname`) reúne frontend y
backend. Compose descarga además n8n y Ollama como imágenes auxiliares. Las
contraseñas de esta demo son públicas; utiliza únicamente datos ficticios.
