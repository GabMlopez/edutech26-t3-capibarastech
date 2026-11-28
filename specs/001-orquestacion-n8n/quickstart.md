# Verificación local

## Recorrido completo dockerizado

Desde la raíz del repositorio, con Docker en ejecución:

```powershell
# Windows
.\.venv\Scripts\python.exe scripts\run_pladin_local.py --seed
```

```bash
# Linux
.venv/bin/python scripts/run_pladin_local.py --seed
```

Abre `http://127.0.0.1:5173/profesor/replanificar`, elige el parcial sintético y
la fecha que indica su nombre. Genera la propuesta y confirma para guardar.

## Pruebas automatizadas

```powershell
# Windows
.\.venv\Scripts\python.exe -m pytest backend\tests -q
node --test n8n/tests/*.mjs
```

Para el conjunto completo desde Windows (PowerShell, raíz del repositorio):

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend\tests -q
.\.venv\Scripts\ruff.exe check backend
Push-Location frontend\pladin_frontend
npm ci
npm run build
npm run lint
npm run format:check
Pop-Location
node --test n8n/tests/*.mjs
```

El recorrido dockerizado es aparte: en otra terminal ejecuta el comando de
arranque con `--seed`, abre la ruta de replanificación y confirma el cambio.
La base usada es `data/pladin.sqlite3`; borra ese archivo antes de repetir desde
cero si deseas limpiar el parcial de demostración.

```bash
# Linux
.venv/bin/python -m pytest backend/tests -q
node --test n8n/tests/*.mjs
```

## Pruebas manuales de los flujos

Importa las versiones de `n8n/` en una instancia de prueba y configura las dos
credenciales de servicio descritas en `n8n/automatizaciones.md`.

- **Chatbot:** probar `ayuda`, `Plan: Fracciones`, calendario con fechas y un
  mensaje vacío; en ayuda/error no debe ejecutarse el nodo HTTP. Requiere Ollama
  para la clasificación.
- **Vista previa:** crear un `.xlsx` con la plantilla del backend; observar
  `decision` y `guardado: false`, también con una fila inválida.
- **Feriados y alertas:** registrar un feriado ficticio a tres días y ejecutar la
  consulta de alertas manualmente; los resultados deben separar `docente` y
  `supervisor`.
- **Replanificación:** consultar una fecha con actividad y confirmar que
  `aplicado` sea falso y que la fecha original no haya cambiado en la API.

No activar envíos, usar datos reales ni copiar un secreto en el JSON del
workflow. Para la presentación usa exclusivamente el recorrido integrado
documentado en `n8n/automatizaciones.md`.
