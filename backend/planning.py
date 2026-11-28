"""Planeación académica: parciales, semanas y actividades (SQLite, sin auth/tenancy).

El router se monta en ``/api/v1``; la dependencia de API key común la agrega
``main``. La ruta del archivo SQLite se lee de ``request.app.state.db_path`` y
``init_db(path)`` se invoca en el lifespan de la aplicación.
"""

import os
import sqlite3
import uuid
from datetime import UTC, date, datetime, time, timedelta
from enum import Enum
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

from .institution import actor, load, scoped

router = APIRouter(prefix="/api/v1")

MAX_IMPORT = 500


# ------------------------------------------------------------------ esquema --
class TipoActividad(str, Enum):
    leccion = "leccion"
    clase = "clase"
    tarea = "tarea"
    tutoria = "tutoria"
    prueba = "prueba"
    examen = "examen"


class EstadoActividad(str, Enum):
    planificada = "planificada"
    dictada = "dictada"
    reprogramada = "reprogramada"
    cancelada = "cancelada"


class ParcialCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=200)
    fecha_inicio: date
    fecha_fin: date

    @field_validator("nombre")
    @classmethod
    def _nombre_no_vacio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("el nombre no puede estar vacío")
        return v

    @model_validator(mode="after")
    def _rango(self):
        if self.fecha_fin < self.fecha_inicio:
            raise ValueError("fecha_fin no puede ser anterior a fecha_inicio")
        if (self.fecha_fin - self.fecha_inicio).days > 366:
            raise ValueError("el parcial no puede superar 367 días")
        return self


class ParcialOut(BaseModel):
    id: int
    nombre: str
    fecha_inicio: date
    fecha_fin: date


class SemanaOut(BaseModel):
    id: int
    parcial_id: int
    numero: int
    fecha_inicio: date
    fecha_fin: date


class ActividadBase(BaseModel):
    semana_id: int
    curso_id: str = Field(default="", max_length=100)
    profesor_id: str = Field(default="", max_length=100)
    asignatura: str = Field(default="", max_length=200)
    titulo: str = Field(min_length=1, max_length=200)
    descripcion: str = Field(default="", max_length=2000)
    tipo: TipoActividad
    fecha: date
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str = Field(default="", max_length=100)
    estado: EstadoActividad = EstadoActividad.planificada
    tema: str = Field(default="", max_length=200)
    ajuste_inclusion: bool = False
    detalle_inclusion: str = Field(default="", max_length=2000)
    justificacion_atraso: str = Field(default="", max_length=2000)
    fecha_original: date | None = None

    @field_validator("titulo")
    @classmethod
    def _titulo_no_vacio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("el título no puede estar vacío")
        return v

    @model_validator(mode="after")
    def _horas(self):
        error = _error_horas(self.hora_inicio, self.hora_fin)
        if error:
            raise ValueError(error)
        return self


class ActividadCreate(ActividadBase):
    pass


class ActividadUpdate(BaseModel):
    curso_id: str | None = None
    semana_id: int | None = None
    asignatura: str | None = Field(default=None, max_length=200)
    titulo: str | None = Field(default=None, min_length=1, max_length=200)
    descripcion: str | None = Field(default=None, max_length=2000)
    tipo: TipoActividad | None = None
    fecha: date | None = None
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str | None = Field(default=None, max_length=100)
    estado: EstadoActividad | None = None
    tema: str | None = Field(default=None, max_length=200)
    ajuste_inclusion: bool | None = None
    detalle_inclusion: str | None = Field(default=None, max_length=2000)
    justificacion_atraso: str | None = Field(default=None, max_length=2000)
    fecha_original: date | None = None


class ActividadOut(BaseModel):
    curso_id: str = ""
    profesor_id: str = ""
    id: int
    semana_id: int
    asignatura: str = ""
    titulo: str
    descripcion: str
    tipo: TipoActividad
    fecha: date
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str
    estado: EstadoActividad
    tema: str = ""
    ajuste_inclusion: bool = False
    detalle_inclusion: str = ""
    justificacion_atraso: str = ""
    fecha_original: date | None = None
    tiene_evidencia: bool = False


class TemaCreate(BaseModel):
    asignatura: str = Field(default="", max_length=200)
    nombre: str = Field(min_length=1, max_length=200)

    @field_validator("nombre")
    @classmethod
    def _nombre_no_vacio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("el nombre no puede estar vacío")
        return v


class TemaOut(BaseModel):
    asignatura: str = ""
    id: int
    parcial_id: int
    nombre: str


class ImportRequest(BaseModel):
    """Carga masiva: requiere aprobación explícita del profesor."""

    actividades: list[ActividadCreate] = Field(min_length=1, max_length=MAX_IMPORT)
    confirmar: bool = False


