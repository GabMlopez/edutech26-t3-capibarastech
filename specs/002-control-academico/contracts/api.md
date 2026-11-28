# Contracts
Sesión autenticada requerida para navegador. 401 sin sesión, 403 rol incorrecto, 404 recurso fuera de alcance, 422 combinación curricular inválida.
GET institución devuelve solo datos del alcance; mutaciones administrativas verifican rol.
Actividades validan asignación, curso, tema/parcial y horario. Temas solo supervisor del área.
Reportes aceptan filtros materia/docente/curso/tema dentro del alcance.
Propuestas no guardan; confirmación explícita aplica transacción.
