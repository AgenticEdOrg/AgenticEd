import asyncio
import hmac
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .deletion_storage import (
    MAX_BATCH_SIZE,
    PRIVATE_BUCKET,
    StorageCleanupAdapter,
    StorageCleanupContext,
    StorageCleanupError,
    validate_storage_objects,
)


MAX_REQUEST_BYTES = 131072
REQUEST_READ_TIMEOUT_SECONDS = 5
MAX_CONCURRENT_DELETIONS = 2
WORKER_SECRET_MIN_LENGTH = 32
WORKER_SECRET_MAX_LENGTH = 256


class CleanupRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_id: UUID
    workspace_id: UUID
    lease_token: UUID = Field(repr=False)
    bucket_id: str
    object_names: list[str] = Field(
        min_length=1,
        max_length=MAX_BATCH_SIZE,
    )


def create_trusted_cleanup_app(
    adapter: StorageCleanupAdapter,
    worker_secret: str,
) -> FastAPI:
    if (
        not isinstance(worker_secret, str)
        or not (
            WORKER_SECRET_MIN_LENGTH
            <= len(worker_secret)
            <= WORKER_SECRET_MAX_LENGTH
        )
        or any(
            ord(char) < 33 or ord(char) > 126
            for char in worker_secret
        )
    ):
        raise RuntimeError(
            "Worker authentication configuration unavailable."
        )

    expected_authorization = (
        f"Bearer {worker_secret}".encode("ascii")
    )

    app = FastAPI(
        title="Trusted Studio Cleanup",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        debug=False,
    )

    deletion_slots = asyncio.Semaphore(
        MAX_CONCURRENT_DELETIONS
    )

    @app.post(
        "/internal/v1/storage/delete",
        status_code=204,
        response_class=Response,
    )
    async def delete_storage_objects(
        request: Request,
    ) -> Response:
        headers = request.headers.getlist("authorization")

        if (
            len(headers) != 1
            or len(headers[0]) > 263
            or not hmac.compare_digest(
                headers[0].encode("utf-8"),
                expected_authorization,
            )
        ):
            raise HTTPException(
                status_code=401,
                detail="Unauthorized cleanup request.",
            )

        content_type = (
            request.headers.get("content-type", "")
            .split(";", 1)[0]
            .strip()
            .lower()
        )

        if content_type != "application/json":
            raise HTTPException(
                status_code=415,
                detail="Unsupported request content.",
            )

        body = bytearray()

        try:
            async with asyncio.timeout(
                REQUEST_READ_TIMEOUT_SECONDS
            ):
                async for chunk in request.stream():
                    if len(body) + len(chunk) > MAX_REQUEST_BYTES:
                        raise HTTPException(
                            status_code=413,
                            detail="Cleanup request exceeds limit.",
                        )

                    body.extend(chunk)

        except TimeoutError:
            raise HTTPException(
                status_code=408,
                detail="Cleanup request timed out.",
            ) from None

        try:
            payload = CleanupRequest.model_validate_json(
                bytes(body)
            )

            if payload.bucket_id != PRIVATE_BUCKET:
                raise StorageCleanupError(
                    "Unexpected storage bucket."
                )

            names = validate_storage_objects(
                payload.workspace_id,
                [
                    {
                        "bucket_id": payload.bucket_id,
                        "object_name": name,
                    }
                    for name in payload.object_names
                ],
            )

        except (
            ValidationError,
            StorageCleanupError,
            UnicodeError,
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid cleanup request.",
            ) from None

        context = StorageCleanupContext(
            job_id=payload.job_id,
            workspace_id=payload.workspace_id,
            lease_token=payload.lease_token,
        )

        from starlette.concurrency import run_in_threadpool

        if deletion_slots.locked():
            raise HTTPException(
                status_code=429,
                detail="Cleanup service busy.",
            )

        await deletion_slots.acquire()

        try:
            await run_in_threadpool(
                adapter.remove_objects,
                context,
                PRIVATE_BUCKET,
                names,
            )

        except StorageCleanupError:
            raise HTTPException(
                status_code=503,
                detail="Storage cleanup unavailable.",
            ) from None

        finally:
            deletion_slots.release()

        return Response(status_code=204)

    return app
