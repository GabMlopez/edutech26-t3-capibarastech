# Datos de Pladin

## Estado

> **Prototipo.** SQLite guarda la planificación real. Los catálogos
> institucionales, cuentas, evidencias, inclusión y notificaciones de la interfaz
> viven en `localStorage`/`sessionStorage` como demostración. El modelo objetivo
> de producción se mantiene al final de este documento.

## Principios

- **Sin datos de estudiantes.** Pladin no gestiona matrícula, calificaciones ni
  asistencia. No se almacenan nombres, cédulas ni identificadores de estudiantes.
- **Inclusión sin PII.** Los ajustes de inclusión se registran a nivel de
  actividad (qué se cambió y su evidencia), no asociados a una persona.
- **Minimización.** Solo se guarda lo necesario para planificar y reportar.
- **Datos ficticios en desarrollo.**
- **Sin secretos en la base ni en el repositorio.** Las claves viven en `.env`.

## Esquema SQLite implementado

Archivo por defecto: `data/pladin.sqlite3` (ignorado por Git).

```mermaid
erDiagram
    PARCIALES ||--o{ SEMANAS : contiene
    SEMANAS ||--o{ ACTIVIDADES : programa
    FERIADOS {
        text fecha PK
        text nombre
    }
    WHATSAPP_RESERVAS {
        text fecha
        text destinatario
    }
```

### `parciales`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | INTEGER | PK autoincremental. |
| `nombre` | TEXT | Obligatorio, 1–200 caracteres. |
| `fecha_inicio` | TEXT | Fecha ISO `AAAA-MM-DD`. |
| `fecha_fin` | TEXT | Fecha ISO; no anterior al inicio, máximo 367 días. |

### `semanas`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | INTEGER | PK autoincremental. |
| `parcial_id` | INTEGER | FK a `parciales` con `ON DELETE CASCADE`. |
| `numero` | INTEGER | Consecutivo dentro del parcial. |
| `fecha_inicio` | TEXT | Inicio de la semana generada. |
| `fecha_fin` | TEXT | Fin de la semana generada. |

`UNIQUE (parcial_id, numero)`. Las semanas se crean automáticamente al crear el
parcial, en bloques de hasta siete días.

### `actividades`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | INTEGER | PK autoincremental. |
| `semana_id` | INTEGER | FK a `semanas` con `ON DELETE CASCADE`. |
| `titulo` | TEXT | Obligatorio, 1–200 caracteres. |
| `descripcion` | TEXT | Hasta 2000 caracteres. |
| `tipo` | TEXT | `clase`, `tarea`, `leccion`, `prueba`, `examen`, `tutoria`. |
| `fecha` | TEXT | Debe caer dentro de la semana. |
| `hora_inicio` | TEXT | Hora local opcional (`HH:MM`). |
| `hora_fin` | TEXT | Opcional; posterior a `hora_inicio`. |
| `aula` | TEXT | Hasta 100 caracteres. |
| `estado` | TEXT | `planificada`, `dictada`, `reprogramada`, `cancelada`. |

Índice: `idx_actividades_fecha (fecha)`.

### `feriados`

| Campo | Tipo | Regla |
|---|---|---|
| `fecha` | TEXT | PK, fecha ISO. |
| `nombre` | TEXT | 1–120 caracteres. |

Se actualiza el registro de la fecha si ya existe.

### `whatsapp_reservas`

| Campo | Tipo | Regla |
|---|---|---|
| `fecha` | TEXT | Fecha del intento. |
| `destinatario` | TEXT | Teléfono E.164. |

`PRIMARY KEY (fecha, destinatario)`. Reserva un envío por número y día; no se
libera si el envío falla.

## Datos de demostración en el navegador

| Dato | Almacenamiento | Nota |
|---|---|---|
| Cuentas y sesión | `localStorage` / `sessionStorage` | Hash PBKDF2 local; no es autenticación del backend. |
| Materias, cursos, asignaciones | `localStorage` | Catálogos de la pantalla de administración. |
| Evidencias (fotos) | `localStorage` | Solo en ese navegador; no se suben al servidor. |
| Inclusión | `localStorage` | Ajustes locales por actividad. |
| Notificaciones | `localStorage` | Simuladas; no se envían. |

