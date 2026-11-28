# Pantallas

> **Estado real del prototipo.** La interfaz ya existe y varias pantallas
> persisten en SQLite. Otras siguen siendo demostraciones del navegador. Esta
> lista distingue ambas para no presentar como terminado lo que aún no lo está.

## Acceso

| Ruta | Estado | Descripción |
|---|---|---|
| `/login` | Implementada (demo) | Correo y clave; cuentas sembradas en `localStorage`. |
| `/recuperar-clave` | Demostración | Valida el formato del correo; no envía correos. |
| `/cambiar-clave` | Demostración | Cambia el hash local; no existe backend de usuarios. |
| `/perfil` | Demostración | Datos de la cuenta demo. |

Cuentas: `profesor@pladin.test`, `supervisor@pladin.test`, `admin@pladin.test`;
clave inicial `PladinDemo#2026`.

## Profesor

| Ruta | Estado | Descripción |
|---|---|---|
| `/profesor/planificaciones` | **Persistida** | Calendario mensual, parciales, progreso y detalle de actividades. |
| `/profesor/planificaciones/agenda` | **Persistida** | Agenda semanal con actividades de la API. |
| `/profesor/actividades` | **Persistida** | Listado, filtros, alta y edición de actividades. |
| `/profesor/replanificar` | **Persistida + n8n** | Propuesta de n8n, confirmación y aplicación en SQLite. |
| `/profesor/gestion-academica` | Demostración | Asignaturas, cursos/paralelos y asignaciones locales. |
| `/profesor/asistente` | Mixta | Chatbot n8n/Ollama; la generación de planes es simulada. |
| `/profesor/evidencias` | Demostración | Fotos locales del navegador; sin almacenamiento servidor. |
| `/profesor/inclusion` | Demostración | Ajustes guardados en `localStorage`. |
| `/profesor/notificaciones` | Demostración | Centro de notificaciones simulado. |

## Supervisor

| Ruta | Estado | Descripción |
|---|---|---|
| `/supervisor/dashboard` | Mixta | Panel institucional con datos demo y vista de asignaciones. |
| Configuración de parciales | **Persistida** | Se puede crear un parcial desde planificaciones. |
| Reportes de cumplimiento | No implementado | Existe reporte operativo por API/n8n, no reporte de sílabo. |

## Administrador

| Ruta | Estado | Descripción |
|---|---|---|
| `/admin/dashboard` | Demostración | Gestión de usuarios, materias, cursos y asignaciones en `localStorage`. |
| Plantilla institucional | Demostración | Guarda el nombre del archivo; no analiza el documento. |

## Elementos de diseño

- Interfaz responsive con barra lateral y encabezado.
- Tema claro forzado; no hay selector de tema funcional.
- Modales para alta/edición de actividades, importación y justificación.
- Calendario mensual y agenda semanal.
- Colores y componentes basados en Tailwind + Radix.

## Pendiente

- Autenticación y permisos reales.
- Persistencia de catálogos, evidencias, inclusión y notificaciones.
- Reportes de cumplimiento por institución, curso y docente.
- Accesibilidad formal y versión móvil instalable (PWA).
- Pruebas de interfaz automatizadas.
