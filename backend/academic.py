"""Borradores curriculares revisables; ninguna vista previa escribe datos."""

import json
import os
import re
import unicodedata
from datetime import date
from urllib.error import URLError
from urllib.request import Request as URLRequest
from urllib.request import urlopen

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from .institution import actor, load, scoped
from .planning import (
    _crear_semanas,
    _db,
    _parcial,
    _registrar_tema,
    _reporte_parcial,
    resumen_temas,
)

router = APIRouter(prefix="/api/v1/academico")


def norm(text):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", text.casefold())
        if unicodedata.category(c) != "Mn"
    )


class Draft(BaseModel):
    prompt: str = Field(min_length=3, max_length=4000)
    parcial_id: int
    asignatura: str = ""


@router.post("/actividad/borrador")
def activity_draft(body: Draft, request: Request):
    user = actor(request, "profesor")
    if not user:
        raise HTTPException(401, "Inicia sesión como profesor.")
    conn = _db(request)
    try:
        data = scoped(load(conn), user)
        matches = [s for s in data["subjects"] if norm(s["name"]) in norm(body.prompt)]
        subject = (
            matches[0]
            if len(matches) == 1
            else next(
                (s for s in data["subjects"] if s["name"] == body.asignatura), None
            )
        )
        if not subject:
            raise HTTPException(
                422,
                "Indica una de tus asignaturas en la instrucción o selecciónala primero.",
            )
        topics = conn.execute(
            "SELECT * FROM visible_temas WHERE parcial_id=? AND asignatura=?",
            (body.parcial_id, subject["name"]),
        ).fetchall()
        matches = [t for t in topics if norm(t["nombre"]) in norm(body.prompt)]
        if len(matches) != 1:
            raise HTTPException(
                422,
                "Menciona exactamente un tema del catálogo del supervisor para este parcial.",
            )
        topic = matches[0]["nombre"]
        kind = next(
            (
                label
                for word, label in [
                    ("examen", "Examen"),
                    ("prueba", "Prueba"),
                    ("leccion", "Lección"),
                    ("tutoria", "Tutoría"),
                    ("tarea", "Deber"),
                    ("deber", "Deber"),
                ]
                if word in norm(body.prompt)
            ),
            "Clase",
        )
        title = re.search(
            r"(?:t[ií]tulo|nombre(?: de la actividad)?)\s*[:=]\s*([^.;\n]+)",
            body.prompt,
            re.IGNORECASE,
        )
        return {
            "asignatura": subject["name"],
            "subjectId": subject["id"],
            "tema": topic,
            "titulo": title.group(1).strip()[:200]
            if title
            else f"{kind}: {topic}"[:200],
            "tipo": kind,
            "descripcion": body.prompt[:2000],
            "aplicado": False,
        }
    finally:
        conn.close()


class SyllabusProposal(BaseModel):
    asignatura: str = Field(min_length=1, max_length=200)
    nombre: str = Field(min_length=1, max_length=200)
    fecha_inicio: date
    fecha_fin: date
    temas: list[str] = Field(min_length=1, max_length=500)
    confirmar: bool = False


def allowed_subject(conn, request, subject):
    user = actor(request, "supervisor")
    if user and subject not in {
        s["name"] for s in scoped(load(conn), user)["subjects"]
    }:
        raise HTTPException(403, "La asignatura no pertenece a tu área.")


@router.post("/silabo/confirmar", status_code=201)
def confirm_syllabus(body: SyllabusProposal, request: Request):
    conn = _db(request)
    try:
        allowed_subject(conn, request, body.asignatura)
        if not body.confirmar:
            raise HTTPException(422, "Revisa la propuesta y confirma la importación.")
        if not 0 <= (body.fecha_fin - body.fecha_inicio).days <= 366:
            raise HTTPException(422, "Rango de fechas inválido.")
        topics = list(dict.fromkeys(t.strip() for t in body.temas if t.strip()))
        if not topics or any(len(t) > 200 for t in topics):
            raise HTTPException(
                422, "Cada tema debe contener entre 1 y 200 caracteres."
            )
        with conn:
            partial = conn.execute(
                "SELECT id FROM parciales WHERE nombre=? AND fecha_inicio=? AND fecha_fin=?",
                (
                    body.nombre,
                    body.fecha_inicio.isoformat(),
                    body.fecha_fin.isoformat(),
                ),
            ).fetchone()
            if partial:
                pid = partial["id"]
            else:
                pid = conn.execute(
                    "INSERT INTO parciales(nombre,fecha_inicio,fecha_fin) VALUES(?,?,?)",
                    (
                        body.nombre,
                        body.fecha_inicio.isoformat(),
                        body.fecha_fin.isoformat(),
                    ),
                ).lastrowid
                _crear_semanas(conn, pid, body.fecha_inicio, body.fecha_fin)
            for topic in topics:
                _registrar_tema(conn, pid, topic, body.asignatura, create=True)
        return {"parcial_id": pid, "temas": len(topics)}
    finally:
        conn.close()


