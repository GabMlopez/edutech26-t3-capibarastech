# Datos de Pladin

## Estado

> **Standby.** Aún no se definen datasets públicos ni datos abiertos de uso.
> Este documento describe únicamente los **datos básicos del sistema** y su modelo de datos inicial. Se actualizará cuando exista una definición de datos públicos.

## Principios

- **Sin datos de estudiantes.** Pladin no gestiona matrícula, calificaciones ni asistencia. No se almacenan nombres, cédulas ni identificadores de estudiantes.
- **Inclusión sin PII.** Los ajustes de inclusión se registran a nivel de actividad (qué se cambió y su evidencia), no asociados a una persona identificable.
- **Minimización.** Solo se guarda la información necesaria para planificar y reportar el avance académico.
- **Datos ficticios en desarrollo.** Las pruebas usan instituciones, docentes y materias de ejemplo.
- **Sin secretos.** Credenciales y claves viven en `.env`, nunca en la base de datos ni en el repositorio.

## Modelo de datos inicial

### Entidades

| Entidad | Descripción | Campos principales |
|---|---|---|
| `Institucion` | Colegio o escuela que usa Pladin. | `id`, `nombre`, `ruc`, `direccion`, `logo_url`, `activa` |
| `Usuario` | Persona con acceso al sistema. | `id`, `institucion_id`, `nombres`, `apellidos`, `email`, `password_hash`, `rol`, `activo` |
| `Materia` | Asignatura institucional (ej. Física, Literatura). | `id`, `institucion_id`, `nombre`, `codigo`, `activa` |
| `Curso` | Grado/paralelo (ej. 3ro B). | `id`, `institucion_id`, `grado`, `paralelo`, `anio_lectivo` |
| `Asignacion` | Vincula profesor, materia y curso. | `id`, `profesor_id`, `materia_id`, `curso_id`, `supervisor_id` |
| `Parcial` | Periodo de evaluación de una asignación. | `id`, `asignacion_id`, `numero`, `nombre`, `fecha_inicio`, `fecha_fin`, `orden` |
| `Semana` | Semana dentro de un parcial. | `id`, `parcial_id`, `numero`, `fecha_inicio`, `fecha_fin` |
| `Tema` | Contenido del sílabo, reutilizable por materia. | `id`, `materia_id`, `titulo`, `descripcion`, `orden_sugerido` |
| `Actividad` | Clase, deber, lección, prueba o tutoría planificada. | `id`, `semana_id`, `tema_id`, `titulo`, `descripcion`, `tipo`, `fecha`, `hora_inicio`, `hora_fin`, `aula`, `estado`, `ajuste_inclusion` |
| `Evidencia` | Respaldo de una actividad realizada. | `id`, `actividad_id`, `archivo_url`, `tipo_archivo`, `descripcion_insumo`, `validacion`, `subido_por`, `fecha` |
| `Replanificacion` | Cambio de cronograma y su justificación. | `id`, `asignacion_id`, `motivo`, `justificacion`, `origen`, `fecha`, `aprobada_por` |
| `Feriado` | Día no laborable que afecta el cronograma. | `id`, `institucion_id`, `fecha`, `nombre`, `ambito` |
| `FormatoReporte` | Plantilla institucional analizada por IA. | `id`, `institucion_id`, `nombre`, `archivo_url`, `estructura_json`, `activo` |
| `Reporte` | Reporte generado de cumplimiento. | `id`, `institucion_id`, `tipo`, `filtros`, `generado_por`, `archivo_url`, `fecha` |
| `Recordatorio` | Notificación programada. | `id`, `usuario_id`, `actividad_id`, `tipo`, `fecha_envio`, `enviado` |

### Enumeraciones

- `Usuario.rol`: `administrador` · `supervisor` · `profesor`
- `Actividad.tipo`: `clase` · `tarea` · `leccion` · `prueba` · `examen` · `tutoria`
- `Actividad.estado`: `planificada` · `dictada` · `reprogramada` · `cancelada`
- `Evidencia.validacion`: `pendiente` · `valida` · `observada`
- `Replanificacion.origen`: `automatica` · `manual`
- `Recordatorio.tipo`: `actividad` · `prueba` · `entrega_tarea` · `alerta_feriado` · `alerta_atraso`

### Relaciones

```mermaid
erDiagram
    INSTITUCION ||--o{ USUARIO : tiene
    INSTITUCION ||--o{ MATERIA : ofrece
    INSTITUCION ||--o{ CURSO : organiza
    INSTITUCION ||--o{ FERIADO : registra
    INSTITUCION ||--o{ FORMATO_REPORTE : define
    USUARIO ||--o{ ASIGNACION : imparte
    MATERIA ||--o{ ASIGNACION : compone
    CURSO ||--o{ ASIGNACION : agrupa
    ASIGNACION ||--o{ PARCIAL : divide
    ASIGNACION ||--o{ REPLANIFICACION : registra
    PARCIAL ||--o{ SEMANA : contiene
    SEMANA ||--o{ ACTIVIDAD : programa
    MATERIA ||--o{ TEMA : cataloga
    TEMA ||--o{ ACTIVIDAD : sustenta
    ACTIVIDAD ||--o{ EVIDENCIA : respalda
    ACTIVIDAD ||--o{ RECORDATORIO : genera
    USUARIO ||--o{ RECORDATORIO : recibe
    USUARIO ||--o{ REPORTE : genera
```

### Reglas de negocio

1. Un `Usuario` pertenece a una sola institución.
2. El rol `supervisor` supervisa **una sola asignatura** (materia).
3. El administrador tiene acceso maestro, **excepto** a la planificación personal del profesor (fuera de alcance).
4. Cada `Parcial` admite un número configurable de parciales por asignación: 3, 4, 5 o más.
5. Los `Tema` se guardan por `Materia` y se reutilizan entre cursos y periodos de la misma asignatura.
6. Una `Actividad` siempre pertenece a una `Semana` de un `Parcial`.
7. Solo existe **una** `FormatoReporte.activo` por institución.
8. Las pruebas y exámenes se registran con fecha (y hora si la institución lo define).
9. Toda `Replanificacion` conserva el motivo y quién la aprobó.
10. Una `Evidencia` debe describir el insumo entregado para poder validarse.

### Privacidad

Pladin se alinea con la Ley Orgánica de Protección de Datos Personales (LOPDP, Ecuador): no recolecta datos de estudiantes, limita los datos de docentes a lo necesario para la operación y permite desactivar usuarios sin perder la trazabilidad de reportes.
