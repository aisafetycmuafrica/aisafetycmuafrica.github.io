# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""FastAPI application bootstrap."""

import logging
from http import HTTPStatus

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import auth, media, organization, users
from app.core.config import Settings
from app.core.db import engine

logger = logging.getLogger(__name__)

HTTP_ERROR_CODES = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    422: "validation_error",
    429: "rate_limited",
    500: "internal_error",
    503: "service_unavailable",
}


class HealthResponse(BaseModel):
    """Report application and database health."""

    status: str
    db: str


def error_response(
    status_code: int,
    code: str,
    message: str,
    details: list[dict[str, object]] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    """Return the shared JSON error envelope."""
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "details": details}},
        headers=headers,
    )


def create_app() -> FastAPI:
    """Create the API and configure its database and allowed origins."""
    settings = Settings()
    app = FastAPI(title="ASICA API")
    app.state.settings = settings
    app.state.engine = engine
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        """Convert HTTP errors, including unknown routes, to the API envelope."""
        code = HTTP_ERROR_CODES.get(exc.status_code, "http_error")
        if exc.status_code >= 500:
            message = "Internal server error"
        elif isinstance(exc.detail, str):
            message = exc.detail
        else:
            try:
                message = HTTPStatus(exc.status_code).phrase
            except ValueError:
                message = "HTTP error"
        return error_response(exc.status_code, code, message, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        """Return validation fields without echoing submitted values."""
        details = [
            {"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
            for error in exc.errors()
        ]
        return error_response(
            422, "validation_error", "Request validation failed", details
        )

    @app.exception_handler(Exception)
    async def unexpected_error_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        """Log unexpected failures without exposing internal details."""
        logger.exception("Unhandled API error", exc_info=exc)
        return error_response(500, "internal_error", "Internal server error")

    router = APIRouter(prefix="/api/v1")

    @router.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse | JSONResponse:
        """Check that the API can execute a query against the database."""
        try:
            with app.state.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError:
            logger.exception("Database health check failed")
            return error_response(503, "service_unavailable", "Database unavailable")
        return HealthResponse(status="ok", db="ok")

    app.include_router(router)
    app.include_router(auth.router, prefix="/api/v1")
    app.include_router(users.router, prefix="/api/v1")
    app.include_router(media.router, prefix="/api/v1")
    app.include_router(organization.router, prefix="/api/v1")
    return app


app = create_app()
