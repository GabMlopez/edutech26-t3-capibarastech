import json
import os
import sqlite3
from collections import Counter
from contextlib import closing
from datetime import date, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
from urllib.request import Request as OutboundRequest
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator

from .planning import _db

router = APIRouter(prefix="/api/v1/automatizacion", tags=["automatizacion"])
TZ = ZoneInfo("America/Guayaquil")


def today():
    return datetime.now(TZ).date()


class Periodo(BaseModel):
    desde: date | None = None
    hasta: date | None = None

    @model_validator(mode="after")
    def validar(self):
        if (self.desde is None) != (self.hasta is None):
            raise ValueError("indica ambas fechas o ninguna")
        if self.desde and self.hasta and not 0 <= (self.hasta - self.desde).days <= 366:
            raise ValueError("rango de fechas inválido")
        return self

    def fechas(self):
        inicio = today()
        return (self.desde or inicio).isoformat(), (
            self.hasta or (inicio + timedelta(days=6))
        ).isoformat()


class Chat(Periodo):
    model_config = ConfigDict(str_strip_whitespace=True)
    mensaje: str = Field(min_length=1, max_length=200)
    historial: list[dict] = Field(default_factory=list, max_length=10)


class Feriado(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    fecha: date
    nombre: str = Field(min_length=1, max_length=120)


class Replan(BaseModel):
    parcial_id: int = Field(gt=0)
    fecha_no_laborable: date
    feriados: list[date] = Field(default_factory=list, max_length=100)


class ContactoWhatsApp(BaseModel):
    parcial_id: int = Field(gt=0)
    rol: Literal["docente", "supervisor"]
    telefono: str = Field(pattern=r"^\+[1-9][0-9]{7,14}$")
    consentimiento: bool = Field(strict=True)


class ReservaWhatsApp(BaseModel):
    fecha: date
    telefono: str = Field(pattern=r"^\+[1-9][0-9]{7,14}$")


def _contactos_whatsapp():
    try:
        data = json.loads(os.getenv("PLADIN_WHATSAPP_CONTACTS", "[]"))
        if not isinstance(data, list) or len(data) > 200:
            raise ValueError("lista inválida")
        return [
            c
            for item in data
            if (c := ContactoWhatsApp.model_validate(item)).consentimiento
        ]
    except ValueError as exc:
        raise HTTPException(
            503, "Contactos WhatsApp no configurados correctamente"
        ) from exc


def _envio_whatsapp():
    return os.getenv("PLADIN_WHATSAPP_ENABLED", "false") == "true"


def init_automation(path):
    with closing(sqlite3.connect(path)) as conn, conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS feriados (fecha TEXT PRIMARY KEY, nombre TEXT NOT NULL)"
        )
        # Curated national calendar: insert only; never overwrite a teacher's edits.
        calendario = json.loads(
            Path(__file__)
            .with_name("feriados_ec_2026_2029.json")
            .read_text(encoding="utf-8")
        )
        conn.executemany(
            "INSERT OR IGNORE INTO feriados (fecha, nombre) VALUES (?, ?)",
            calendario["holidays"],
        )

        conn.execute(
            "CREATE TABLE IF NOT EXISTS whatsapp_reservas (fecha TEXT NOT NULL, destinatario TEXT NOT NULL, PRIMARY KEY(fecha, destinatario))"
        )


@router.get("/whatsapp/contexto")
def contexto_whatsapp(request: Request):
    data = alertas(request)
    return {**data, "habilitado": _envio_whatsapp(), "contactos": _contactos_whatsapp()}


@router.post("/whatsapp/reservar")
def reservar_whatsapp(body: ReservaWhatsApp, request: Request):
    permitido = (
        _envio_whatsapp()
        and body.fecha == today()
        and any(c.telefono == body.telefono for c in _contactos_whatsapp())
    )
    if not permitido:
        return {"reservado": False}
    destinatario = sha256(body.telefono.encode()).hexdigest()
    with closing(_db(request)) as conn, conn:
        reserved = (
            conn.execute(
                "INSERT OR IGNORE INTO whatsapp_reservas VALUES (?, ?)",
                (body.fecha.isoformat(), destinatario),
            ).rowcount
            == 1
        )
    return {"reservado": reserved}


