# Arquitectura

> **Prototipo backend local.** FastAPI y SQLite cubren planificación y vista previa de archivos. n8n reenvía el binario a la API. El stack de producción, el frontend y la autenticación de usuarios siguen pendientes.

## Decisiones pendientes

| Tema | Estado | Criterios a evaluar |
|---|---|---|
| Stack de frontend | Pendiente | Soporte móvil (PWA o app), accesibilidad, curva de aprendizaje del equipo, velocidad de entrega. |
| Stack de backend | FastAPI para el prototipo | API para web y móvil, autenticación por roles, facilidad de despliegue. |
| Base de datos | SQLite para el prototipo | Modelo relacional (ver `data/README.md`), integridad referencial, reportes agregados. |
| Almacenamiento de evidencias | Pendiente | Local para desarrollo, objeto (S3 compatible) para producción; límites de tamaño y tipos permitidos. |
| Proveedor de IA | Pendiente | Generación de planes, reorganización, voz a texto y análisis de plantillas; costo, privacidad y latencia. |
| Notificaciones | Pendiente | Push web/móvil, correo; integración con n8n. |
| Automatización n8n | Webhook de vista previa | Recordatorios, alertas de feriados y webhooks de IA pendientes (ver `n8n/README.md`). |
| Despliegue | Pendiente | Hosting, dominios, respaldos, observabilidad. |

## Secciones reservadas

1. **Vista de contexto:** clientes (web y móvil), API, base de datos, almacenamiento, servicio de IA y automatización.
2. **Componentes:** autenticación, planificación, catálogos, ingestión de documentos, calendario, reportes.
3. **Seguridad:** roles y permisos, protección de evidencias, gestión de secretos, cumplimiento LOPDP.
4. **Integraciones:** IA, almacenamiento, correo/push y n8n.
5. **Infraestructura:** entornos, respaldos y monitoreo.
6. **Decisiones (ADR):** registro de elecciones y su justificación.

## Restricciones conocidas

- Debe funcionar en **web y móvil**.
- Roles diferenciados: administrador, supervisor y profesor.
- Sin gestión de datos de estudiantes.
- Orientado a instituciones públicas.
- La planificación personal del profesor queda fuera del sistema.

## Diagramas disponibles

Los flujos y secuencias ya definidos no dependen del stack:

- `docs/diagramas/flujo-datos.md`
- `docs/diagramas/secuencia.md`
