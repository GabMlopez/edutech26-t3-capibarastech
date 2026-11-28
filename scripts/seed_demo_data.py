"""Añade un conjunto demostrativo Pladin sin borrar ni reemplazar datos existentes."""

import json
import os
import sqlite3
import secrets
from datetime import date, timedelta
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.institution import load, password_hash, init_institution
from backend.planning import _crear_semanas, init_db
from backend.automation import init_automation


DB_PATH = Path(os.getenv("PLADIN_DB_PATH", "/app/data/pladin.sqlite3"))
PASSWORD = "PladinDemo#2026"

SUBJECTS = [
    ("fis", "Física"),
    ("mat", "Matemáticas"),
    ("bio", "Ciencias Naturales"),
    ("len", "Lengua y Literatura"),
]
CLASSES = [
    ("2a", "2.º BGU · A"),
    ("1b", "1.º BGU · B"),
    ("3a", "3.º BGU · A"),
    ("9a", "9.º EGB · A"),
]
TOPICS = {
    "Física": [
        "Cinemática y sistema de referencia", "Movimiento rectilíneo uniforme",
        "Movimiento uniformemente variado", "Vectores y desplazamiento",
        "Leyes de Newton", "Trabajo y energía", "Cantidad de movimiento",
        "Ondas mecánicas", "Electricidad básica", "Proyecto integrador de física",
    ],
    "Matemáticas": [
        "Funciones lineales", "Sistemas de ecuaciones", "Productos notables",
        "Polinomios", "Factorización", "Función cuadrática",
        "Geometría analítica", "Proyecto de análisis estadístico",
    ],
    "Ciencias Naturales": [
        "La célula y sus funciones", "Ecosistemas del Ecuador", "Nutrición y salud",
        "Genética y herencia", "Ciclo del agua", "Transformación de energía",
        "Biodiversidad local", "Proyecto de investigación científica",
    ],
    "Lengua y Literatura": [
        "Lectura crítica de fuentes", "Estructura de un texto argumentativo",
        "El ensayo académico", "Sintaxis y cohesión textual",
        "Narrativa latinoamericana", "Producción de textos expositivos",
        "Exposición oral con evidencias", "Portafolio de lectura",
    ],
}


def add_if_missing(items, item, key):
    if not any(row.get(key) == item[key] for row in items):
        items.append(item)


def ensure_account(data, *, ident, name, email, role, subject_id=""):
    existing = next((row for row in data["accounts"] if row["id"] == ident), None)
    if existing:
        return
    salt = secrets.token_hex(16)
    data["accounts"].append({
        "id": ident, "name": name, "email": email, "role": role,
        "subjectId": subject_id, "active": True, "provisional": False,
        "version": secrets.token_hex(16), "salt": salt,
        "digest": password_hash(PASSWORD, salt),
    })


