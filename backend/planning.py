"""Planeación académica: parciales, semanas y actividades (SQLite, sin auth/tenancy).

El router se monta en ``/api/v1``; la dependencia de API key común la agrega
``main``. La ruta del archivo SQLite se lee de ``request.app.state.db_path`` y
``init_db(path)`` se invoca en el lifespan de la aplicación.
"""

import os
import sqlite3
from datetime import date, time, timedelta
from enum import Enum
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field, field_validator, model_validator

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
    titulo: str = Field(min_length=1, max_length=200)
    descripcion: str = Field(default="", max_length=2000)
    tipo: TipoActividad
    fecha: date
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str = Field(default="", max_length=100)
    estado: EstadoActividad = EstadoActividad.planificada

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
    semana_id: int | None = None
    titulo: str | None = Field(default=None, min_length=1, max_length=200)
    descripcion: str | None = Field(default=None, max_length=2000)
    tipo: TipoActividad | None = None
    fecha: date | None = None
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str | None = Field(default=None, max_length=100)
    estado: EstadoActividad | None = None


class ActividadOut(BaseModel):
    id: int
    semana_id: int
    titulo: str
    descripcion: str
    tipo: TipoActividad
    fecha: date
    hora_inicio: time | None = None
    hora_fin: time | None = None
    aula: str
    estado: EstadoActividad


class ImportRequest(BaseModel):
    """Carga masiva. El payload JSON explícito con la lista completa es la
    confirmación; ``confirmar: false`` rechaza la importación. Estrategia de
    duplicados sin definir (documentar más adelante)."""

    actividades: list[ActividadCreate] = Field(min_length=1, max_length=MAX_IMPORT)
    confirmar: bool | None = None


# --------------------------------------------------------------- conexión ---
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
                titulo TEXT NOT NULL,
                descripcion TEXT NOT NULL DEFAULT '',
                tipo TEXT NOT NULL,
                fecha TEXT NOT NULL,
                hora_inicio TEXT,
                hora_fin TEXT,
                aula TEXT NOT NULL DEFAULT '',
                estado TEXT NOT NULL DEFAULT 'planificada'
            );
            CREATE INDEX IF NOT EXISTS idx_actividades_fecha ON actividades (fecha);
            """
        )
        conn.commit()
    finally:
        conn.close()


def _db(request: Request) -> sqlite3.Connection:
    conn = sqlite3.connect(request.app.state.db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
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


def _actividad_out(row: sqlite3.Row) -> dict:
    return dict(row)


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
            semana = _semana(conn, body.semana_id)
            _validar_fecha_en_semana(semana, body.fecha)
            cur = conn.execute(
                "INSERT INTO actividades (semana_id, titulo, descripcion, tipo, fecha,"
                " hora_inicio, hora_fin, aula, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
                ),
            )
        row = conn.execute(
            "SELECT * FROM actividades WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
        return _actividad_out(row)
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
        sql = "FROM actividades WHERE 1 = 1"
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
            "items": [dict(r) for r in rows],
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
            "SELECT * FROM actividades WHERE id = ?", (actividad_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="actividad no encontrada")
        return _actividad_out(row)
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
                "SELECT * FROM actividades WHERE id = ?", (actividad_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="actividad no encontrada")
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
                "hora_inicio": body.model_dump(mode="json", exclude_unset=True).get(
                    "hora_inicio", row["hora_inicio"]
                ),
                "hora_fin": body.model_dump(mode="json", exclude_unset=True).get(
                    "hora_fin", row["hora_fin"]
                ),
                "aula": body.aula if body.aula is not None else row["aula"],
                "estado": body.estado.value
                if body.estado is not None
                else row["estado"],
            }
            if body.titulo is not None and not datos["titulo"].strip():
                raise HTTPException(
                    status_code=422, detail="el título no puede estar vacío"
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
                " estado = :estado WHERE id = :id",
                {**datos, "id": actividad_id},
            )
        actualizada = conn.execute(
            "SELECT * FROM actividades WHERE id = ?", (actividad_id,)
        ).fetchone()
        return _actividad_out(actualizada)
    finally:
        conn.close()


@router.delete("/actividades/{actividad_id}", status_code=204)
def eliminar_actividad(actividad_id: int, request: Request) -> None:
    conn = _db(request)
    try:
        with conn:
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
    if body.confirmar is False:
        raise HTTPException(status_code=422, detail="confirmación requerida")
    conn = _db(request)
    try:
        with conn:  # transacción única: cualquier error revierte todo
            ids = []
            for item in body.actividades:
                semana = _semana(conn, item.semana_id)
                _validar_fecha_en_semana(semana, item.fecha)
                cur = conn.execute(
                    "INSERT INTO actividades (semana_id, titulo, descripcion, tipo, fecha,"
                    " hora_inicio, hora_fin, aula, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
                    ),
                )
                ids.append(cur.lastrowid)
        return {"creadas": len(ids), "ids": ids}
    finally:
        conn.close()
