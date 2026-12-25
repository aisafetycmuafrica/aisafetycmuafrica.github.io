# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Slug normalization and collision handling."""

import re
import unicodedata
from collections.abc import Iterable

MAX_SLUG_LENGTH = 160


def slugify(value: str) -> str:
    """Normalize text into a bounded lowercase ASCII kebab-case slug."""
    normalized = unicodedata.normalize("NFKD", value)
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug[:MAX_SLUG_LENGTH].rstrip("-") or "item"


def unique_slug(value: str, existing_slugs: Iterable[str]) -> str:
    """Append the first available numeric suffix to a colliding slug."""
    base_slug = slugify(value)
    existing = {slug.casefold() for slug in existing_slugs}
    if base_slug.casefold() not in existing:
        return base_slug

    suffix = 2
    while True:
        suffix_text = f"-{suffix}"
        prefix = base_slug[: MAX_SLUG_LENGTH - len(suffix_text)].rstrip("-")
        candidate = f"{prefix}{suffix_text}"
        if candidate.casefold() not in existing:
            return candidate
        suffix += 1
