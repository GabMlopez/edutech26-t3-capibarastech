# Automatización con n8n

## Vista previa de documentos

`vista-previa-documentos.json` es un flujo inicial, sin credenciales y sin
activar. Recibe un `.xlsx` o `.docx`, reenvía el binario a FastAPI y devuelve
la vista previa sin guardar actividades. La importación final se confirma en
un endpoint separado de FastAPI. Usa solo datos ficticios durante la prueba.

1. Levanta FastAPI según `backend/README.md`.
2. En el editor de n8n, abre el menú del flujo y elige **Import from File**.
3. En **Recibir archivo**, configura una credencial **Header Auth** con nombre
   de encabezado `X-Pladin-Webhook-Key` y un secreto exclusivo del webhook.
4. En **Vista previa en FastAPI**, configura una segunda credencial **Header
   Auth**, con nombre `X-API-Key` y el valor local de `PLADIN_API_KEY`.
   La URL de ejemplo usa `127.0.0.1:8000` y sirve si ambos procesos corren en el
   mismo host sin contenedores. Si n8n corre aislado, cambia la URL por una
   dirección privada accesible desde ese entorno. No publiques la API con
   solo la autenticación de servicio del prototipo.
5. Pulsa **Listen for test event** y usa la URL de prueba del Webhook:

   ```bash
   curl -i -H "X-Pladin-Webhook-Key: $PLADIN_WEBHOOK_KEY"      -F 'file=@plan.xlsx' 'http://localhost:5678/webhook-test/pladin-vista-previa'
   ```

El campo multipart se llama `file`. El nodo HTTP reenvía ese campo con el
mismo nombre y el flujo devuelve el código y el JSON de la API. Las opciones
del flujo evitan guardar los datos de ejecuciones; no compartas capturas ni
exportes secretos de credenciales. Si ambos servicios se despliegan separados,
usa una red privada y HTTPS cuando corresponda. Publica el webhook solo tras
verificar los casos 200, 401, 413 y 422 con datos ficticios.

## Otros flujos

Ver [Automatizaciones](automatizaciones.md) para chatbot, feriados, vista previa
de replanificación, resumen diario de alertas y reporte operativo.
