# Automatizacion con n8n

> **STANDBY.** La automatización se configurará más tarde. Este directorio aún no contiene flujos (`*.json`).

## Uso previsto

| Flujo | Fase | Descripción |
|---|---|---|
| Recordatorios de actividades | 2 | Enviar recordatorios de clases, tareas, lecciones, pruebas y exámenes. |
| Alertas preventivas por feriado | 2 | Avisar una semana antes y tres días antes para reorganizar la planificación. |
| Alerta de atraso | 2 | Notificar al profesor y al supervisor cuando el cronograma se desvía. |
| Webhook de IA | 2 | Disparar generación o reorganización de planes. |
| Distribución de reportes | 3/4 | Enviar reportes de cumplimiento a supervisores y administradores. |

## Convenciones (cuando se implemente)

- Un archivo JSON por flujo, con nombre descriptivo (`recordatorios.json`, `alerta-feriados.json`).
- Las credenciales **no** se versionan: se configuran en n8n.
- Los flujos consumen la API de Pladin mediante endpoints autenticados.
- Documentar cada flujo con su disparador, nodos principales y destino.

## Pendiente

- Definir si n8n será autohospedado o en la nube.
- Definir endpoints de la API que consumirán los flujos.
- Definir canales de notificación (push, correo, WhatsApp).
