# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for private staging and public media operations."""

from unittest.mock import Mock

import pytest
from fastapi import HTTPException
from pydantic import SecretStr

from app.core.config import Settings
from app.services import r2


def test_r2_uses_distinct_staging_and_public_buckets(monkeypatch) -> None:
    client = Mock()
    monkeypatch.setattr(r2, "create_client", lambda *args: client)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://unused",
        r2_account_id="account",
        r2_access_key_id=SecretStr("access"),
        r2_secret_access_key=SecretStr("secret"),
        r2_bucket="public",
        r2_staging_bucket="private",
        r2_public_base_url="https://media.example.test/",
    )
    service = r2.R2Service(settings)
    service.presign_put("uploads/key.png", "image/png")
    client.generate_presigned_url.assert_called_once_with(
        "put_object",
        Params={
            "Bucket": "private",
            "Key": "uploads/key.png",
            "ContentType": "image/png",
        },
        ExpiresIn=300,
    )
    service.head("uploads/key.png")
    client.head_object.assert_called_once_with(Bucket="private", Key="uploads/key.png")
    service.publish("uploads/key.png", '"etag"', "image/png")
    client.copy_object.assert_called_once_with(
        Bucket="public",
        Key="uploads/key.png",
        CopySource={"Bucket": "private", "Key": "uploads/key.png"},
        CopySourceIfMatch='"etag"',
        MetadataDirective="REPLACE",
        ContentType="image/png",
    )
    service.delete("uploads/key.png")
    client.delete_object.assert_called_once_with(Bucket="public", Key="uploads/key.png")


def test_r2_rejects_missing_or_shared_buckets(monkeypatch) -> None:
    monkeypatch.setattr(r2, "create_client", lambda *args: Mock())
    with pytest.raises(HTTPException) as exc:
        r2.R2Service(
            Settings(
                _env_file=None,
                database_url="mysql+pymysql://unused",
                r2_account_id=None,
                r2_access_key_id=None,
                r2_secret_access_key=None,
                r2_bucket=None,
                r2_staging_bucket=None,
                r2_public_base_url=None,
            )
        )
    assert exc.value.status_code == 503
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://unused",
        r2_account_id="account",
        r2_access_key_id=SecretStr("access"),
        r2_secret_access_key=SecretStr("secret"),
        r2_bucket="same",
        r2_staging_bucket="same",
        r2_public_base_url="https://media.example.test",
    )
    with pytest.raises(HTTPException) as exc:
        r2.R2Service(settings)
    assert exc.value.status_code == 503


@pytest.mark.parametrize(
    "public_url",
    ["https://account.r2.cloudflarestorage.com", "http://media.example.test"],
)
def test_r2_rejects_nonpublic_or_insecure_base_url(
    monkeypatch, public_url: str
) -> None:
    monkeypatch.setattr(r2, "create_client", lambda *args: Mock())
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://unused",
        r2_account_id="account",
        r2_access_key_id=SecretStr("access"),
        r2_secret_access_key=SecretStr("secret"),
        r2_bucket="public",
        r2_staging_bucket="private",
        r2_public_base_url=public_url,
    )
    with pytest.raises(HTTPException) as exc:
        r2.R2Service(settings)
    assert exc.value.status_code == 503
