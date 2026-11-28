# Plan técnico

## Resumen

Modificar los JSON versionados de n8n sin cambiar los endpoints FastAPI. Usar nodos Code para validar y transformar, e IF para que el chatbot responda localmente o consulte el backend. El formato de vista previa conserva `activities` y `errors` y agrega una decisión. Los recordatorios se clasifican en mensajes preparados y pendientes de envío.

## Contexto técnico

n8n + JavaScript, API FastAPI/SQLite existente, JSON de workflow como fuente de verdad. Claves Header Auth configuradas en n8n, no en Git. Pruebas Node para decisiones y Docker con servicios temporales para integración.

## Chequeo constitucional

Trazabilidad con los requisitos, base de datos bajo FastAPI, operaciones de vista previa sin persistencia, pruebas con datos ficticios, ningún envío real.

## Archivos

`n8n/{chatbot,vista-previa-documentos,alertas,replanificar}.json`, `n8n/tests/orquestacion.test.mjs`, `n8n/automatizaciones.md`, `specs/001-orquestacion-n8n/quickstart.md`.

## Ampliación

Separar los nodos de validación, consulta de contexto, verificación de respuesta, búsqueda de días, asignación y revisión. Las ramas de error no calculan propuestas; la demo usa el mismo motor sin pasar por FastAPI. El endpoint anterior conserva compatibilidad, pero el flujo no lo llama.
