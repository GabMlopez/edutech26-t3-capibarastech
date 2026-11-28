from io import BytesIO

import pytest
from docx import Document
from openpyxl import Workbook

from backend.documents import DocumentError, parse_document

HEADER = ("titulo", "descripcion", "tipo", "fecha", "hora_inicio", "hora_fin", "aula")
VALID = ("Fracciones", "", "Lección", "2026-03-03", "09:00", "", "A1")


@pytest.mark.parametrize("extension", ["docx", "xlsx"])
def test_real_document(extension):
    out = BytesIO()
    if extension == "xlsx":
        doc = Workbook()
        for row in (HEADER, VALID, (*VALID[:2], "=1+1", *VALID[3:])):
            doc.active.append(row)
    else:
        doc = Document()
        table = doc.add_table(rows=0, cols=7)
        for row in (HEADER, VALID, (*VALID[:2], "inválido", *VALID[3:])):
            for cell, value in zip(table.add_row().cells, row):
                cell.text = value
    doc.save(out)
    result = parse_document(f"plan.{extension}", out.getvalue())
    assert result["format"] == extension
    assert len(result["activities"]) == 1
    assert result["activities"][0]["tipo"] == "leccion"
    assert result["activities"][0]["fecha"] == "2026-03-03"
    assert result["errors"][0]["row"] == 3


def test_bad_file():
    with pytest.raises(DocumentError):
        parse_document("plan.xlsx", b"bad file")
