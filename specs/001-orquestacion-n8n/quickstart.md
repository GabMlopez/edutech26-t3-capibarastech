# Verificación local

Desde la raíz del repositorio:

```bash
SPECIFY_FEATURE=001-orquestacion-n8n bash .specify/scripts/bash/check-prerequisites.sh --json --require-tasks
node --test n8n/tests/orquestacion.test.mjs
.venv/bin/python -m pytest backend/tests -q
```

Para probar el recorrido completo, importar las versiones de `n8n/` en una
instancia de prueba. Configurar las dos credenciales de servicio referidas en
`n8n/automatizaciones.md` y un backend de prueba según `backend/README.md`.

- Chatbot: probar `ayuda`, `Plan: Fracciones`, calendario con fechas y un mensaje vacío; en ayuda/error no debe ejecutarse el nodo HTTP.
- Vista previa: elaborar un `.xlsx` con la plantilla del backend; observar `decision` y `guardado: false`, también con una fila inválida.
- Feriados y alertas: registrar un feriado ficticio a tres días y ejecutar la consulta de alertas manualmente; los resultados deben separar `docente` y `supervisor`.
- Replanificación: consultar una fecha con actividad y confirmar que `aplicado` sea falso y que la fecha original no haya cambiado en la API.

No activar envíos, usar datos reales ni copiar un secreto en el JSON del workflow.

Para presentar la replanificación, usar exclusivamente el recorrido integrado documentado en `n8n/automatizaciones.md`; no hay disparador manual en este workflow.
