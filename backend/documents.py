"""Vista previa de una plantilla académica OOXML, sin persistencia."""

from datetime import date, datetime, time
from io import BytesIO
from pathlib import Path
from unicodedata import combining, normalize
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from defusedxml.ElementTree import fromstring
from docx import Document
from openpyxl import load_workbook

COLUMNS = ("titulo", "descripcion", "tipo", "fecha", "hora_inicio", "hora_fin", "aula")
MAX_ROWS = 500
MAX_EXPANDED = 24 * 1024**2
TYPES = {"clase", "tarea", "leccion", "prueba", "examen", "tutoria"}


class DocumentError(ValueError):
    pass


def _normalized(value):
    return "".join(
        c for c in normalize("NFD", str(value).strip().casefold()) if not combining(c)
    )


def _preflight(data, extension):
    with ZipFile(BytesIO(data)) as archive:
        entries = archive.infolist()
        names = {entry.filename for entry in entries}
        if (
            not entries
            or len(entries) > 256
            or len(names) != len(entries)
            or sum(entry.file_size for entry in entries) > MAX_EXPANDED
            or any(
                entry.compress_type not in {ZIP_STORED, ZIP_DEFLATED}
                or entry.flag_bits & 1
                for entry in entries
            )
        ):
            raise DocumentError("Contenedor Office no admitido")
        required = "xl/workbook.xml" if extension == "xlsx" else "word/document.xml"
        if not {"[Content_Types].xml", required} <= names:
            raise DocumentError("El contenido no coincide con la extensión del archivo")
        total = 0
        for entry in entries:
            with archive.open(entry) as member:
                raw = member.read(MAX_EXPANDED - total + 1)
            total += len(raw)
            if total > MAX_EXPANDED:
                raise DocumentError("El archivo excede el límite descomprimido")
            # Todas las partes que los lectores pueden interpretar como XML deben
            # excluir DTD y entidades. XML Office normal usa estas extensiones;
            # también analizamos partes no estándar que parecen XML.
            name = entry.filename.lower()
            if (
                name.endswith((".xml", ".rels", ".vml"))
                or raw.lstrip().startswith(b"<")
                or raw.startswith((b"\xef\xbb\xbf", b"\xff\xfe", b"\xfe\xff"))
            ):
                fromstring(
                    raw, forbid_dtd=True, forbid_entities=True, forbid_external=True
                )


def _xlsx(data):
    workbook = load_workbook(
        BytesIO(data), read_only=True, data_only=False, keep_links=False
    )
    try:
        sheet = workbook.worksheets[0]
        sheet.reset_dimensions()
        for cells in sheet.iter_rows(max_col=len(COLUMNS) + 1):
            yield (
                [cell.value for cell in cells],
                {i for i, cell in enumerate(cells) if cell.data_type == "f"},
            )
    finally:
        workbook.close()


def _docx(data):
    table = Document(BytesIO(data)).tables[0]
    if len(table.columns) != len(COLUMNS):
        raise DocumentError("La primera tabla debe tener siete columnas")
    for row in table.rows:
        yield [cell.text for cell in row.cells], set()


def _value(field, value):
    if field == "fecha":
        if isinstance(value, datetime):
            if value.time() != time.min:
                raise ValueError("La fecha no debe incluir hora")
            value = value.date()
        if not isinstance(value, date):
            text = str(value).strip()
            value = date.fromisoformat(text)
            if value.isoformat() != text:
                raise ValueError("Usa el formato AAAA-MM-DD")
        return value.isoformat()
    if field.startswith("hora_"):
        if value is None or not str(value).strip():
            return None
        if not isinstance(value, time):
            value = time.fromisoformat(str(value).strip())
        if value.tzinfo is not None:
            raise ValueError("Usa hora local sin zona horaria")
        return value.isoformat()
    text = "" if value is None else str(value).strip()
    if field == "tipo":
        text = _normalized(text)
        if text not in TYPES:
            raise ValueError("Tipo de actividad inválido")
    limit = {"titulo": 200, "descripcion": 2000, "aula": 100, "tipo": 20}[field]
    if len(text) > limit or (field == "titulo" and not text):
        raise ValueError(f"Longitud inválida (máximo {limit})")
    return text


def parse_document(filename: str, content: bytes) -> dict:
    extension = Path(filename).suffix.lower().lstrip(".")
    if extension not in {"xlsx", "docx"}:
        raise DocumentError("La plantilla debe ser .xlsx o .docx")
    activities, errors = [], []
    try:
        _preflight(content, extension)
        rows = _xlsx(content) if extension == "xlsx" else _docx(content)
        try:
            header, formulas = next(rows)
            if (
                formulas
                or tuple(map(_normalized, header[:7])) != COLUMNS
                or any(header[7:])
            ):
                raise DocumentError(
                    "Encabezados inválidos; usa la plantilla de siete columnas"
                )
            for number, (values, formulas) in enumerate(rows, start=2):
                if number > MAX_ROWS + 1:
                    raise DocumentError(
                        f"Máximo {MAX_ROWS} filas después del encabezado"
                    )
                if not any(
                    value is not None and str(value).strip() for value in values
                ):
                    continue
                if len(values) < 7 or any(values[7:]):
                    errors.append(
                        {
                            "row": number,
                            "field": "fila",
                            "message": "Se esperan siete columnas",
                        }
                    )
                    continue
                record = {}
                for i, (field, value) in enumerate(zip(COLUMNS, values)):
                    try:
                        if i in formulas:
                            raise ValueError("No se admiten fórmulas")
                        record[field] = _value(field, value)
                    except (TypeError, ValueError):
                        errors.append(
                            {
                                "row": number,
                                "field": field,
                                "message": "Valor inválido o fórmula no admitida",
                            }
                        )
                if len(record) == len(COLUMNS):
                    start, end = record["hora_inicio"], record["hora_fin"]
                    if end and (not start or end <= start):
                        errors.append(
                            {
                                "row": number,
                                "field": "hora_fin",
                                "message": "Debe ser posterior a hora_inicio",
                            }
                        )
                    else:
                        activities.append(record)
        finally:
            rows.close()
    except DocumentError:
        raise
    except Exception as exc:
        # Los lectores OOXML pueden lanzar varias excepciones por archivos incompletos.
        raise DocumentError("No se pudo leer la plantilla Office") from exc
    return {"format": extension, "activities": activities, "errors": errors}