class TextProposal(BaseModel):
    texto: str = Field(min_length=10, max_length=50000)
    asignatura: str


@router.post("/silabo/vista-previa")
def syllabus_preview(body: TextProposal, request: Request):
    conn = _db(request)
    try:
        allowed_subject(conn, request, body.asignatura)
    finally:
        conn.close()
    url = os.getenv("PLADIN_N8N_SILABO_URL", "")
    if url:
        from urllib.parse import urlsplit

        parsed = urlsplit(url)
        if parsed.scheme not in ("http", "https") or (
            parsed.scheme == "http"
            and parsed.hostname not in ("localhost", "127.0.0.1")
        ):
            raise HTTPException(503, "Configura un webhook seguro para el sílabo.")
        try:
            payload = json.dumps(
                {
                    "texto": body.texto,
                    "asignatura": body.asignatura,
                    "instruccion": "Extrae nombre del parcial, fecha_inicio, fecha_fin (ISO) y temas (lista de nombres). Devuelve solo JSON. No guardes cambios.",
                }
            ).encode()
            req = URLRequest(
                url,
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "X-Pladin-Webhook-Key": os.getenv("PLADIN_N8N_WORKFLOW_KEY", ""),
                },
            )
            with urlopen(req, timeout=45) as res:
                raw = json.loads(res.read(200000))
            proposal = SyllabusProposal(
                **{**raw, "asignatura": body.asignatura, "confirmar": False}
            )
            return {
                **proposal.model_dump(mode="json"),
                "fuente": "n8n",
                "aplicado": False,
            }
        except (URLError, ValueError, TypeError) as exc:
            raise HTTPException(
                502,
                "No se pudo analizar la planificación con IA. Puedes completar la propuesta manualmente.",
            ) from exc
    # Extracción de documentos estructurados sin inventar contenido curricular.
    dates = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", body.texto)
    title = re.search(r"parcial\s*[^\n.;]*", body.texto, re.IGNORECASE)
    topics = [
        re.sub(
            r"^(?:tema\s*\d*\s*[:.)-]?|[-•]|\d+[.)])\s*",
            "",
            line.strip(),
            flags=re.IGNORECASE,
        )
        for line in body.texto.splitlines()
        if re.match(r"^\s*(?:tema\s*\d*\s*[:.)-]|[-•]|\d+[.)])", line, re.IGNORECASE)
    ]
    return {
        "asignatura": body.asignatura,
        "nombre": title.group(0)[:200] if title else "",
        "fecha_inicio": dates[0] if dates else "",
        "fecha_fin": dates[1] if len(dates) > 1 else "",
        "temas": topics,
        "fuente": "extracción estructurada; revisar campos",
        "aplicado": False,
    }


@router.get("/reporte/{parcial_id}")
def academic_report(parcial_id: int, request: Request):
    actor(request, "supervisor", "profesor")
    conn = _db(request)
    try:
        period = dict(_parcial(conn, parcial_id))
    finally:
        conn.close()
    return {
        "parcial": period,
        "filtros": dict(request.query_params),
        "avance": resumen_temas(parcial_id, request),
        "detalle": _reporte_parcial(parcial_id, request),
        "documentos": [
            "PCA",
            "PCI",
            "Planificación didáctica de aula",
            "Adaptaciones curriculares individuales",
            "Informe técnico",
            "Propuesta de resolución",
        ],
        "campos_por_completar": [
            "Datos informativos institucionales",
            "Objetivos educativos",
            "Destrezas con criterios de desempeño",
            "Estrategias metodológicas",
            "Indicadores de evaluación",
            "Recursos",
            "Bibliografía",
            "Responsables y firmas",
        ],
        "nota": "Borrador de apoyo. Validar formato y contenido institucional antes de presentar. Las resoluciones distritales requieren elaboración y aprobación de la autoridad competente.",
    }