@router.get("/feriados")
def listar_feriados(request: Request, desde: date, hasta: date):
    if not 0 <= (hasta - desde).days <= 366:
        raise HTTPException(422, "rango de feriados inválido")
    with closing(_db(request)) as conn:
        rows = conn.execute(
            "SELECT fecha, nombre FROM feriados WHERE fecha BETWEEN ? AND ? ORDER BY fecha",
            (desde.isoformat(), hasta.isoformat()),
        ).fetchall()
    return {"items": [dict(row) for row in rows]}


@router.post("/feriados", status_code=201)
def guardar_feriado(body: Feriado, request: Request):
    with closing(_db(request)) as conn, conn:
        conn.execute(
            "INSERT INTO feriados VALUES (?, ?) ON CONFLICT(fecha) DO UPDATE SET nombre=excluded.nombre",
            (body.fecha.isoformat(), body.nombre),
        )
    return body


@router.get("/alertas")
def alertas(request: Request, fecha: date | None = None):
    ahora = fecha or today()
    if not date.min < ahora <= date.max - timedelta(days=7):
        raise HTTPException(422, "fecha fuera del rango de alertas")
    ayer, hoy, manana, d3, d7 = [
        (ahora + timedelta(days=n)).isoformat() for n in (-1, 0, 1, 3, 7)
    ]
    with closing(_db(request)) as conn:
        items = [
            {
                "tipo": "feriado",
                **dict(r),
                "dias": (date.fromisoformat(r["fecha"]) - ahora).days,
            }
            for r in conn.execute(
                "SELECT * FROM feriados WHERE fecha IN (?, ?) ORDER BY fecha", (d3, d7)
            )
        ]
        rows = conn.execute(
            "SELECT a.id,a.titulo,a.fecha,a.hora_inicio,s.parcial_id FROM visible_actividades a JOIN semanas s ON a.semana_id=s.id WHERE a.estado IN ('planificada','reprogramada') AND a.fecha IN (?,?,?) ORDER BY a.fecha,a.id LIMIT 501",
            (ayer, hoy, manana),
        ).fetchall()
    items.extend(
        {"tipo": "atraso" if r["fecha"] < hoy else "recordatorio", **dict(r)}
        for r in rows[:500]
    )
    return {"fecha": hoy, "items": items, "truncado": len(rows) > 500}


@router.post("/replanificar/contexto")
def contexto_replanificacion(body: Replan, request: Request):
    dia = body.fecha_no_laborable.isoformat()
    with closing(_db(request)) as conn:
        conn.execute("BEGIN")
        parcial = conn.execute(
            "SELECT * FROM parciales WHERE id=?", (body.parcial_id,)
        ).fetchone()
        if parcial is None:
            raise HTTPException(404, "parcial no encontrado")
        if not parcial["fecha_inicio"] <= dia <= parcial["fecha_fin"]:
            raise HTTPException(422, "fecha fuera del parcial")
        semanas = conn.execute(
            "SELECT * FROM semanas WHERE parcial_id=?", (body.parcial_id,)
        ).fetchall()
        filas = conn.execute(
            "SELECT a.id,a.fecha,a.titulo,a.estado,a.curso_id,a.asignatura FROM visible_actividades a JOIN semanas s ON a.semana_id=s.id WHERE s.parcial_id=? AND a.fecha=? AND a.estado IN ('planificada','reprogramada') ORDER BY a.hora_inicio,a.id LIMIT 501",
            (body.parcial_id, dia),
        ).fetchall()
        ocupados = {
            r["fecha"]
            for r in conn.execute(
                "SELECT DISTINCT a.fecha FROM visible_actividades a JOIN semanas s ON a.semana_id=s.id WHERE s.parcial_id=? AND a.estado != 'cancelada'",
                (body.parcial_id,),
            )
        }
        bloqueados = {
            r["fecha"]
            for r in conn.execute(
                "SELECT fecha FROM feriados WHERE fecha BETWEEN ? AND ?",
                (dia, parcial["fecha_fin"]),
            )
        }
    bloqueados.update(x.isoformat() for x in body.feriados)
    return {
        "parcial_id": body.parcial_id,
        "fecha_no_laborable": dia,
        "fecha_fin": parcial["fecha_fin"],
        "semanas": [dict(s) for s in semanas],
        "candidatas": [dict(row) for row in filas[:500]],
        "ocupados": sorted(ocupados),
        "bloqueados": sorted(bloqueados),
        "truncado": len(filas) > 500,
    }


