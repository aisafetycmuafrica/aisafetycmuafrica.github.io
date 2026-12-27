# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Cloudflare R2 S3-compatible object operations."""

from functools import lru_cache
from urllib.parse import urlsplit

import boto3
from botocore.config import Config
from fastapi import HTTPException, Request

from app.core.config import Settings


@lru_cache(maxsize=1)
def create_client(account_id: str, access_key: str, secret_key: str):
    return boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
        config=Config(signature_version="s3v4", connect_timeout=5, read_timeout=10),
    )


class R2Service:
    def __init__(self, settings: Settings):
        if (
            not settings.r2_account_id
            or not settings.r2_access_key_id
            or not settings.r2_secret_access_key
            or not settings.r2_bucket
            or not settings.r2_staging_bucket
            or not settings.r2_public_base_url
        ):
            raise HTTPException(
                status_code=503, detail="Media storage is not configured"
            )
        self.bucket = settings.r2_bucket
        self.staging_bucket = settings.r2_staging_bucket
        if self.bucket == self.staging_bucket:
            raise HTTPException(
                status_code=503, detail="Media staging bucket must be separate"
            )
        try:
            public_url = urlsplit(settings.r2_public_base_url)
            host = public_url.hostname
        except ValueError as exc:
            raise HTTPException(
                status_code=503, detail="Invalid media public URL"
            ) from exc
        if (
            public_url.scheme != "https"
            or not host
            or host.endswith(".r2.cloudflarestorage.com")
            or public_url.username
            or public_url.password
            or public_url.query
            or public_url.fragment
        ):
            raise HTTPException(status_code=503, detail="Invalid media public URL")
        self.public_base = settings.r2_public_base_url.rstrip("/")
        self.client = create_client(
            settings.r2_account_id,
            settings.r2_access_key_id.get_secret_value(),
            settings.r2_secret_access_key.get_secret_value(),
        )

    def presign_put(self, key: str, content_type: str) -> str:
        return self.client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.staging_bucket,
                "Key": key,
                "ContentType": content_type,
            },
            ExpiresIn=300,
        )

    def head(self, key: str):
        return self.client.head_object(Bucket=self.staging_bucket, Key=key)

    def publish(self, key: str, etag: str, content_type: str) -> None:
        self.client.copy_object(
            Bucket=self.bucket,
            Key=key,
            CopySource={"Bucket": self.staging_bucket, "Key": key},
            CopySourceIfMatch=etag,
            MetadataDirective="REPLACE",
            ContentType=content_type,
        )

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def public_url(self, key: str) -> str:
        return f"{self.public_base}/{key}"


def get_r2(request: Request) -> R2Service:
    return R2Service(request.app.state.settings)
