import os
from contextlib import asynccontextmanager
from pathlib import Path
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request, Security
from fastapi.concurrency import run_in_threadpool
from fastapi.security import APIKeyHeader
from starlette.datastructures import UploadFile

from .academic import router as academic_router
from .automation import init_automation
from .automation import router as automation_router
from .documents import DocumentError, parse_document
from .institution import identity, init_institution
from .institution import router as institution_router
from .planning import init_db, router

MAX_FILE = 5 * 1024**2
key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def create_app(
    *, db_path: str | Path | None = None, api_key: str | None = None
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        key = api_key if api_key is not None else os.getenv("PLADIN_API_KEY", "")
        if not key or not key.strip():
            raise RuntimeError("Configura PLADIN_API_KEY antes de iniciar el backend")
        app.state.api_key = key.encode()
        app.state.db_path = db_path or os.getenv(
            "PLADIN_DB_PATH", "data/pladin.sqlite3"
        )
        await run_in_threadpool(init_db, app.state.db_path)
        await run_in_threadpool(init_automation, app.state.db_path)
        await run_in_threadpool(init_institution, app.state.db_path)
        yield

    app = FastAPI(
        title="Pladin API",
        version="0.1.0",
        lifespan=lifespan,
        max_body_size=MAX_FILE + 64 * 1024,
    )

    async def require_key(
        request: Request, key: Annotated[str | None, Security(key_header)]
    ):
        if key is None or not compare_digest(key.encode(), request.app.state.api_key):
            raise HTTPException(status_code=401, detail="Clave de servicio inválida")

    @app.middleware("http")
    async def browser_identity(request: Request, call_next):
        from fastapi.responses import JSONResponse

        request.state.user = None
        path = request.url.path
        if (
            request.headers.get("X-Pladin-Browser") == "1"
            or request.headers.get("Authorization")
        ) and path != "/api/v1/institucion/login":
            try:
                request.state.user = identity(request)
                if request.state.user["provisional"] and path != "/api/v1/institucion":
                    raise HTTPException(
                        403, "Cambia primero tu contraseña provisional."
                    )
                if (
                    "/automatizacion/whatsapp" in path
                    or path.endswith("/automatizacion/feriados")
                    and request.method != "GET"
                ):
                    raise HTTPException(403, "Operación reservada al servicio interno.")
            except HTTPException as exc:
                return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
        return await call_next(request)

    app.include_router(academic_router, dependencies=[Depends(require_key)])
    app.include_router(institution_router, dependencies=[Depends(require_key)])
    app.include_router(router, dependencies=[Depends(require_key)])
    app.include_router(automation_router, dependencies=[Depends(require_key)])

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post(
        "/api/v1/documentos/vista-previa",
        dependencies=[Depends(require_key)],
        openapi_extra={
            "requestBody": {
                "required": True,
                "content": {
                    "multipart/form-data": {
                        "schema": {
                            "type": "object",
                            "required": ["file"],
                            "properties": {
                                "file": {"type": "string", "format": "binary"}
                            },
                        }
                    }
                },
            }
        },
    )
    async def preview(request: Request) -> dict:
        async with request.form(max_files=1, max_fields=0) as form:
            upload = form.get("file")
            if not isinstance(upload, UploadFile):
                raise HTTPException(422, "Adjunta un archivo en el campo file")
            filename = upload.filename or ""
            if Path(filename).suffix.lower() not in {".xlsx", ".docx"}:
                raise HTTPException(415, "Solo se admiten archivos .xlsx y .docx")
            content = await upload.read(MAX_FILE + 1)
            if len(content) > MAX_FILE:
                raise HTTPException(413, "El archivo supera 5 MiB")
        try:
            return await run_in_threadpool(parse_document, filename, content)
        except DocumentError as exc:
            raise HTTPException(422, str(exc)) from exc

    return app


app = create_app()