@router.post("/replanificar")
def replanificar(body: Replan, request: Request):
    # Compatibilidad con consumidores antiguos; n8n usa solo el contexto.
    contexto = contexto_replanificacion(body, request)
    semanas = contexto["semanas"]
    filas = contexto["candidatas"]
    bloqueados = set(contexto["bloqueados"]) | set(contexto["ocupados"])
    fin = date.fromisoformat(contexto["fecha_fin"])
    dias = (
        body.fecha_no_laborable + timedelta(days=i)
        for i in range(1, (fin - body.fecha_no_laborable).days + 1)
    )
    libres = [
        d.isoformat()
        for d in dias
        if d.weekday() < 5 and d.isoformat() not in bloqueados
    ]
    propuestas, sin_cupo = [], []
    for row in filas:
        if getattr(request.state, "user", None):
            from .institution import load, scoped

            with closing(_db(request)) as conn:
                data = scoped(load(conn), request.state.user)
            subject = next(
                (s for s in data["subjects"] if s["name"] == row["asignatura"]), None
            )
            days = {
                s["day"]
                for s in data["schedules"]
                if subject
                and s["subjectId"] == subject["id"]
                and s["classId"] == row["curso_id"]
            }
            destino = next(
                (d for d in libres if date.fromisoformat(d).weekday() in days), None
            )
        else:
            destino = next(iter(libres), None)
        if destino:
            libres.remove(destino)
        if destino is None:
            sin_cupo.append(row["id"])
        else:
            semana = next(
                s["id"]
                for s in semanas
                if s["fecha_inicio"] <= destino <= s["fecha_fin"]
            )
            propuestas.append(
                {
                    "id": row["id"],
                    "titulo": row["titulo"],
                    "fecha_propuesta": destino,
                    "semana_id": semana,
                }
            )
    return {
        "propuestas": propuestas,
        "sin_cupo": sin_cupo,
        "truncado": contexto["truncado"],
        "aplicado": False,
    }


@router.post("/reporte")
def reporte(body: Periodo, request: Request):
    desde, hasta = body.fechas()
    with closing(_db(request)) as conn:
        estados = Counter(
            dict(
                conn.execute(
                    "SELECT estado, COUNT(*) FROM visible_actividades WHERE fecha BETWEEN ? AND ? GROUP BY estado",
                    (desde, hasta),
                )
            )
        )
    total = estados.total()
    vigentes = total - estados["cancelada"]
    return {
        "desde": desde,
        "hasta": hasta,
        "total": total,
        "por_estado": dict(estados),
        "porcentaje_dictadas": round(100 * estados["dictada"] / vigentes, 2)
        if vigentes
        else None,
    }