def seed_institution(conn):
    data = load(conn)
    for ident, name in SUBJECTS:
        add_if_missing(data["subjects"], {"id": ident, "name": name}, "id")
    for ident, name in CLASSES:
        add_if_missing(data["classes"], {"id": ident, "name": name}, "id")

    ensure_account(data, ident="admin-demo", name="Administración demo",
                   email="admin.demo@pladin.test", role="administrador")
    ensure_account(data, ident="supervisor-mat", name="Patricia Andrade",
                   email="supervisor.matematicas@pladin.test", role="supervisor", subject_id="mat")
    ensure_account(data, ident="profesor-ana", name="Ana Torres",
                   email="ana@pladin.test", role="profesor", subject_id="mat")
    ensure_account(data, ident="profesor-carlos", name="Carlos Vega",
                   email="carlos@pladin.test", role="profesor", subject_id="len")
    assignments = [
        ("base", "profesor", "fis", "2a"),
        ("profesor-fis-9a", "profesor", "fis", "9a"),
        ("ana-mat-1b", "profesor-ana", "mat", "1b"),
        ("ana-bio-1b", "profesor-ana", "bio", "1b"),
        ("carlos-len-3a", "profesor-carlos", "len", "3a"),
        ("carlos-fis-3a", "profesor-carlos", "fis", "3a"),
    ]
    for ident, professor, subject, course in assignments:
        add_if_missing(data["assignments"], {
            "id": ident, "professorId": professor, "subjectId": subject, "classId": course,
        }, "id")

    room_specs = [
        ("a14", "Aula 14", "2a"), ("lab-fis", "Laboratorio de Física", "2a"),
        ("aula-1b", "Aula 1B", "1b"), ("lab-bio", "Laboratorio de Ciencias", "1b"),
        ("aula-3a", "Aula 3A", "3a"), ("biblioteca-3a", "Biblioteca", "3a"),
        ("lab-fis-9a", "Laboratorio de Ciencias · 9.º EGB", "9a"),
    ]
    for ident, name, course in room_specs:
        add_if_missing(data.setdefault("rooms", []), {
            "id": ident, "name": name, "classId": course,
        }, "id")

    schedules = [
        ("fis", "2a", "a14"), ("mat", "1b", "aula-1b"),
        ("bio", "1b", "lab-bio"), ("len", "3a", "biblioteca-3a"),
        ("fis", "3a", "aula-3a"), ("fis", "9a", "lab-fis-9a"),
    ]
    for subject, course, room in schedules:
        for day in range(5):
            add_if_missing(data.setdefault("schedules", []), {
                "id": f"demo-{subject}-{course}-{day}", "subjectId": subject,
                "classId": course, "day": day,
                "start": ("07:00" if day % 2 == 0 else "09:00"),
                "end": ("08:00" if day % 2 == 0 else "10:00"), "roomId": room,
            }, "id")
    conn.execute("UPDATE institution SET data=? WHERE id=1", (json.dumps(data, ensure_ascii=False),))
    return data


def weekday_on_or_before(value):
    while value.weekday() >= 5:
        value -= timedelta(days=1)
    return value