@router.post("/silabo/documento")
async def syllabus_document(request: Request):
    actor(request, "supervisor")
    from io import BytesIO
    from pathlib import Path

    from fastapi.concurrency import run_in_threadpool
    from starlette.datastructures import UploadFile

    from .documents import _preflight

    async with request.form(max_files=1, max_fields=1) as form:
        upload = form.get("file")
        if not isinstance(upload, UploadFile):
            raise HTTPException(422, "Adjunta la planificación.")
        content = await upload.read(5 * 1024 * 1024 + 1)
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(413, "Máximo 5 MiB.")
        suffix = Path(upload.filename or "").suffix.lower()
        subject = str(form.get("asignatura", ""))

    def extract():
        try:
            if suffix == ".txt":
                return content.decode("utf-8-sig")
            if suffix not in (".docx", ".xlsx"):
                raise HTTPException(415, "Usa .txt, .docx o .xlsx.")
            _preflight(content, suffix[1:])
            if suffix == ".docx":
                from docx import Document

                doc = Document(BytesIO(content))
                return "\n".join(
                    [p.text for p in doc.paragraphs]
                    + [
                        " | ".join(c.text for c in r.cells)
                        for t in doc.tables
                        for r in t.rows
                    ]
                )
            from openpyxl import load_workbook

            wb = load_workbook(BytesIO(content), read_only=True, data_only=True)
            try:
                return "\n".join(
                    " | ".join(str(v) if v is not None else "" for v in row)
                    for row in wb.active.iter_rows(values_only=True)
                )[:50000]
            finally:
                wb.close()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                422, "No se pudo leer el documento; verifica su formato."
            ) from exc

    text = await run_in_threadpool(extract)
    return await run_in_threadpool(
        syllabus_preview, TextProposal(texto=text[:50000], asignatura=subject), request
    )


class WeeklyDraft(BaseModel):
    parcial_id: int
    asignatura: str
    curso_id: str
    tema: str
    desde: date
    hasta: date


@router.post("/planificar")
def weekly_draft(body: WeeklyDraft, request: Request):
    user = actor(request, "profesor")
    if not user:
        raise HTTPException(401, "Inicia sesión como profesor.")
    conn = _db(request)
    try:
        period = _parcial(conn, body.parcial_id)
        if (
            not period["fecha_inicio"]
            <= body.desde.isoformat()
            <= body.hasta.isoformat()
            <= period["fecha_fin"]
        ):
            raise HTTPException(
                422, "Las fechas deben estar dentro del parcial seleccionado."
            )
        data = scoped(load(conn), user)
        subject = next(
            (s for s in data["subjects"] if s["name"] == body.asignatura), None
        )
        if not subject or not any(
            a["subjectId"] == subject["id"] and a["classId"] == body.curso_id
            for a in data["assignments"]
        ):
            raise HTTPException(403, "Materia y curso no asignados.")
        if not conn.execute(
            "SELECT id FROM visible_temas WHERE parcial_id=? AND asignatura=? AND nombre=?",
            (body.parcial_id, body.asignatura, body.tema),
        ).fetchone():
            raise HTTPException(422, "Selecciona un tema del supervisor.")
        from datetime import timedelta

        activities = []
        for offset in range((body.hasta - body.desde).days + 1):
            day = body.desde + timedelta(days=offset)
            schedule = next(
                (
                    s
                    for s in data["schedules"]
                    if s["subjectId"] == subject["id"]
                    and s["classId"] == body.curso_id
                    and s["day"] == day.weekday()
                ),
                None,
            )
            if not schedule:
                continue
            room = next(
                (r for r in data["rooms"] if r["id"] == schedule["roomId"]), None
            )
            activities.append(
                {
                    "titulo": f"Clase: {body.tema}"[:200],
                    "descripcion": f"Desarrollo y práctica de {body.tema}. Revisar objetivos, recursos y evaluación antes de guardar.",
                    "tipo": "clase",
                    "fecha": day.isoformat(),
                    "hora_inicio": schedule["start"],
                    "hora_fin": schedule["end"],
                    "aula": room["name"] if room else "",
                    "tema": body.tema,
                }
            )
        if not activities:
            raise HTTPException(
                422, "No hay horarios del curso en el rango seleccionado."
            )
        url = os.getenv("PLADIN_N8N_GENERAR_URL", "")
        source = "plantilla curricular"
        if url:
            try:
                req = URLRequest(
                    url,
                    data=json.dumps(
                        {
                            **body.model_dump(mode="json"),
                            "horarios": activities,
                            "hora_inicio": activities[0]["hora_inicio"],
                            "hora_fin": activities[0]["hora_fin"],
                        }
                    ).encode(),
                    headers={
                        "Content-Type": "application/json",
                        "X-Pladin-Webhook-Key": os.getenv(
                            "PLADIN_N8N_WORKFLOW_KEY", ""
                        ),
                    },
                )
                with urlopen(req, timeout=45) as res:
                    generated = json.loads(res.read(500000))
                proposed = generated.get("actividades", [])
                if not proposed or generated.get("aplicado") is not False:
                    raise ValueError("propuesta inválida")
                by_date = {a["fecha"]: a for a in activities}
                activities = [
                    {
                        **by_date[a["fecha"]],
                        **{k: a[k] for k in ("titulo", "descripcion", "tipo")},
                        "tema": body.tema,
                    }
                    for a in proposed
                ]
                source = "n8n"
            except (URLError, ValueError, KeyError, TypeError) as exc:
                raise HTTPException(
                    502,
                    "No se pudo generar una propuesta válida con IA. Revisa la integración.",
                ) from exc
        return {
            "aplicado": False,
            "decision": "propuesta",
            "actividades": activities,
            "fuente": source,
        }
    finally:
        conn.close()


