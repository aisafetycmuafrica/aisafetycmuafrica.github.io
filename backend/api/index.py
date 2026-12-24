# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Expose the FastAPI application to Vercel."""

from app.main import app

__all__ = ["app"]
