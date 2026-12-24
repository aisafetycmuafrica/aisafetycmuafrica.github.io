# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for slug normalization and collision handling."""

from app.services.slug import slugify, unique_slug


def test_slugify_normalizes_unicode_and_punctuation() -> None:
    assert slugify("Crème brûlée: AI Safety!") == "creme-brulee-ai-safety"


def test_slugify_returns_fallback_when_unicode_has_no_ascii_form() -> None:
    assert slugify("你好") == "item"


def test_unique_slug_skips_existing_numeric_suffixes_case_insensitively() -> None:
    assert unique_slug("AI Safety", ["ai-safety", "AI-SAFETY-2"]) == "ai-safety-3"


def test_unique_slug_stays_within_column_length() -> None:
    value = "a" * 170
    assert len(slugify(value)) == 160
    assert len(unique_slug(value, ["a" * 160])) == 160