class ReportDocument(BaseModel):
    tipo: str
    campos: dict[str, str] = Field(default_factory=dict)


@router.post("/reporte/{parcial_id}/documento")
def report_document(parcial_id: int, body: ReportDocument, request: Request):
    actor(request, "supervisor")
    report = academic_report(parcial_id, request)
    if (
        body.tipo not in report["documentos"]
        or len(body.campos) > 20
        or any(len(k) > 100 or len(v) > 5000 for k, v in body.campos.items())
    ):
        raise HTTPException(422, "Tipo de documento o campos inválidos.")
    from io import BytesIO

    from docx import Document
    from docx.shared import Pt
    from fastapi.responses import Response

    doc = Document()
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(11)
    doc.add_heading(body.tipo, 0)
    doc.add_paragraph("Borrador para revisión institucional")
    doc.add_heading("Datos informativos", 1)
    doc.add_paragraph(
        f"Parcial: {report['parcial']['nombre']}\nPeriodo: {report['parcial']['fecha_inicio']} a {report['parcial']['fecha_fin']}"
    )
    doc.add_paragraph(
        "Filtros: " + ", ".join(f"{k}: {v}" for k, v in report["filtros"].items())
    )
    for label in report["campos_por_completar"]:
        doc.add_heading(label, 2)
        doc.add_paragraph(
            body.campos.get(label, "").strip()
            or "Pendiente de completar y validar por la institución."
        )
    doc.add_heading("Control de cumplimiento del sílabo", 1)
    doc.add_paragraph(
        f"{report['avance']['completados']}/{report['avance']['total']} temas completados"
    )
    table = doc.add_table(rows=1, cols=3)
    table.style = "Light Shading Accent 1"
    for cell, value in zip(
        table.rows[0].cells, ["Tema", "Actividades", "Con evidencia"], strict=True
    ):
        cell.text = value
    for topic in report["detalle"]["temas"]:
        cells = table.add_row().cells
        for cell, value in zip(
            cells,
            [
                topic["nombre"],
                str(topic["total_actividades"]),
                str(topic["documentadas"]),
            ],
            strict=True,
        ):
            cell.text = value
        if body.tipo == "Adaptaciones curriculares individuales":
            for a in topic["actividades"]:
                if a["detalle_inclusion"]:
                    doc.add_paragraph(f"{a['titulo']}: {a['detalle_inclusion']}")
    if body.tipo in ("Informe técnico", "Propuesta de resolución"):
        doc.add_heading("Validación distrital", 1)
        doc.add_paragraph(
            "Completar antecedentes, fundamento normativo, análisis técnico y aprobación de la autoridad competente. Este sistema no emite resoluciones."
        )
    doc.add_paragraph(report["nota"])
    buffer = BytesIO()
    doc.save(buffer)
    return Response(
        buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": 'attachment; filename="reporte-curricular.docx"'
        },
    )
