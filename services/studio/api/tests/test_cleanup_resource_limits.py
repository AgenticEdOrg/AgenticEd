import asyncio
import threading
from unittest.mock import Mock
from uuid import uuid4

import httpx
import pytest

from app import trusted_cleanup_api
from app.deletion_storage import (
    PRIVATE_BUCKET,
    StorageCleanupError,
)


SECRET = "synthetic-worker-test-secret-1234567890"
ENDPOINT = "/internal/v1/storage/delete"

HEADERS = {
    "Authorization": f"Bearer {SECRET}",
    "Content-Type": "application/json",
}


def make_payload():
    workspace = uuid4()

    return {
        "job_id": str(uuid4()),
        "workspace_id": str(workspace),
        "lease_token": str(uuid4()),
        "bucket_id": PRIVATE_BUCKET,
        "object_names": [
            f"{workspace}/tests/paper.txt"
        ],
    }


def test_slow_request_rejected(monkeypatch):
    monkeypatch.setattr(
        trusted_cleanup_api,
        "REQUEST_READ_TIMEOUT_SECONDS",
        0.05,
    )

    adapter = Mock()

    app = trusted_cleanup_api.create_trusted_cleanup_app(
        adapter,
        SECRET,
    )

    async def slow_body():
        yield b"{"
        await asyncio.sleep(0.5)
        yield b"}"

    async def scenario():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.post(
                ENDPOINT,
                content=slow_body(),
                headers=HEADERS,
            )

            assert response.status_code == 408
            adapter.remove_objects.assert_not_called()

            recovery = await client.post(
                ENDPOINT,
                json=make_payload(),
                headers=HEADERS,
            )

            assert recovery.status_code == 204
            adapter.remove_objects.assert_called_once()

    asyncio.run(scenario())


def test_concurrency_limit_and_recovery():
    limit = trusted_cleanup_api.MAX_CONCURRENT_DELETIONS

    assert limit == 2

    release = threading.Event()
    lock = threading.Lock()

    active = 0
    peak = 0
    calls = 0

    def remove_objects(*args):
        nonlocal active, peak, calls

        with lock:
            active += 1
            calls += 1
            peak = max(peak, active)

        try:
            if not release.wait(timeout=10):
                raise StorageCleanupError(
                    "Synthetic test deadline."
                )
        finally:
            with lock:
                active -= 1

    adapter = Mock()
    adapter.remove_objects.side_effect = remove_objects

    app = trusted_cleanup_api.create_trusted_cleanup_app(
        adapter,
        SECRET,
    )

    async def scenario():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:

            tasks = [
                asyncio.create_task(
                    client.post(
                        ENDPOINT,
                        json=make_payload(),
                        headers=HEADERS,
                    )
                )
                for _ in range(limit)
            ]

            try:
                async with asyncio.timeout(5):
                    while True:
                        with lock:
                            ready = active == limit

                        if ready:
                            break

                        await asyncio.sleep(0.01)

                busy = await client.post(
                    ENDPOINT,
                    json=make_payload(),
                    headers=HEADERS,
                )

                assert busy.status_code == 429

                with lock:
                    assert calls == limit
                    assert peak == limit

            finally:
                release.set()
                results = await asyncio.gather(*tasks)

            assert all(
                result.status_code == 204
                for result in results
            )

            recovery = await client.post(
                ENDPOINT,
                json=make_payload(),
                headers=HEADERS,
            )

            assert recovery.status_code == 204
            assert calls == limit + 1
            assert peak == limit

    asyncio.run(scenario())


def test_failed_deletion_releases_slot(monkeypatch):
    monkeypatch.setattr(
        trusted_cleanup_api,
        "MAX_CONCURRENT_DELETIONS",
        1,
    )

    adapter = Mock()

    adapter.remove_objects.side_effect = [
        StorageCleanupError("Synthetic failure"),
        None,
    ]

    app = trusted_cleanup_api.create_trusted_cleanup_app(
        adapter,
        SECRET,
    )

    async def scenario():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:

            failed = await client.post(
                ENDPOINT,
                json=make_payload(),
                headers=HEADERS,
            )

            assert failed.status_code == 503

            recovered = await client.post(
                ENDPOINT,
                json=make_payload(),
                headers=HEADERS,
            )

            assert recovered.status_code == 204
            assert adapter.remove_objects.call_count == 2

    asyncio.run(scenario())
