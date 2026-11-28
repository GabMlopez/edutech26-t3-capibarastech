# Uso de inteligencia artificial

Este documento registra las herramientas de IA utilizadas durante el desarrollo
de Pladin y el propósito de cada una. Todas las salidas fueron revisadas por el
equipo antes de incorporarse al proyecto.

## Herramientas de desarrollo

| Herramienta | Uso | Alcance |
|---|---|---|
| **OpenCode** | Agente de desarrollo asistido: documentación, diagramas, revisión de código, refactorizaciones y pruebas. | Documentación, código y verificación. |
| **ChatGPT** | Búsqueda y contraste de información: planificación académica, formatos de reporte, reorganización de cronogramas y tecnologías candidatas. | Investigación y validación conceptual. |
| **DeepSeek** | Búsqueda y contraste de información: modelos de datos, sílabos y alternativas de integración con IA. | Investigación y validación conceptual. |

## Criterios de uso

- La IA se empleó como **apoyo**, no como sustituto del criterio del equipo.
- Los requisitos funcionales, los roles, el alcance y las decisiones de producto
  fueron definidos por el equipo.
- Ninguna salida de IA se incorporó sin revisión humana.
- No se enviaron datos personales, credenciales ni información sensible de
  instituciones a los servicios de IA.
- Los datos de prueba son ficticios.

## Funcionalidad de IA en el producto

| Función | Estado en el prototipo | Implementación |
|---|---|---|
| Chatbot de planificación | **Funcional con Ollama local** | n8n clasifica la intención y consulta FastAPI; el modelo `qwen2.5:3b` se ejecuta en Ollama. |
| Reorganización del calendario | **Determinista, no generativa** | n8n calcula días hábiles, feriados y ocupación; la confirmación es humana. |
| Generación de planes desde un tema o material | **Simulada** | `frontend/.../ai-assistant.service.ts` devuelve una propuesta de ejemplo sin llamar a un modelo. |
| Dictado de voz | **Local del navegador** | Web Speech API; no envía audio a un servicio externo. |
| Revisión de evidencias con IA | **Por definir** | No implementada. |

La IA del producto es independiente de las herramientas usadas para construir el
proyecto. Los detalles de arquitectura están en `docs/arquitectura.md` y los
límites de los flujos en `n8n/automatizaciones.md`.

## Transparencia

- El chatbot conserva el historial solo mientras la pantalla está montada; los
  workflows de n8n no guardan ejecuciones.
- Si Ollama no está disponible, el chatbot devuelve un error controlado y no
  inventa una respuesta.
- Los títulos y fechas de la agenda se muestran desde la respuesta de FastAPI,
  no desde texto generado por el modelo.
- No se habilita WhatsApp real desde el navegador; el flujo de notificaciones
  permanece en modo de prueba.
