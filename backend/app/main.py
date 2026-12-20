# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""FastAPI application bootstrap."""

import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    """Report application and database health."""

    status: str
    db: str


def create_app() -> FastAPI:
    """Create the API and configure its database and allowed origins."""
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL must be set")

    app = FastAPI(title="ASICA API")
    app.state.engine = create_engine(database_url, pool_pre_ping=True)
    origins = os.environ.get(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            origin.strip() for origin in origins.split(",") if origin.strip()
        ],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse | JSONResponse:
        """Check that the API can execute a query against the database."""
        try:
            with app.state.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError:
            logger.exception("Database health check failed")
            return JSONResponse(
                status_code=503,
                content={
                    "error": {
                        "code": "service_unavailable",
                        "message": "Database unavailable",
                        "details": None,
                    }
                },
            )
        return HealthResponse(status="ok", db="ok")

    return app


app = create_app()