# --------------------------------------------------------------- conexión ---
def _migrar_actividades(conn: sqlite3.Connection) -> None:
    cols = {r[1] for r in conn.execute("PRAGMA table_info(actividades)").fetchall()}
    migraciones = [
        ("curso_id", "TEXT NOT NULL DEFAULT ''"),
        ("profesor_id", "TEXT NOT NULL DEFAULT ''"),
        ("asignatura", "TEXT NOT NULL DEFAULT ''"),
        ("tema", "TEXT NOT NULL DEFAULT ''"),
        ("ajuste_inclusion", "INTEGER NOT NULL DEFAULT 0"),
        ("detalle_inclusion", "TEXT NOT NULL DEFAULT ''"),
        ("justificacion_atraso", "TEXT NOT NULL DEFAULT ''"),
        ("fecha_original", "TEXT"),
    ]
    for col, ddl in migraciones:
        if col not in cols:
            conn.execute(f"ALTER TABLE actividades ADD COLUMN {col} {ddl}")
            cols.add(col)


def init_db(path: str) -> None:
    """Crea el esquema SQLite (para el lifespan de la aplicación)."""
    parent = os.path.dirname(os.path.abspath(path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(path)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS parciales (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                fecha_inicio TEXT NOT NULL,
                fecha_fin TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS semanas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                parcial_id INTEGER NOT NULL REFERENCES parciales(id) ON DELETE CASCADE,
                numero INTEGER NOT NULL,
                fecha_inicio TEXT NOT NULL,
                fecha_fin TEXT NOT NULL,
                UNIQUE (parcial_id, numero)
            );
            CREATE TABLE IF NOT EXISTS actividades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                semana_id INTEGER NOT NULL REFERENCES semanas(id) ON DELETE CASCADE,
                asignatura TEXT NOT NULL DEFAULT '',
                titulo TEXT NOT NULL,
                descripcion TEXT NOT NULL DEFAULT '',
                tipo TEXT NOT NULL,
                fecha TEXT NOT NULL,
                hora_inicio TEXT,
                hora_fin TEXT,
                aula TEXT NOT NULL DEFAULT '',
                estado TEXT NOT NULL DEFAULT 'planificada',
                tema TEXT NOT NULL DEFAULT '',
                ajuste_inclusion INTEGER NOT NULL DEFAULT 0,
                detalle_inclusion TEXT NOT NULL DEFAULT '',
                justificacion_atraso TEXT NOT NULL DEFAULT '',
                fecha_original TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_actividades_fecha ON actividades (fecha);
            CREATE TABLE IF NOT EXISTS temas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                parcial_id INTEGER NOT NULL REFERENCES parciales(id) ON DELETE CASCADE,
                nombre TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS evidencias (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                actividad_id INTEGER NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
                descripcion TEXT NOT NULL DEFAULT '',
                nombre_archivo TEXT NOT NULL,
                tipo_archivo TEXT NOT NULL,
                tamano INTEGER NOT NULL,
                archivo_guardado TEXT NOT NULL,
                registrado_en TEXT NOT NULL
            );
            """
        )
        _migrar_actividades(conn)
        if "asignatura" not in {r[1] for r in conn.execute("PRAGMA table_info(temas)")}:
            conn.execute(
                "ALTER TABLE temas ADD COLUMN asignatura TEXT NOT NULL DEFAULT ''"
            )
        conn.commit()
    finally:
        conn.close()


def _db(request: Request) -> sqlite3.Connection:
    conn = sqlite3.connect(request.app.state.db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    _scope_views(conn, request)
    return conn


def _semana(conn: sqlite3.Connection, semana_id: int) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM semanas WHERE id = ?", (semana_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="semana no encontrada")
    return row


def _validar_fecha_en_semana(semana: sqlite3.Row, fecha: date) -> None:
    f = fecha.isoformat()
    if not (semana["fecha_inicio"] <= f <= semana["fecha_fin"]):
        raise HTTPException(
            status_code=422,
            detail="la fecha está fuera del rango de la semana",
        )


def _error_horas(inicio: time | None, fin: time | None) -> str | None:
    if any(h is not None and h.tzinfo is not None for h in (inicio, fin)):
        return "las horas deben ser locales, sin zona horaria"
    if fin is not None and (inicio is None or fin <= inicio):
        return "hora_fin requiere una hora_inicio anterior"
    return None


def _norm_text(value: str | None) -> str:
    return (value or "").strip().casefold()


def _actividad_out(row: sqlite3.Row, conn: sqlite3.Connection | None = None) -> dict:
    data = dict(row)
    data.setdefault("asignatura", "")
    data.setdefault("tema", "")
    data["ajuste_inclusion"] = bool(data.get("ajuste_inclusion", 0))
    data.setdefault("detalle_inclusion", "")
    data.setdefault("justificacion_atraso", "")
    data.setdefault("fecha_original", None)
    if conn is not None:
        cnt = conn.execute(
            "SELECT COUNT(*) FROM visible_evidencias WHERE actividad_id = ?",
            (row["id"],),
        ).fetchone()[0]
        data["tiene_evidencia"] = bool(cnt)
    else:
        data.setdefault("tiene_evidencia", False)
    return data


def _parcial(conn: sqlite3.Connection, parcial_id: int) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM parciales WHERE id = ?", (parcial_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="parcial no encontrado")
    return row


def _registrar_tema(
    conn: sqlite3.Connection,
    parcial_id: int,
    nombre: str | None,
    asignatura: str = "",
    *,
    create: bool = False,
) -> None:
    nombre = (nombre or "").strip()
    if not nombre:
        return
    norm = nombre.casefold()
    existing = conn.execute(
        "SELECT id FROM visible_temas WHERE parcial_id = ? AND LOWER(TRIM(nombre)) = ? AND asignatura = ?",
        (parcial_id, norm, asignatura),
    ).fetchone()
    if existing is not None:
        return
    if not create:
        raise HTTPException(
            422,
            "Selecciona un tema cargado por el supervisor para esta asignatura y parcial.",
        )
    try:
        conn.execute(
            "INSERT INTO temas (parcial_id, nombre, asignatura) VALUES (?, ?, ?)",
            (parcial_id, nombre, asignatura),
        )
    except sqlite3.IntegrityError:
        pass


def _evidence_dir(request: Request) -> Path:
    d = Path(request.app.state.db_path).resolve().parent / "evidencias"
    d.mkdir(parents=True, exist_ok=True)
    return d


# ------------------------------------------------------------- parciales ----
def _crear_semanas(
    conn: sqlite3.Connection, parcial_id: int, inicio: date, fin: date
) -> None:
    numero = 1
    dia = inicio
    while dia <= fin:
        fin_semana = dia + timedelta(days=min(6, (fin - dia).days))
        conn.execute(
            "INSERT INTO semanas (parcial_id, numero, fecha_inicio, fecha_fin)"
            " VALUES (?, ?, ?, ?)",
            (parcial_id, numero, dia.isoformat(), fin_semana.isoformat()),
        )
        if fin_semana == fin:
            break
        numero += 1
        dia = fin_semana + timedelta(days=1)


@router.post("/parciales", response_model=ParcialOut, status_code=201)
def crear_parcial(body: ParcialCreate, request: Request) -> dict:
    actor(request, "supervisor")
    conn = _db(request)
    try:
        with conn:  # transacción: parcial + semanas se crean o se descartan
            cur = conn.execute(
                "INSERT INTO parciales (nombre, fecha_inicio, fecha_fin) VALUES (?, ?, ?)",
                (
                    body.nombre,
                    body.fecha_inicio.isoformat(),
                    body.fecha_fin.isoformat(),
                ),
            )
            _crear_semanas(conn, cur.lastrowid, body.fecha_inicio, body.fecha_fin)
        row = conn.execute(
            "SELECT * FROM parciales WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
        return dict(row)
    finally:
        conn.close()


@router.get("/parciales", response_model=list[ParcialOut])
def listar_parciales(request: Request) -> list[dict]:
    conn = _db(request)
    try:
        rows = conn.execute(
            "SELECT * FROM parciales ORDER BY fecha_inicio, id"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@router.get("/parciales/{parcial_id}", response_model=ParcialOut)
def obtener_parcial(parcial_id: int, request: Request) -> dict:
    conn = _db(request)
    try:
        row = conn.execute(
            "SELECT * FROM parciales WHERE id = ?", (parcial_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="parcial no encontrado")
        return dict(row)
    finally:
        conn.close()


@router.get("/parciales/{parcial_id}/semanas", response_model=list[SemanaOut])
def listar_semanas(parcial_id: int, request: Request) -> list[dict]:
    conn = _db(request)
    try:
        if (
            conn.execute(
                "SELECT 1 FROM parciales WHERE id = ?", (parcial_id,)
            ).fetchone()
            is None
        ):
            raise HTTPException(status_code=404, detail="parcial no encontrado")
        rows = conn.execute(
            "SELECT * FROM semanas WHERE parcial_id = ? ORDER BY numero, id",
            (parcial_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


# ------------------------------------------------------------ actividades ----
@router.post("/actividades", response_model=ActividadOut, status_code=201)
def crear_actividad(body: ActividadCreate, request: Request) -> dict:
    conn = _db(request)
    try:
        with conn:
            _prepare_activity(conn, request, body)
            semana = _semana(conn, body.semana_id)
            _validar_fecha_en_semana(semana, body.fecha)
            cur = conn.execute(
                "INSERT INTO actividades (semana_id, titulo, descripcion, tipo, fecha,"
                " hora_inicio, hora_fin, aula, estado, tema, ajuste_inclusion,"
                " detalle_inclusion, justificacion_atraso, fecha_original, asignatura, curso_id, profesor_id)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    body.semana_id,
                    body.titulo,
                    body.descripcion,
                    body.tipo.value,
                    body.fecha.isoformat(),
                    body.hora_inicio.isoformat() if body.hora_inicio else None,
                    body.hora_fin.isoformat() if body.hora_fin else None,
                    body.aula,
                    body.estado.value,
                    body.tema,
                    int(body.ajuste_inclusion),
                    body.detalle_inclusion,
                    body.justificacion_atraso,
                    body.fecha_original.isoformat() if body.fecha_original else None,
                    body.asignatura,
                    body.curso_id,
                    body.profesor_id,
                ),
            )
            _registrar_tema(conn, semana["parcial_id"], body.tema, body.asignatura)
        row = conn.execute(
            "SELECT * FROM visible_actividades WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
        return _actividad_out(row, conn)
    finally:
        conn.close()


@router.get("/actividades")
def listar_actividades(
    request: Request,
    desde: date | None = None,
    hasta: date | None = None,
    semana_id: Annotated[int | None, Query(ge=1)] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    """Calendario/listado paginado con orden predecible: fecha, hora, id."""
    if desde and hasta and desde > hasta:
        raise HTTPException(
            status_code=422, detail="desde no puede ser posterior a hasta"
        )
    conn = _db(request)
    try:
        sql = "FROM visible_actividades WHERE 1 = 1"
        params: list = []
        if desde:
            sql += " AND fecha >= ?"
            params.append(desde.isoformat())
        if hasta:
            sql += " AND fecha <= ?"
            params.append(hasta.isoformat())
        if semana_id is not None:
            _semana(conn, semana_id)
            sql += " AND semana_id = ?"
            params.append(semana_id)
        total = conn.execute("SELECT COUNT(*) " + sql, params).fetchone()[0]
        rows = conn.execute(
            "SELECT * " + sql + " ORDER BY fecha, hora_inicio, id LIMIT ? OFFSET ?",
            (*params, limit, offset),
        ).fetchall()
        return {
            "items": [_actividad_out(r, conn) for r in rows],
            "total": total,
            "limit": limit,
            "offset": offset,
        }
    finally:
        conn.close()


@router.get("/actividades/{actividad_id}", response_model=ActividadOut)
def obtener_actividad(actividad_id: int, request: Request) -> dict:
    conn = _db(request)
    try:
        row = conn.execute(
            "SELECT * FROM visible_actividades WHERE id = ?", (actividad_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="actividad no encontrada")
        return _actividad_out(row, conn)
    finally:
        conn.close()


@router.put("/actividades/{actividad_id}", response_model=ActividadOut)
def actualizar_actividad(
    actividad_id: int, body: ActividadUpdate, request: Request
) -> dict:
    conn = _db(request)
    try:
        with conn:
            row = conn.execute(
                "SELECT * FROM visible_actividades WHERE id = ?", (actividad_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="actividad no encontrada")
            excluded = body.model_dump(mode="json", exclude_unset=True)
            datos = {
                "semana_id": body.semana_id
                if body.semana_id is not None
                else row["semana_id"],
                "titulo": body.titulo if body.titulo is not None else row["titulo"],
                "descripcion": body.descripcion
                if body.descripcion is not None
                else row["descripcion"],
                "tipo": body.tipo.value if body.tipo is not None else row["tipo"],
                "fecha": body.fecha.isoformat()
                if body.fecha is not None
                else row["fecha"],
                "hora_inicio": excluded.get("hora_inicio", row["hora_inicio"]),
                "hora_fin": excluded.get("hora_fin", row["hora_fin"]),
                "aula": body.aula if body.aula is not None else row["aula"],
                "estado": body.estado.value
                if body.estado is not None
                else row["estado"],
                "tema": body.tema if body.tema is not None else row["tema"],
                "asignatura": body.asignatura
                if body.asignatura is not None
                else row["asignatura"],
                "ajuste_inclusion": int(body.ajuste_inclusion)
                if body.ajuste_inclusion is not None
                else row["ajuste_inclusion"],
                "detalle_inclusion": body.detalle_inclusion
                if body.detalle_inclusion is not None
                else row["detalle_inclusion"],
                "justificacion_atraso": body.justificacion_atraso
                if body.justificacion_atraso is not None
                else row["justificacion_atraso"],
            }
            if "fecha_original" in excluded:
                datos["fecha_original"] = (
                    body.fecha_original.isoformat() if body.fecha_original else None
                )
            else:
                datos["fecha_original"] = row["fecha_original"]
            if body.titulo is not None and not datos["titulo"].strip():
                raise HTTPException(
                    status_code=422, detail="el título no puede estar vacío"
                )
            datos["curso_id"] = (
                body.curso_id if body.curso_id is not None else row["curso_id"]
            )
            try:
                candidate = ActividadCreate(**datos, profesor_id=row["profesor_id"])
            except ValidationError as exc:
                raise HTTPException(422, str(exc)) from exc
            _prepare_activity(conn, request, candidate, existing=True)
            datos.update(
                hora_inicio=candidate.hora_inicio.isoformat()
                if candidate.hora_inicio
                else None,
                hora_fin=candidate.hora_fin.isoformat() if candidate.hora_fin else None,
                aula=candidate.aula,
            )
            semana = _semana(conn, datos["semana_id"])
            _validar_fecha_en_semana(semana, date.fromisoformat(datos["fecha"]))
            error = _error_horas(
                *(
                    time.fromisoformat(datos[k]) if datos[k] else None
                    for k in ("hora_inicio", "hora_fin")
                )
            )
            if error:
                raise HTTPException(status_code=422, detail=error)
            conn.execute(
                "UPDATE actividades SET semana_id = :semana_id, titulo = :titulo,"
                " descripcion = :descripcion, tipo = :tipo, fecha = :fecha,"
                " hora_inicio = :hora_inicio, hora_fin = :hora_fin, aula = :aula,"
                " curso_id = :curso_id, estado = :estado, tema = :tema, asignatura = :asignatura, ajuste_inclusion = :ajuste_inclusion,"
                " detalle_inclusion = :detalle_inclusion,"
                " justificacion_atraso = :justificacion_atraso,"
                " fecha_original = :fecha_original WHERE id = :id",
                {**datos, "id": actividad_id},
            )
            _registrar_tema(
                conn, semana["parcial_id"], datos["tema"], datos["asignatura"]
            )
        actualizada = conn.execute(
            "SELECT * FROM visible_actividades WHERE id = ?", (actividad_id,)
        ).fetchone()
        return _actividad_out(actualizada, conn)
    finally:
        conn.close()


@router.delete("/actividades/{actividad_id}", status_code=204)
def eliminar_actividad(actividad_id: int, request: Request) -> None:
    actor(request, "profesor")
    conn = _db(request)
    try:
        with conn:
            if not conn.execute(
                "SELECT id FROM visible_actividades WHERE id=?", (actividad_id,)
            ).fetchone():
                raise HTTPException(404, "actividad no encontrada")
            cur = conn.execute("DELETE FROM actividades WHERE id = ?", (actividad_id,))
            if cur.rowcount == 0:
                raise HTTPException(status_code=404, detail="actividad no encontrada")
    finally:
        conn.close()


@router.post("/actividades/importar", status_code=201)
def importar_actividades(body: ImportRequest, request: Request) -> dict:
    """Importación explícita por JSON: todo o nada, máximo 500 elementos.

    Sin estrategia de duplicados aún (ambigüedad a documentar más adelante).
    """
    if not body.confirmar:
        raise HTTPException(status_code=422, detail="confirmación requerida")
    conn = _db(request)
    try:
        with conn:  # transacción única: cualquier error revierte todo
            ids = []
            for item in body.actividades:
                _prepare_activity(conn, request, item)
                semana = _semana(conn, item.semana_id)
                _validar_fecha_en_semana(semana, item.fecha)
                cur = conn.execute(
                    "INSERT INTO actividades (semana_id, titulo, descripcion, tipo, fecha,"
                    " hora_inicio, hora_fin, aula, estado, tema, ajuste_inclusion,"
                    " detalle_inclusion, justificacion_atraso, fecha_original, asignatura, curso_id, profesor_id)"
                    " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        item.semana_id,
                        item.titulo,
                        item.descripcion,
                        item.tipo.value,
                        item.fecha.isoformat(),
                        item.hora_inicio.isoformat() if item.hora_inicio else None,
                        item.hora_fin.isoformat() if item.hora_fin else None,
                        item.aula,
                        item.estado.value,
                        item.tema,
                        int(item.ajuste_inclusion),
                        item.detalle_inclusion,
                        item.justificacion_atraso,
                        item.fecha_original.isoformat()
                        if item.fecha_original
                        else None,
                        item.asignatura,
                        item.curso_id,
                        item.profesor_id,
                    ),
                )
                _registrar_tema(conn, semana["parcial_id"], item.tema, item.asignatura)
                ids.append(cur.lastrowid)
        return {"creadas": len(ids), "ids": ids}
    finally:
        conn.close()


# --------------------------------------------------------------- temas -------
_ALLOWED_MIME = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
}

_EXT_TO_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


@router.get("/parciales/{parcial_id}/temas", response_model=list[TemaOut])
def listar_temas(parcial_id: int, request: Request) -> list[dict]:
    conn = _db(request)
    try:
        _parcial(conn, parcial_id)
        rows = conn.execute(
            "SELECT * FROM visible_temas WHERE parcial_id = ? ORDER BY id",
            (parcial_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@router.post("/parciales/{parcial_id}/temas", response_model=TemaOut, status_code=201)
def crear_tema(parcial_id: int, body: TemaCreate, request: Request) -> dict:
    actor(request, "supervisor")
    conn = _db(request)
    try:
        with conn:
            _parcial(conn, parcial_id)
            user = actor(request, "supervisor")
            if user and body.asignatura not in {
                s["name"] for s in scoped(load(conn), user)["subjects"]
            }:
                raise HTTPException(403, "Asignatura fuera de tu área.")
            _registrar_tema(conn, parcial_id, body.nombre, body.asignatura, create=True)
        row = conn.execute(
            "SELECT * FROM visible_temas WHERE parcial_id = ? AND LOWER(TRIM(nombre)) = ? AND asignatura = ?",
            (parcial_id, body.nombre.strip().casefold(), body.asignatura),
        ).fetchone()
        if row is None:
            row = conn.execute(
                "SELECT * FROM visible_temas WHERE parcial_id = ? ORDER BY id DESC LIMIT 1",
                (parcial_id,),
            ).fetchone()
        return dict(row)
    finally:
        conn.close()


@router.get("/parciales/{parcial_id}/temas/resumen")
def resumen_temas(parcial_id: int, request: Request) -> dict:
    conn = _db(request)
    try:
        _parcial(conn, parcial_id)
        topics = conn.execute(
            "SELECT * FROM visible_temas WHERE parcial_id = ? ORDER BY id",
            (parcial_id,),
        ).fetchall()
        acts = conn.execute(
            "SELECT a.* FROM visible_actividades a JOIN semanas s ON a.semana_id = s.id "
            "WHERE s.parcial_id = ?",
            (parcial_id,),
        ).fetchall()
        completados = 0
        for t in topics:
            related = [
                a
                for a in acts
                if _norm_text(a["tema"]) == _norm_text(t["nombre"])
                and a["asignatura"] == t["asignatura"]
            ]
            if not related:
                continue
            no_canceladas = [a for a in related if a["estado"] != "cancelada"]
            if no_canceladas and all(a["estado"] == "dictada" for a in no_canceladas):
                completados += 1
        return {"total": len(topics), "completados": completados}
    finally:
        conn.close()


# ------------------------------------------------------------- evidencias ----
@router.post("/actividades/{actividad_id}/evidencias", status_code=201)
async def crear_evidencia(
    actividad_id: int,
    request: Request,
    archivo: UploadFile = File(...),  # noqa: B008
    descripcion: str = Form(default=""),
) -> dict:
    actor(request, "profesor")
    conn = _db(request)
    try:
        row = conn.execute(
            "SELECT id FROM visible_actividades WHERE id = ?", (actividad_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="actividad no encontrada")
    finally:
        conn.close()

    if descripcion and len(descripcion) > 2000:
        raise HTTPException(status_code=422, detail="descripción demasiado larga")

    content = await archivo.read(5 * 1024 * 1024 + 1)
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="El archivo supera 5 MiB")

    mime = archivo.content_type or ""
    if mime not in _ALLOWED_MIME:
        suffix = Path(archivo.filename or "").suffix.lower()
        mime = _EXT_TO_MIME.get(suffix, mime)
    if mime not in _ALLOWED_MIME:
        raise HTTPException(status_code=415, detail="Tipo de archivo no admitido")

    original_name = Path(archivo.filename or "archivo").name
    if not original_name:
        original_name = "archivo"
    saved_name = f"{uuid.uuid4().hex}{_ALLOWED_MIME[mime]}"

    storage = _evidence_dir(request)
    (storage / saved_name).write_bytes(content)

    registrado_en = datetime.now(UTC).isoformat()
    conn = _db(request)
    try:
        with conn:
            cur = conn.execute(
                "INSERT INTO evidencias (actividad_id, descripcion, nombre_archivo,"
                " tipo_archivo, tamano, archivo_guardado, registrado_en)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    actividad_id,
                    descripcion or "",
                    original_name,
                    mime,
                    len(content),
                    saved_name,
                    registrado_en,
                ),
            )
        row = conn.execute(
            "SELECT id, actividad_id, descripcion, nombre_archivo, tipo_archivo,"
            " tamano, registrado_en FROM visible_evidencias WHERE id = ?",
            (cur.lastrowid,),
        ).fetchone()
        return dict(row)
    finally:
        conn.close()


@router.get("/evidencias")
def listar_evidencias(request: Request, actividad_id: int | None = None) -> list[dict]:
    conn = _db(request)
    try:
        if actividad_id is not None:
            row = conn.execute(
                "SELECT id FROM visible_actividades WHERE id = ?", (actividad_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="actividad no encontrada")
        sql = (
            "SELECT id, actividad_id, descripcion, nombre_archivo, tipo_archivo,"
            " tamano, registrado_en FROM visible_evidencias"
        )
        params: list = []
        if actividad_id is not None:
            sql += " WHERE actividad_id = ?"
            params.append(actividad_id)
        sql += " ORDER BY id"
        rows = conn.execute(sql, params).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@router.get("/evidencias/{evidencia_id}/archivo")
def descargar_evidencia(evidencia_id: int, request: Request) -> Response:
    conn = _db(request)
    try:
        row = conn.execute(
            "SELECT nombre_archivo, tipo_archivo, archivo_guardado FROM visible_evidencias WHERE id = ?",
            (evidencia_id,),
        ).fetchone()
    finally:
        conn.close()
    if row is None:
        raise HTTPException(status_code=404, detail="evidencia no encontrada")
    storage = _evidence_dir(request)
    path = storage / row["archivo_guardado"]
    try:
        resolved = path.resolve()
        storage_resolved = storage.resolve()
        if storage_resolved not in resolved.parents and resolved != storage_resolved:
            raise HTTPException(status_code=404, detail="archivo no disponible")
    except (OSError, RuntimeError):
        raise HTTPException(status_code=404, detail="archivo no disponible")
    if not path.is_file():
        raise HTTPException(status_code=404, detail="archivo no disponible")
    content = path.read_bytes()
    safe_name = Path(row["nombre_archivo"]).name.replace('"', "")
    return Response(
        content=content,
        media_type=row["tipo_archivo"],
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
    )


# ---------------------------------------------------------- reporte parcial ---
def _reporte_parcial(parcial_id: int, request: Request) -> dict:
    conn = _db(request)
    try:
        _parcial(conn, parcial_id)
        topics = conn.execute(
            "SELECT * FROM visible_temas WHERE parcial_id = ? ORDER BY id",
            (parcial_id,),
        ).fetchall()
        acts = conn.execute(
            "SELECT a.* FROM visible_actividades a JOIN semanas s ON a.semana_id = s.id "
            "WHERE s.parcial_id = ? ORDER BY a.id",
            (parcial_id,),
        ).fetchall()
        ev_rows = conn.execute(
            "SELECT e.actividad_id, COUNT(*) FROM visible_evidencias e "
            "JOIN visible_actividades a ON a.id = e.actividad_id "
            "JOIN semanas s ON s.id = a.semana_id "
            "WHERE s.parcial_id = ? GROUP BY e.actividad_id",
            (parcial_id,),
        ).fetchall()
        ev_counts = {r[0]: r[1] for r in ev_rows}

        topic_by_norm = {}
        for t in topics:
            topic_by_norm.setdefault((t["asignatura"], _norm_text(t["nombre"])), t)

        grouped: dict[int, list] = {t["id"]: [] for t in topics}
        ungrouped: list = []
        for a in acts:
            t = topic_by_norm.get((a["asignatura"], _norm_text(a["tema"])))
            if t is not None:
                grouped[t["id"]].append(a)
            else:
                ungrouped.append(a)

        temas_out = []
        total_doc = 0
        total_undoc = 0
        total_acts = 0
        for t in topics:
            acts_t = grouped[t["id"]]
            doc = 0
            undoc = 0
            act_list = []
            for a in acts_t:
                has_ev = ev_counts.get(a["id"], 0) > 0
                if has_ev:
                    doc += 1
                else:
                    undoc += 1
                total_acts += 1
                act_list.append(
                    {
                        "id": a["id"],
                        "titulo": a["titulo"],
                        "estado": a["estado"],
                        "tiene_evidencia": has_ev,
                        "ajuste_inclusion": bool(a["ajuste_inclusion"]),
                        "detalle_inclusion": a["detalle_inclusion"],
                    }
                )
            total_doc += doc
            total_undoc += undoc
            temas_out.append(
                {
                    "id": t["id"],
                    "nombre": t["nombre"],
                    "tema": t["nombre"],
                    "total_actividades": len(acts_t),
                    "documentadas": doc,
                    "no_documentadas": undoc,
                    "ajustes_inclusion": sum(
                        bool(a["ajuste_inclusion"]) for a in acts_t
                    ),
                    "actividades": act_list,
                }
            )
        if ungrouped:
            doc = 0
            undoc = 0
            act_list = []
            for a in ungrouped:
                has_ev = ev_counts.get(a["id"], 0) > 0
                if has_ev:
                    doc += 1
                else:
                    undoc += 1
                total_acts += 1
                act_list.append(
                    {
                        "id": a["id"],
                        "titulo": a["titulo"],
                        "estado": a["estado"],
                        "tiene_evidencia": has_ev,
                        "ajuste_inclusion": bool(a["ajuste_inclusion"]),
                        "detalle_inclusion": a["detalle_inclusion"],
                    }
                )
            total_doc += doc
            total_undoc += undoc
            temas_out.append(
                {
                    "id": None,
                    "nombre": "Sin tema",
                    "tema": "Sin tema",
                    "total_actividades": len(ungrouped),
                    "documentadas": doc,
                    "no_documentadas": undoc,
                    "ajustes_inclusion": sum(
                        bool(a["ajuste_inclusion"]) for a in ungrouped
                    ),
                    "actividades": act_list,
                }
            )
        return {
            "parcial_id": parcial_id,
            "temas": temas_out,
            "total_temas": len(topics),
            "total_actividades": total_acts,
            "total_ajustes_inclusion": sum(bool(a["ajuste_inclusion"]) for a in acts),
            "documentadas": total_doc,
            "no_documentadas": total_undoc,
            "total_documentadas": total_doc,
            "total_no_documentadas": total_undoc,
        }
    finally:
        conn.close()


@router.get("/parciales/{parcial_id}/reporte")
@router.post("/parciales/{parcial_id}/reporte")
def reporte_parcial(parcial_id: int, request: Request) -> dict:
    return _reporte_parcial(parcial_id, request)


@router.get("/parciales/{parcial_id}/temas/reporte")
@router.post("/parciales/{parcial_id}/temas/reporte")
def reporte_parcial_temas(parcial_id: int, request: Request) -> dict:
    return _reporte_parcial(parcial_id, request)


@router.get("/reportes/parcial/{parcial_id}")
@router.post("/reportes/parcial/{parcial_id}")
def reporte_parcial_alias(parcial_id: int, request: Request) -> dict:
    return _reporte_parcial(parcial_id, request)


def _scope_views(conn, request):
    """Vistas de lectura por conexión: todos los listados, reportes y evidencias comparten alcance."""
    user = actor(request)
    allowed_subjects, allowed_pairs = set(), set()
    if user:
        data = load(conn)
        scoped_data = scoped(data, user)
        allowed_subjects = {s["name"] for s in scoped_data["subjects"]}
        names = {s["id"]: s["name"] for s in data["subjects"]}
        allowed_pairs = {
            (names[a["subjectId"]], a["classId"]) for a in scoped_data["assignments"]
        }

    def visible(professor, subject, course):
        if not user or user["role"] == "administrador":
            return 1
        if user["role"] == "supervisor":
            return int(subject in allowed_subjects)
        return int(professor == user["id"] and (subject, course) in allowed_pairs)

    def topic_visible(subject):
        return int(
            not user or user["role"] == "administrador" or subject in allowed_subjects
        )

    filters = request.query_params

    def matches(professor, subject, course, topic):
        return int(
            all(
                not filters.get(k) or filters[k] == v
                for k, v in [
                    ("profesor_id", professor),
                    ("asignatura", subject),
                    ("curso_id", course),
                    ("tema", topic),
                ]
            )
        )

    def topic_matches(subject, topic):
        return int(
            all(
                not filters.get(k) or filters[k] == v
                for k, v in [("asignatura", subject), ("tema", topic)]
            )
        )

    conn.create_function("activity_visible", 3, visible)
    conn.create_function("topic_visible", 1, topic_visible)
    conn.create_function("report_matches", 4, matches)
    conn.create_function("topic_matches", 2, topic_matches)
    conn.execute(
        "CREATE TEMP VIEW visible_actividades AS SELECT * FROM main.actividades WHERE activity_visible(profesor_id,asignatura,curso_id) AND report_matches(profesor_id,asignatura,curso_id,tema)"
    )
    conn.execute(
        "CREATE TEMP VIEW visible_temas AS SELECT * FROM main.temas WHERE topic_visible(asignatura) AND topic_matches(asignatura,nombre)"
    )
    conn.execute(
        "CREATE TEMP VIEW visible_evidencias AS SELECT * FROM main.evidencias WHERE actividad_id IN (SELECT id FROM visible_actividades)"
    )


def _prepare_activity(conn, request, body, existing=False):
    user = actor(request, "profesor")
    if not user:
        return
    data = scoped(load(conn), user)
    subject = next((s for s in data["subjects"] if s["name"] == body.asignatura), None)
    assignments = [
        a for a in data["assignments"] if subject and a["subjectId"] == subject["id"]
    ]
    if not body.curso_id and len({a["classId"] for a in assignments}) == 1:
        body.curso_id = assignments[0]["classId"]
    if not subject or not any(a["classId"] == body.curso_id for a in assignments):
        raise HTTPException(403, "Selecciona una materia y curso asignados.")
    if not body.tema.strip():
        raise HTTPException(422, "Selecciona un tema del catálogo del supervisor.")
    schedule = next(
        (
            s
            for s in data["schedules"]
            if s["classId"] == body.curso_id
            and s["subjectId"] == subject["id"]
            and s["day"] == body.fecha.weekday()
        ),
        None,
    )
    if not schedule:
        raise HTTPException(
            422,
            "No existe horario para esta materia, curso y día. Solicita su registro al supervisor.",
        )
    room = next(
        (
            r
            for r in data["rooms"]
            if r["id"] == schedule["roomId"] and r["classId"] == body.curso_id
        ),
        None,
    )
    if not room:
        raise HTTPException(422, "El horario no tiene un aula válida.")
    body.profesor_id = user["id"]
    body.hora_inicio = time.fromisoformat(schedule["start"])
    body.hora_fin = time.fromisoformat(schedule["end"])
    if body.aula and not any(
        r["name"] == body.aula and r["classId"] == body.curso_id for r in data["rooms"]
    ):
        raise HTTPException(422, "El aula no pertenece al curso seleccionado.")
    body.aula = body.aula or room["name"]
    if not existing:
        body.estado = EstadoActividad.planificada