## Modelo objetivo de producción

Las siguientes entidades describen el diseño previsto, **no** el esquema actual.

| Entidad | Descripción | Campos principales |
|---|---|---|
| `Institucion` | Colegio o escuela. | `id`, `nombre`, `ruc`, `direccion`, `logo_url`, `activa` |
| `Usuario` | Persona con acceso. | `id`, `institucion_id`, `nombres`, `apellidos`, `email`, `password_hash`, `rol`, `activo` |
| `Materia` | Asignatura institucional. | `id`, `institucion_id`, `nombre`, `codigo`, `activa` |
| `Curso` | Grado/paralelo. | `id`, `institucion_id`, `grado`, `paralelo`, `anio_lectivo` |
| `Asignacion` | Profesor + materia + curso. | `id`, `profesor_id`, `materia_id`, `curso_id`, `supervisor_id` |
| `Parcial` | Periodo de evaluación. | `id`, `asignacion_id`, `numero`, `nombre`, `fecha_inicio`, `fecha_fin`, `orden` |
| `Semana` | Semana del parcial. | `id`, `parcial_id`, `numero`, `fecha_inicio`, `fecha_fin` |
| `Tema` | Contenido del sílabo. | `id`, `materia_id`, `titulo`, `descripcion`, `orden_sugerido` |
| `Actividad` | Clase, deber, lección, prueba o tutoría. | `id`, `semana_id`, `tema_id`, `titulo`, `descripcion`, `tipo`, `fecha`, `hora_inicio`, `hora_fin`, `aula`, `estado`, `ajuste_inclusion` |
| `Evidencia` | Respaldo de una actividad. | `id`, `actividad_id`, `archivo_url`, `tipo_archivo`, `descripcion_insumo`, `validacion`, `subido_por`, `fecha` |
| `Replanificacion` | Cambio de cronograma y justificación. | `id`, `asignacion_id`, `motivo`, `justificacion`, `origen`, `fecha`, `aprobada_por` |
| `Feriado` | Día no laborable. | `id`, `institucion_id`, `fecha`, `nombre`, `ambito` |
| `FormatoReporte` | Plantilla institucional. | `id`, `institucion_id`, `nombre`, `archivo_url`, `estructura_json`, `activo` |
| `Reporte` | Reporte de cumplimiento. | `id`, `institucion_id`, `tipo`, `filtros`, `generado_por`, `archivo_url`, `fecha` |
| `Recordatorio` | Notificación programada. | `id`, `usuario_id`, `actividad_id`, `tipo`, `fecha_envio`, `enviado` |

### Enumeraciones

- `Usuario.rol`: `administrador` · `supervisor` · `profesor`
- `Actividad.tipo`: `clase` · `tarea` · `leccion` · `prueba` · `examen` · `tutoria`
- `Actividad.estado`: `planificada` · `dictada` · `reprogramada` · `cancelada`
- `Evidencia.validacion`: `pendiente` · `valida` · `observada`
- `Replanificacion.origen`: `automatica` · `manual`
- `Recordatorio.tipo`: `actividad` · `prueba` · `entrega_tarea` · `alerta_feriado` · `alerta_atraso`

### Reglas de negocio objetivo

1. Un `Usuario` pertenece a una sola institución.
2. El rol `supervisor` supervisa **una sola asignatura**.
3. El administrador tiene acceso maestro, excepto a la planificación personal.
4. Cada `Parcial` admite un número configurable de parciales por asignación.
5. Los `Tema` se guardan por `Materia` y se reutilizan.
6. Una `Actividad` siempre pertenece a una `Semana` de un `Parcial`.
7. Solo existe **una** `FormatoReporte.activo` por institución.
8. Las pruebas y exámenes se registran con fecha y hora si la institución lo define.
9. Toda `Replanificacion` conserva motivo y aprobador.
10. Una `Evidencia` debe describir el insumo para validarse.

## Privacidad

Pladin se alinea con la Ley Orgánica de Protección de Datos Personales (LOPDP,
Ecuador): no recolecta datos de estudiantes, limita los datos de docentes a lo
necesario y permite desactivar usuarios sin perder trazabilidad de reportes.
