# Pladin

**Pladin** (planea, diseña, instruye) es una plataforma web y móvil de planificación académica para colegios y escuelas. Permite a supervisores de área y profesores organizar el avance de una asignatura por parciales y semanas, registrar las actividades de cada clase (temas, deberes, lecciones, pruebas y exámenes), visualizarlas en un calendario con recordatorios y reorganizar el cronograma cuando ocurre un atraso o un feriado.

## Prototipo backend

Disponible el [backend FastAPI](backend/README.md) para parciales, calendario e
importación de actividades. El [flujo n8n](n8n/README.md) conecta la carga de
archivos con la vista previa; no guarda actividades. El resto de capacidades
descritas abajo son el alcance del producto, no funciones terminadas.

## Problema que resuelve

Los docentes dedican una parte importante de su tiempo a decidir y controlar *qué* deben dictar en cada clase, en lugar de concentrarse en *cómo* enseñar. La planificación suele estar dispersa en documentos Word o Excel, sin trazabilidad del avance, sin alertas por atrasos y sin una forma sencilla de reajustar el cronograma cuando se pierde una clase o se acerca un feriado. El resultado es un sílabo desactualizado, temas sin cubrir y poca visibilidad para la institución.

## Propuesta

Pladin centraliza la planificación académica en un solo lugar y automatiza las tareas repetitivas:

- Planificación por **parciales** (3, 4, 5 o los que defina la institución) con organización **semanal** de actividades.
- Cada actividad tiene **título, descripción, tipo, fecha, hora y aula**, y se refleja en un **calendario con recordatorios** accesible desde el celular.
- Carga de actividades **una a una** o de forma masiva desde un **documento Word/Excel** con un formato definido.
- **Generación de planes con IA** a partir de un tema o del material que cargue el profesor.
- **Reorganización automática del calendario** (o manual, a elección del docente) cuando se atrasa un tema, se pierde un día de clase o se aproxima un feriado.
- **Reportes de cumplimiento** del sílabo por asignatura, profesor, paralelo y grado, con porcentajes de avance y atrasos.
- Gestión institucional de usuarios, materias, cursos y asignaciones docentes.

## Usuarios

| Rol | Responsabilidad principal |
|---|---|
| **Administrador general** | Gestiona la institución: usuarios, supervisores, materias, cursos/paralelos y la plantilla institucional de reportes. Acceso maestro, excepto a la planificación personal del profesor. |
| **Supervisor / jefe de área** | Define el calendario y los temas del parcial de su asignatura, asigna profesores a clases y supervisa el cumplimiento del sílabo con reportes. |
| **Profesor** | Ejecuta la planificación de sus materias: registra actividades, evidencias, justifica atrasos, aplica ajustes de inclusión y reorganiza su cronograma. |

## Alcance

Pladin cubre la **planificación académica**: sílabo por parcial, plan semanal, actividades, calendario, recordatorios, evidencias de clase, replanificación asistida por IA y reportes institucionales.

## Fuera del alcance

- Planificación **personal** del profesor (agenda privada, tareas personales).
- Gestión de estudiantes, matrícula, calificaciones o asistencia.
- Uso en instituciones privadas: el producto está orientado a escuelas y colegios públicos.
- Revisión automática de evidencias con IA: funcionalidad **por definir**.

## Valor

Pladin devuelve al docente el tiempo que hoy invierte en administrar su planificación para que lo dedique a enseñar, y entrega a la institución una visión clara y trazable del cumplimiento académico.