@router.post("/chatbot")
def chatbot(body: Chat, request: Request):
    mensaje = body.mensaje.casefold()
    if any(t in mensaje for t in ("justific", "atraso", "replan", "reorganiz")):
        return {
            "intencion": "navegacion",
            "respuesta": "Para justificar una actividad abre Agenda semanal, selecciona la actividad y pulsa Justificar atraso. Para reorganizar por una eventualidad abre Asistente y replanificación, elige Replanificación, fecha y justificación. Revisa la propuesta antes de confirmar.",
            "sugerencias": ["Ver agenda", "Replanificar actividades"],
            "destino": {"url": "/profesor/asistente", "label": "Abrir replanificación"},
        }
    if mensaje.startswith("plan:") and body.mensaje[5:].strip():
        tema = body.mensaje[5:].strip()
        return {
            "intencion": "plan",
            "respuesta": f"Borrador por plantilla para {tema}. No se ha guardado.",
            "borrador": [
                {"tipo": tipo, "titulo": f"{prefijo} {tema}"[:200]}
                for tipo, prefijo in [
                    ("clase", "Introducción a"),
                    ("tarea", "Práctica sobre"),
                    ("leccion", "Repaso de"),
                ]
            ],
        }
    if any(t in mensaje for t in ("calendario", "agenda", "actividades")):
        desde, hasta = body.fechas()
        with closing(_db(request)) as conn:
            rows = conn.execute(
                "SELECT titulo,tipo,fecha,hora_inicio,estado FROM visible_actividades WHERE fecha BETWEEN ? AND ? ORDER BY fecha,hora_inicio,id LIMIT 21",
                (desde, hasta),
            ).fetchall()
        return {
            "intencion": "calendario",
            "respuesta": f"Actividades del {desde} al {hasta}.",
            "actividades": [dict(r) for r in rows[:20]],
            "truncado": len(rows) > 20,
        }
    chat_url = os.getenv("PLADIN_N8N_CHAT_URL", "")
    if chat_url:
        parts = urlsplit(chat_url)
        local = parts.scheme == "http" and parts.hostname in {"n8n", "127.0.0.1", "localhost"}
        if not parts.hostname or parts.username or parts.password or parts.fragment or not (local or parts.scheme == "https"):
            raise HTTPException(503, "Integración de chatbot n8n no configurada")
        chat_payload = body.model_dump(mode="json")
        session_token = request.headers.get("Authorization", "")
        if getattr(request.state, "user", None) and session_token.startswith("Bearer "):
            chat_payload["session_token"] = session_token.removeprefix("Bearer ")
        outbound = OutboundRequest(
            chat_url,
            data=json.dumps(chat_payload).encode(),
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "X-Pladin-Webhook-Key": os.getenv("PLADIN_N8N_REPLAN_KEY", ""),
            },
            method="POST",
        )
        try:
            with build_opener(NoRedirect()).open(outbound, timeout=40) as response:
                result = json.loads(response.read(256_000))
                if response.status != 200 or not isinstance(result, dict):
                    raise ValueError("respuesta n8n inválida")
                return result
        except (HTTPError, URLError, TimeoutError, ValueError, json.JSONDecodeError) as exc:
            raise HTTPException(502, "El asistente de n8n no pudo responder. Revisa Ollama y sus flujos.") from exc
    return {"intencion": "ayuda", "respuesta": "Escribe «calendario» o «Plan: tema»."}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


@router.post("/replanificar/propuesta")
def solicitar_propuesta(body: Replan, request: Request):
    """Entrada para el servidor del frontend. Nunca entrega la clave del webhook."""
    if getattr(request.state, "user", None):
        proposal = replanificar(body, request)
        return {
            **proposal,
            "decision": "confirmacion_requerida"
            if proposal["propuestas"]
            else "sin_cambios",
            "fecha_original": body.fecha_no_laborable.isoformat(),
            "siguiente_paso": "Revisa las fechas propuestas y confirma para guardar.",
            "fuente": "calendario institucional",
        }
    url = os.getenv("PLADIN_N8N_REPLAN_URL", "")
    key = os.getenv("PLADIN_N8N_REPLAN_KEY", "")
    parts = urlsplit(url)
    local = parts.scheme == "http" and parts.hostname in {
        "127.0.0.1",
        "localhost",
        "::1",
    }
    if (
        not key
        or not parts.hostname
        or parts.username
        or parts.password
        or parts.fragment
        or not (local or parts.scheme == "https")
    ):
        raise HTTPException(503, "Integración de replanificación n8n no configurada")
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Pladin-Webhook-Key": key,
    }
    outbound = OutboundRequest(
        url, data=body.model_dump_json().encode(), headers=headers, method="POST"
    )
    opener = build_opener(NoRedirect())
    try:
        try:
            response = opener.open(outbound, timeout=25)
        except HTTPError as exc:
            response = exc
        with response:
            code = response.getcode()
            if code not in {200, 404, 422}:
                raise HTTPException(502, "n8n no pudo procesar la replanificación")
            limit = 512_000
            raw = response.read(limit + 1)
            if len(raw) > limit:
                raise ValueError("respuesta demasiado grande")
            data = json.loads(raw)
            if not isinstance(data, dict) or (
                code == 200
                and (
                    data.get("aplicado") is not False
                    or not isinstance(data.get("propuestas"), list)
                )
            ):
                raise ValueError("respuesta de n8n inválida")
    except (TimeoutError, URLError, OSError, ValueError) as exc:
        raise HTTPException(502, "n8n no devolvió una respuesta válida") from exc
    return JSONResponse(data, status_code=code)


class CambioReplanificacion(BaseModel):
    actividad_id: int = Field(gt=0)
    semana_id: int = Field(gt=0)
    fecha: date


