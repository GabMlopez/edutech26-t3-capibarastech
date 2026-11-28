# Data model
Usuario: id, rol, materia de supervisión, credenciales derivadas, activo, provisional, versión. Sesión: token derivado, vencimiento, usuario/versión.
Asignación: docente, materia, curso. Aula y horario: curso, día, inicio/fin, aula.
Tema: parcial, asignatura, nombre único en su alcance.
Actividad: propietario, curso, asignatura, tema de catálogo; fechas de semana; horario derivado. Estados: programada, dictada, reprogramada, cancelada. Fecha vencida se muestra atrasada sin cambiar por la hora.
Migraciones aditivas; no borrar registros anteriores.
