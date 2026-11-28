# Constitución de Pladin

## I. Separación de responsabilidades
FastAPI valida documentos y es dueño de la persistencia. n8n toma decisiones de flujo, agenda tareas y prepara o coordina integraciones. El frontend no recibe claves de servicio.

## II. Cambios y envíos explícitos
Las vistas previas no escriben actividades. Cambios académicos requieren confirmación humana. No publicar flujos ni enviar notificaciones sin un entorno, credenciales y destinatarios aprobados.

## III. Trazabilidad y pruebas
Cada cambio debe vincularse al alcance documentado, agregar pruebas de sus ramas y distinguir verificación local de un despliegue real. Los datos de prueba son ficticios; los secretos no se versionan.

## Gobernanza
Actualizar spec, plan y tareas al cambiar el alcance. Registrar cambios en commits convencionales.

**Versión**: 1.0.0