class ConfirmarReplanificacion(Replan):
    cambios: list[CambioReplanificacion] = Field(min_length=1, max_length=500)
    confirmar: bool = False
    justificacion: str | None = Field(default=None, max_length=2000)
    motivo: str | None = Field(default=None, max_length=2000)
    justificacion_atraso: str | None = Field(default=None, max_length=2000)


@router.post("/replanificar/aplicar")
def aplicar_replanificacion(body: ConfirmarReplanificacion, request: Request):
    from .institution import actor

    actor(request, "profesor")
    if not body.confirmar:
        raise HTTPException(status_code=422, detail="confirmación requerida")
    origen = body.fecha_no_laborable.isoformat()
    reason = next(
        (
            value.strip()
            for value in (body.justificacion, body.motivo, body.justificacion_atraso)
            if value and value.strip()
        ),
        "",
    )
    with closing(_db(request)) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        es_feriado = conn.execute(
            "SELECT 1 FROM feriados WHERE fecha=?", (origen,)
        ).fetchone()
        if not es_feriado and not reason:
            raise HTTPException(
                422, "justificación requerida para eventualidad fuera del calendario"
            )
        ids, destinos = set(), set()
        for change in body.cambios:
            day = change.fecha.isoformat()
            target = conn.execute(
                "SELECT * FROM semanas WHERE id=? AND parcial_id=?",
                (change.semana_id, body.parcial_id),
            ).fetchone()
            activity = conn.execute(
                "SELECT a.id, a.fecha FROM visible_actividades a JOIN semanas s ON s.id=a.semana_id WHERE a.id=? AND a.fecha=? AND s.parcial_id=? AND a.estado IN (?,?)",
                (
                    change.actividad_id,
                    origen,
                    body.parcial_id,
                    "planificada",
                    "reprogramada",
                ),
            ).fetchone()
            occupied = conn.execute(
                "SELECT 1 FROM visible_actividades a JOIN semanas s ON s.id=a.semana_id WHERE a.fecha=? AND s.parcial_id=? AND a.estado!=?",
                (day, body.parcial_id, "cancelada"),
            ).fetchone()
            holiday = conn.execute(
                "SELECT 1 FROM feriados WHERE fecha=?", (day,)
            ).fetchone()
            if (
                not activity
                or not target
                or not target["fecha_inicio"] <= day <= target["fecha_fin"]
                or day <= origen
                or change.fecha.weekday() >= 5
                or holiday
                or change.fecha in body.feriados
                or occupied
                or change.actividad_id in ids
                or day in destinos
            ):
                raise HTTPException(
                    409,
                    "El calendario cambió o el destino no está disponible. Genera otra propuesta.",
                )
            ids.add(change.actividad_id)
            destinos.add(day)
        original_dates = {}
        for change in body.cambios:
            act = conn.execute(
                "SELECT fecha FROM visible_actividades WHERE id=?",
                (change.actividad_id,),
            ).fetchone()
            original_dates[change.actividad_id] = act["fecha"] if act else origen
        for change in body.cambios:
            if getattr(request.state, "user", None):
                from .planning import ActividadCreate, _prepare_activity

                stored = dict(
                    conn.execute(
                        "SELECT * FROM visible_actividades WHERE id=?",
                        (change.actividad_id,),
                    ).fetchone()
                )
                stored.update(fecha=change.fecha, semana_id=change.semana_id)
                candidate = ActividadCreate(**stored)
                _prepare_activity(conn, request, candidate, existing=True)
                conn.execute(
                    "UPDATE actividades SET hora_inicio=?, hora_fin=?, aula=? WHERE id=?",
                    (
                        candidate.hora_inicio.isoformat(),
                        candidate.hora_fin.isoformat(),
                        candidate.aula,
                        change.actividad_id,
                    ),
                )
            conn.execute(
                "UPDATE actividades SET semana_id=?, fecha=?, estado=?,"
                " fecha_original=COALESCE(fecha_original, ?),"
                " justificacion_atraso=CASE WHEN ? <> '' THEN ? ELSE justificacion_atraso END"
                " WHERE id=?",
                (
                    change.semana_id,
                    change.fecha.isoformat(),
                    "reprogramada",
                    original_dates[change.actividad_id],
                    reason,
                    reason,
                    change.actividad_id,
                ),
            )
    return {"aplicado": True, "actualizadas": len(ids)}