def seed_academic_data(conn, data):
    today = date.today()
    partial = conn.execute(
        "SELECT * FROM parciales WHERE fecha_inicio<=? AND fecha_fin>=? ORDER BY id DESC LIMIT 1",
        (today.isoformat(), today.isoformat()),
    ).fetchone()
    if partial is None:
        start, end = date(today.year, 1, 1), date(today.year, 12, 31)
        cur = conn.execute(
            "INSERT INTO parciales(nombre,fecha_inicio,fecha_fin) VALUES(?,?,?)",
            (f"Demo {today.year} · Ciclo lectivo", start.isoformat(), end.isoformat()),
        )
        _crear_semanas(conn, cur.lastrowid, start, end)
        partial = conn.execute("SELECT * FROM parciales WHERE id=?", (cur.lastrowid,)).fetchone()

    assignment = {
        "Física": ("fis", "2a", "profesor"),
        "Matemáticas": ("mat", "1b", "profesor-ana"),
        "Ciencias Naturales": ("bio", "1b", "profesor-ana"),
        "Lengua y Literatura": ("len", "3a", "profesor-carlos"),
    }
    for subject, topics in TOPICS.items():
        for topic in topics:
            conn.execute(
                "INSERT INTO temas(parcial_id,nombre,asignatura) "
                "SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM temas WHERE parcial_id=? AND asignatura=? AND nombre=?)",
                (partial["id"], topic, subject, partial["id"], subject, topic),
            )

        subject_id, course_id, professor_id = assignment[subject]
        topic_count = len(topics)
        completed_count = 5 if subject == "Física" else 4
        sample_dates = [
            weekday_on_or_before(today - timedelta(days=25 - i * 4))
            for i in range(completed_count)
        ]
        future = today + timedelta(days=(7 - today.weekday()) % 7 or 7)
        while future.weekday() >= 5:
            future += timedelta(days=1)
        rescheduled = future + timedelta(days=2)
        while rescheduled.weekday() >= 5:
            rescheduled += timedelta(days=1)
        entries = []
        for index in range(completed_count):
            entries.append((index, sample_dates[index], "dictada", "clase"))
        # Un tema programado, uno pendiente con fecha pasada y uno reprogramado.
        entries.extend([
            (completed_count, future, "planificada", "clase"),
            (completed_count + 1, weekday_on_or_before(today - timedelta(days=2)), "planificada", "tarea"),
            (completed_count + 2, rescheduled, "reprogramada", "tutoria"),
        ])
        for topic_index, activity_date, state, kind in entries:
            if topic_index >= topic_count:
                continue
            activity_date = max(date.fromisoformat(partial["fecha_inicio"]), activity_date)
            activity_date = min(date.fromisoformat(partial["fecha_fin"]), activity_date)
            week = conn.execute(
                "SELECT id FROM semanas WHERE parcial_id=? AND fecha_inicio<=? AND fecha_fin>=?",
                (partial["id"], activity_date.isoformat(), activity_date.isoformat()),
            ).fetchone()
            if week is None:
                continue
            if conn.execute(
                "SELECT 1 FROM actividades WHERE semana_id=? AND asignatura=? AND tema=? AND curso_id=?",
                (week["id"], subject, topics[topic_index], course_id),
            ).fetchone():
                continue
            schedule = next((s for s in data["schedules"]
                             if s["subjectId"] == subject_id and s["classId"] == course_id
                             and s["day"] == activity_date.weekday()), None)
            if schedule is None:
                continue
            room = next((r for r in data["rooms"] if r["id"] == schedule["roomId"]), None)
            room_name = room["name"] if room else "Aula de clase"
            title = f"{'Taller' if kind == 'tarea' else 'Clase'}: {topics[topic_index]}"
            original = (activity_date - timedelta(days=3)).isoformat() if state == "reprogramada" else None
            justification = "Reprogramada por jornada institucional; se conserva el tema y el seguimiento." if original else ""
            conn.execute(
                "INSERT INTO actividades(semana_id,asignatura,titulo,descripcion,tipo,fecha,hora_inicio,hora_fin,aula,estado,tema,justificacion_atraso,fecha_original,curso_id,profesor_id) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (week["id"], subject, title,
                 f"Actividad demostrativa con objetivo, trabajo colaborativo y evidencia de aprendizaje para {topics[topic_index]}.",
                 kind, activity_date.isoformat(), schedule["start"], schedule["end"], room_name,
                 state, topics[topic_index], justification, original, course_id, professor_id),
            )

    # El profesor de Física también enseña 9.º EGB A.
    second_course_dates = [
        weekday_on_or_before(today - timedelta(days=25 - i * 4)) for i in range(3)
    ]
    for topic_index, activity_date in enumerate(second_course_dates):
        activity_date = max(date.fromisoformat(partial["fecha_inicio"]), activity_date)
        activity_date = min(date.fromisoformat(partial["fecha_fin"]), activity_date)
        week = conn.execute(
            "SELECT id FROM semanas WHERE parcial_id=? AND fecha_inicio<=? AND fecha_fin>=?",
            (partial["id"], activity_date.isoformat(), activity_date.isoformat()),
        ).fetchone()
        topic = TOPICS["Física"][topic_index]
        if week is None or conn.execute(
            "SELECT 1 FROM actividades WHERE semana_id=? AND asignatura='Física' AND tema=? AND curso_id='9a'",
            (week["id"], topic),
        ).fetchone():
            continue
        schedule = next((s for s in data["schedules"]
                         if s["subjectId"] == "fis" and s["classId"] == "9a"
                         and s["day"] == activity_date.weekday()), None)
        if schedule is None:
            continue
        room = next((r for r in data["rooms"] if r["id"] == schedule["roomId"]), None)
        conn.execute(
            "INSERT INTO actividades(semana_id,asignatura,titulo,descripcion,tipo,fecha,hora_inicio,hora_fin,aula,estado,tema,curso_id,profesor_id) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (week["id"], "Física", f"Práctica 9.º EGB: {topic}",
             f"Trabajo práctico de 9.º EGB sobre {topic}.", "clase",
             activity_date.isoformat(), schedule["start"], schedule["end"],
             room["name"] if room else "Laboratorio de Ciencias", "dictada",
             topic, "9a", "profesor"),
        )
    return partial["id"]


def seed_demo_data(db_path=DB_PATH):
    db_path = Path(db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    init_db(str(db_path))
    init_automation(str(db_path))
    init_institution(str(db_path))
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            data = seed_institution(conn)
            partial_id = seed_academic_data(conn, data)
        print(f"Datos demo listos en parcial {partial_id}; se preservaron los datos existentes.")
    finally:
        conn.close()


def main():
    seed_demo_data(DB_PATH)


if __name__ == "__main__":
    main()
