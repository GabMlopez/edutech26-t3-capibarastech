# Feriados nacionales de Ecuador en Pladin

La aplicación carga en SQLite, sin duplicar ni sobrescribir ajustes locales, 44 días de descanso nacionales de 2026–2029 de `backend/feriados_ec_2026_2029.json`. Las alertas se muestran siete y tres días antes mediante `GET /api/v1/automatizacion/alertas`; el calendario consultable está en `GET /api/v1/automatizacion/feriados?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`. La replanificación consulta la misma tabla y no propone fechas bloqueadas.

Fuente: [Calendario de feriados nacionales 2025–2030, portal gubernamental](https://www.produccion.gob.ec/wp-content/uploads/2026/11/Calendario-feriados-nacionales-2025-2030-1.pdf). SHA-256 del PDF consultado: `fc68b4b53b144bb515db0bc506c6fc442aca66abed42029a4b6ba5cd4ab7e100`. Se registran los días de descanso trasladados, no las fechas originales cuando no son feriados efectivos.

La fuente es una instantánea, no una suscripción en tiempo real. No incluye feriados provinciales/locales ni decretos extraordinarios: se pueden añadir o modificar fechas con `POST /api/v1/automatizacion/feriados`. El PDF contiene una inconsistencia de día de la semana en el apartado de 2030 (24 de mayo), por lo que 2030 no se precargó. Verificar una publicación corregida antes de ampliar el archivo y revisar posibles cambios oficiales cada año.

El envío de WhatsApp continúa deshabilitado. Las notificaciones descritas son avisos internos de Pladin; su aparición para el profesor depende de que la interfaz consulte `alertas`.
