"""Identidad y catálogo institucional persistentes; el navegador no decide permisos."""

import hashlib
import json
import secrets
import sqlite3
import time
from datetime import date

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/v1/institucion")


def connection(path):
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120000).hex()


def init_institution(path):
    with connection(path) as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS institution (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, version TEXT NOT NULL, expires REAL NOT NULL);
        """)
        if conn.execute("SELECT 1 FROM institution").fetchone():
            return
        accounts = []
        for role, name in [
            ("administrador", "Administración Pladin"),
            ("supervisor", "María López"),
            ("profesor", "Jorge López"),
        ]:
            salt = secrets.token_hex(16)
            accounts.append(
                {
                    "id": role,
                    "name": name,
                    "email": f"{'admin' if role == 'administrador' else role}@pladin.test",
                    "role": role,
                    "subjectId": "fis" if role == "supervisor" else "",
                    "active": True,
                    "provisional": role == "administrador",
                    "version": secrets.token_hex(16),
                    "salt": salt,
                    "digest": password_hash("PladinDemo#2026", salt),
                }
            )
        data = {
            "accounts": accounts,
            "subjects": [
                {"id": "fis", "name": "Física"},
                {"id": "mat", "name": "Matemáticas"},
            ],
            "classes": [
                {"id": "8a", "name": "8.º EGB · A"},
                {"id": "2a", "name": "2.º BGU · A"},
            ],
            "assignments": [
                {
                    "id": "base",
                    "professorId": "profesor",
                    "subjectId": "fis",
                    "classId": "2a",
                }
            ],
            "rooms": [{"id": "a14", "name": "Aula 14", "classId": "2a"}],
            "schedules": [
                {
                    "id": f"base-{day}",
                    "subjectId": "fis",
                    "classId": "2a",
                    "day": day,
                    "start": "07:00",
                    "end": "08:00",
                    "roomId": "a14",
                }
                for day in range(5)
            ],
        }
        conn.execute("INSERT INTO institution VALUES (1, ?)", (json.dumps(data),))
        # Calendario mínimo únicamente en bases nuevas; nunca reemplazar fechas existentes.
        if not conn.execute("SELECT 1 FROM parciales").fetchone():
            from .planning import _crear_semanas

            year = date.today().year
            for n, start, end in [
                (1, f"{year}-01-01", f"{year}-04-30"),
                (2, f"{year}-05-01", f"{year}-08-31"),
                (3, f"{year}-09-01", f"{year}-12-31"),
            ]:
                cur = conn.execute(
                    "INSERT INTO parciales(nombre,fecha_inicio,fecha_fin) VALUES(?,?,?)",
                    (f"Parcial {n}", start, end),
                )
                _crear_semanas(
                    conn,
                    cur.lastrowid,
                    date.fromisoformat(start),
                    date.fromisoformat(end),
                )


def load(conn):
    return json.loads(
        conn.execute("SELECT data FROM institution WHERE id=1").fetchone()[0]
    )


def public(account):
    return {k: v for k, v in account.items() if k not in ("digest", "salt")}


def identity(request):
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    with connection(request.app.state.db_path) as conn:
        session = conn.execute(
            "SELECT * FROM sessions WHERE token=? AND expires>?",
            (hashlib.sha256(token.encode()).hexdigest(), time.time()),
        ).fetchone()
        if session:
            user = next(
                (
                    a
                    for a in load(conn)["accounts"]
                    if a["id"] == session["user_id"]
                    and a["version"] == session["version"]
                    and a["active"]
                ),
                None,
            )
            if user:
                return public(user)
    raise HTTPException(401, "Sesión vencida. Inicia sesión nuevamente.")


def actor(request, *roles):
    user = getattr(request.state, "user", None)
    if user is None:
        return None  # servicio interno autenticado con API key
    if user["provisional"] or (roles and user["role"] not in roles):
        raise HTTPException(403, "No tienes permiso para esta operación.")
    return user


def scoped(data, user):
    result = {**data, "accounts": [public(a) for a in data["accounts"]]}
    if user["role"] == "administrador":
        return result
    assignments = [
        a
        for a in data["assignments"]
        if (
            a["subjectId"] == user["subjectId"]
            if user["role"] == "supervisor"
            else a["professorId"] == user["id"]
        )
    ]
    subject_ids = (
        {user["subjectId"]}
        if user["role"] == "supervisor"
        else {a["subjectId"] for a in assignments}
    )
    class_ids = {a["classId"] for a in assignments}
    result.update(
        assignments=assignments,
        subjects=[s for s in data["subjects"] if s["id"] in subject_ids],
        classes=data["classes"]
        if user["role"] == "supervisor"
        else [c for c in data["classes"] if c["id"] in class_ids],
        accounts=[
            {k: v for k, v in public(a).items() if k not in ("phone", "whatsapp")}
            for a in data["accounts"]
            if a["role"] == "profesor" and a["active"]
        ]
        if user["role"] == "supervisor"
        else [],
        rooms=[
            r
            for r in data.get("rooms", [])
            if user["role"] == "supervisor" or r["classId"] in class_ids
        ],
        schedules=[
            s
            for s in data.get("schedules", [])
            if s["classId"] in class_ids and s["subjectId"] in subject_ids
        ],
        template=None,
    )
    return result


class Login(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=128)


@router.post("/login")
def login(body: Login, request: Request):
    with connection(request.app.state.db_path) as conn:
        data = load(conn)
        a = next(
            (a for a in data["accounts"] if a["email"] == body.email.strip().lower()),
            None,
        )
        if (
            not a
            or not secrets.compare_digest(
                a["digest"], password_hash(body.password, a["salt"])
            )
            or not a["active"]
        ):
            raise HTTPException(401, "Correo o contraseña incorrectos.")
        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO sessions VALUES(?,?,?,?)",
            (
                hashlib.sha256(token.encode()).hexdigest(),
                a["id"],
                a["version"],
                time.time() + 28800,
            ),
        )
        return {"token": token, "user": public(a), "data": scoped(data, a)}


@router.get("")
def get_institution(request: Request):
    user = identity(request)
    with connection(request.app.state.db_path) as conn:
        return {"user": user, "data": scoped(load(conn), user)}


@router.post("/logout")
def logout(request: Request):
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    with connection(request.app.state.db_path) as conn:
        conn.execute(
            "DELETE FROM sessions WHERE token=?",
            (hashlib.sha256(token.encode()).hexdigest(),),
        )
    return {"ok": True}


class Mutation(BaseModel):
    action: str
    payload: dict = Field(default_factory=dict)


@router.post("")
def mutate(body: Mutation, request: Request):
    user = identity(request)
    if user["provisional"] and body.action != "password":
        raise HTTPException(403, "Cambia primero tu contraseña provisional.")
    with connection(request.app.state.db_path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        data = load(conn)
        p = body.payload

        def require(*roles):
            if user["role"] not in roles:
                raise HTTPException(403, "Operación no autorizada.")

        if body.action == "password":
            password = p.get("password", "")
            if not 10 <= len(password) <= 128 or password == "PladinDemo#2026":
                raise HTTPException(
                    422, "Usa una contraseña nueva de 10 a 128 caracteres."
                )
            a = next(a for a in data["accounts"] if a["id"] == user["id"])
            if secrets.compare_digest(a["digest"], password_hash(password, a["salt"])):
                raise HTTPException(422, "Elige una contraseña distinta.")
            a.update(
                salt=secrets.token_hex(16),
                provisional=False,
                version=secrets.token_hex(16),
            )
            a["digest"] = password_hash(password, a["salt"])
            token = request.headers.get("Authorization", "").removeprefix("Bearer ")
            conn.execute(
                "UPDATE sessions SET version=? WHERE token=?",
                (a["version"], hashlib.sha256(token.encode()).hexdigest()),
            )
            user = public(a)
        elif body.action == "account":
            require("administrador")
            existing = next(
                (a for a in data["accounts"] if a["id"] == p.get("id")), None
            )
            if existing and (
                existing["role"] == "administrador" or existing["role"] != p.get("role")
            ):
                raise HTTPException(422, "Rol no editable.")
            email, name = p.get("email", "").strip().lower(), p.get("name", "").strip()
            if (
                not name
                or "@" not in email
                or any(
                    a["email"] == email and a["id"] != p.get("id")
                    for a in data["accounts"]
                )
            ):
                raise HTTPException(422, "Nombre o correo inválido o duplicado.")
            if p.get("role") not in ("profesor", "supervisor"):
                raise HTTPException(422, "Rol inválido.")
            if p["role"] == "supervisor" and not any(
                s["id"] == p.get("subjectId") for s in data["subjects"]
            ):
                raise HTTPException(422, "Selecciona una asignatura válida.")
            a = dict(
                existing or {},
                id=existing["id"] if existing else secrets.token_hex(16),
                name=name,
                email=email,
                role=p["role"],
                subjectId=p.get("subjectId", "") if p["role"] == "supervisor" else "",
                active=bool(p.get("active")),
                phone=p.get("phone", ""),
                whatsapp=bool(p.get("whatsapp")),
                version=secrets.token_hex(16),
            )
            if not existing or p.get("password"):
                password = p.get("password", "")
                if not 10 <= len(password) <= 128:
                    raise HTTPException(
                        422, "Contraseña provisional de 10 a 128 caracteres."
                    )
                a.update(salt=secrets.token_hex(16), provisional=True)
                a["digest"] = password_hash(password, a["salt"])
            data["accounts"] = [x for x in data["accounts"] if x["id"] != a["id"]] + [a]
        elif body.action == "deleteAccount":
            require("administrador")
            if any(
                a["id"] == p.get("id") and a["role"] == "administrador"
                for a in data["accounts"]
            ):
                raise HTTPException(403, "No se elimina al administrador.")
            data["accounts"] = [a for a in data["accounts"] if a["id"] != p.get("id")]
            data["assignments"] = [
                a for a in data["assignments"] if a["professorId"] != p.get("id")
            ]
        elif body.action == "catalog":
            require("administrador")
            for kind in ("subjects", "classes"):
                for raw in p.get(kind, []):
                    name = str(raw).strip()
                    if not 1 <= len(name) <= 120:
                        raise HTTPException(422, "Nombre de catálogo inválido.")
                    if not any(
                        x["name"].casefold() == name.casefold() for x in data[kind]
                    ):
                        data[kind].append({"id": secrets.token_hex(12), "name": name})
        elif body.action in ("assign", "unassign"):
            require("administrador", "supervisor")
            target = (
                p
                if body.action == "assign"
                else next(
                    (a for a in data["assignments"] if a["id"] == p.get("id")), {}
                )
            )
            if (
                user["role"] == "supervisor"
                and target.get("subjectId") != user["subjectId"]
            ):
                raise HTTPException(403, "Asignatura fuera de tu área.")
            if body.action == "unassign":
                data["assignments"] = [
                    a for a in data["assignments"] if a["id"] != p.get("id")
                ]
            else:
                if not (
                    any(
                        a["id"] == p.get("professorId")
                        and a["role"] == "profesor"
                        and a["active"]
                        for a in data["accounts"]
                    )
                    and any(s["id"] == p.get("subjectId") for s in data["subjects"])
                    and any(c["id"] == p.get("classId") for c in data["classes"])
                ):
                    raise HTTPException(422, "Asignación inválida.")
                values = {k: p[k] for k in ("professorId", "subjectId", "classId")}
                if not any(
                    all(a[k] == v for k, v in values.items())
                    for a in data["assignments"]
                ):
                    data["assignments"].append(dict(id=secrets.token_hex(12), **values))
        elif body.action in ("room", "schedule"):
            require("administrador", "supervisor")
            if not any(c["id"] == p.get("classId") for c in data["classes"]):
                raise HTTPException(422, "Curso inválido.")
            if body.action == "room":
                name = str(p.get("name", "")).strip()
                if not name:
                    raise HTTPException(422, "Escribe el nombre del aula.")
                data.setdefault("rooms", []).append(
                    {"id": secrets.token_hex(12), "name": name, "classId": p["classId"]}
                )
            else:
                if (
                    user["role"] == "supervisor"
                    and p.get("subjectId") != user["subjectId"]
                ):
                    raise HTTPException(403, "Asignatura fuera de tu área.")
                if not any(
                    s["id"] == p.get("subjectId") for s in data["subjects"]
                ) or not any(
                    r["id"] == p.get("roomId") and r["classId"] == p["classId"]
                    for r in data.get("rooms", [])
                ):
                    raise HTTPException(422, "Materia o aula inválida.")
                from datetime import time as clock

                try:
                    start, end = (
                        clock.fromisoformat(p["start"]),
                        clock.fromisoformat(p["end"]),
                    )
                    day = int(p["day"])
                    if start >= end or not 0 <= day <= 6:
                        raise ValueError()
                except (KeyError, ValueError, TypeError):
                    raise HTTPException(422, "Horario inválido.")
                item = {
                    k: p[k] for k in ("subjectId", "classId", "roomId", "start", "end")
                }
                data["schedules"] = [
                    s
                    for s in data.get("schedules", [])
                    if not (
                        s["classId"] == p["classId"]
                        and s["subjectId"] == p["subjectId"]
                        and s["day"] == day
                    )
                ]
                data["schedules"].append(
                    dict(id=secrets.token_hex(12), day=day, **item)
                )
        elif body.action == "template":
            require("administrador")
            data["template"] = str(p.get("name", ""))[:200]
        else:
            raise HTTPException(422, "Acción no disponible.")
        conn.execute("UPDATE institution SET data=? WHERE id=1", (json.dumps(data),))
        return {"user": user, "data": scoped(data, user)}
