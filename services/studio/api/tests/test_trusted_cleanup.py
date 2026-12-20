import json
from unittest.mock import Mock
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.trusted_cleanup_api import (
    create_trusted_cleanup_app,
    MAX_REQUEST_BYTES,
)
from app.trusted_cleanup_client import TrustedCleanupClient
from app.deletion_storage import (
    PRIVATE_BUCKET,
    StorageCleanupContext,
    StorageCleanupError,
)


SECRET = "synthetic-worker-test-secret-1234567890"
ENDPOINT = "/internal/v1/storage/delete"


@pytest.fixture
def context():
    return StorageCleanupContext(
        job_id=uuid4(),
        workspace_id=uuid4(),
        lease_token=uuid4(),
    )


@pytest.fixture
def payload(context):
    return {
        "job_id": str(context.job_id),
        "workspace_id": str(context.workspace_id),
        "lease_token": str(context.lease_token),
        "bucket_id": PRIVATE_BUCKET,
        "object_names": [
            f"{context.workspace_id}/tests/paper.txt"
        ],
    }


@pytest.fixture
def headers():
    return {"Authorization": f"Bearer {SECRET}"}


@pytest.fixture
def adapter():
    return Mock()


@pytest.fixture
def api(adapter):
    app = create_trusted_cleanup_app(
        adapter,
        SECRET,
    )

    with TestClient(app) as client:
        yield client


def test_valid_deletion(
    api, adapter, payload, headers, context
):
    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 204
    assert response.content == b""

    adapter.remove_objects.assert_called_once_with(
        context,
        PRIVATE_BUCKET,
        tuple(payload["object_names"]),
    )


@pytest.mark.parametrize(
    "authorization",
    [
        None,
        "",
        "Bearer incorrect",
        f"Basic {SECRET}",
        f"Bearer {SECRET}extra",
        "Bearer " + "a" * 300,
    ],
)
def test_invalid_authentication(
    api, adapter, payload, authorization
):
    headers = {}

    if authorization is not None:
        headers["Authorization"] = authorization

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 401
    adapter.remove_objects.assert_not_called()


def test_duplicate_authorization(
    api, adapter, payload
):
    response = api.post(
        ENDPOINT,
        json=payload,
        headers=[
            ("Authorization", f"Bearer {SECRET}"),
            ("Authorization", f"Bearer {SECRET}"),
        ],
    )

    assert response.status_code == 401
    adapter.remove_objects.assert_not_called()


@pytest.mark.parametrize(
    "field",
    [
        "job_id",
        "workspace_id",
        "lease_token",
        "bucket_id",
        "object_names",
    ],
)
def test_missing_required_field(
    api, adapter, payload, headers, field
):
    payload.pop(field)

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


@pytest.mark.parametrize(
    "field",
    ["job_id", "workspace_id", "lease_token"],
)
def test_invalid_uuid(
    api, adapter, payload, headers, field
):
    payload[field] = "invalid-uuid"

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_extra_fields_rejected(
    api, adapter, payload, headers
):
    payload["role"] = "service_role"

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_wrong_bucket(
    api, adapter, payload, headers
):
    payload["bucket_id"] = "public"

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_cross_workspace(
    api, adapter, payload, headers
):
    payload["object_names"] = [
        f"{uuid4()}/tests/private.txt"
    ]

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


@pytest.mark.parametrize(
    "suffix",
    [
        "../private.txt",
        "./paper.txt",
        "tests//paper.txt",
        "tests\\paper.txt",
        "tests/%2e%2e/private.txt",
        "tests/\x00paper.txt",
        "x" * 1100,
    ],
)
def test_invalid_storage_path(
    api, adapter, payload, headers, context, suffix
):
    payload["object_names"] = [
        f"{context.workspace_id}/{suffix}"
    ]

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_duplicate_objects(
    api, adapter, payload, headers
):
    payload["object_names"] *= 2

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_empty_batch(
    api, adapter, payload, headers
):
    payload["object_names"] = []

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_oversized_batch(
    api, adapter, payload, headers, context
):
    payload["object_names"] = [
        f"{context.workspace_id}/tests/{i}.txt"
        for i in range(101)
    ]

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_oversized_request(
    api, adapter, headers
):
    response = api.post(
        ENDPOINT,
        content=b"x" * (MAX_REQUEST_BYTES + 1),
        headers={
            **headers,
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == 413
    adapter.remove_objects.assert_not_called()


def test_invalid_json(
    api, adapter, headers
):
    response = api.post(
        ENDPOINT,
        content=b"{invalid",
        headers={
            **headers,
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == 400
    adapter.remove_objects.assert_not_called()


def test_wrong_content_type(
    api, adapter, headers
):
    response = api.post(
        ENDPOINT,
        content="test",
        headers={
            **headers,
            "Content-Type": "text/plain",
        },
    )

    assert response.status_code == 415
    adapter.remove_objects.assert_not_called()


def test_storage_failure_redacted(
    api, adapter, payload, headers
):
    adapter.remove_objects.side_effect = (
        StorageCleanupError(
            "synthetic-sensitive-token"
        )
    )

    response = api.post(
        ENDPOINT,
        json=payload,
        headers=headers,
    )

    assert response.status_code == 503
    assert "synthetic-sensitive-token" not in response.text
    assert payload["lease_token"] not in response.text


@pytest.mark.parametrize(
    "path",
    [
        "/docs",
        "/redoc",
        "/openapi.json",
        "/internal/v1/storage/download",
        "/internal/v1/storage/token",
    ],
)
def test_unavailable_routes(api, adapter, path):
    assert api.get(path).status_code == 404
    adapter.remove_objects.assert_not_called()


def test_get_deletion_not_allowed(api, adapter):
    assert api.get(ENDPOINT).status_code == 405
    adapter.remove_objects.assert_not_called()


@pytest.fixture
def client_factory(monkeypatch):
    monkeypatch.setenv(
        "STUDIO_CLEANUP_WORKER_SECRET",
        SECRET,
    )

    def create(handler):
        return TrustedCleanupClient(
            lambda: httpx.MockTransport(handler)
        )

    return create


@pytest.mark.parametrize(
    "status",
    [200, 201, 301, 302, 307, 401, 403, 429, 500, 503],
)
def test_client_rejects_unexpected_status(
    client_factory, context, payload, status
):
    calls = []

    def handler(request):
        calls.append(request)

        return httpx.Response(
            status,
            headers={
                "Location": "http://external.invalid"
            },
        )

    client = client_factory(handler)

    with pytest.raises(StorageCleanupError):
        client.remove_objects(
            context,
            PRIVATE_BUCKET,
            tuple(payload["object_names"]),
        )

    assert len(calls) == 1


def test_client_timeout(
    client_factory, context, payload
):
    def handler(request):
        raise httpx.ReadTimeout(
            "synthetic-sensitive-detail",
            request=request,
        )

    client = client_factory(handler)

    with pytest.raises(StorageCleanupError) as error:
        client.remove_objects(
            context,
            PRIVATE_BUCKET,
            tuple(payload["object_names"]),
        )

    assert "synthetic-sensitive-detail" not in str(error.value)


def test_client_rejects_response_body(
    client_factory, context, payload
):
    client = client_factory(
        lambda request: httpx.Response(
            204,
            content=b"unexpected",
        )
    )

    with pytest.raises(StorageCleanupError):
        client.remove_objects(
            context,
            PRIVATE_BUCKET,
            tuple(payload["object_names"]),
        )


def test_combined_client_and_api(
    client_factory, api, adapter, context, payload
):
    def handler(request):
        assert request.method == "POST"
        assert request.url.path == ENDPOINT

        response = api.post(
            request.url.path,
            content=request.content,
            headers=dict(request.headers),
        )

        return httpx.Response(
            response.status_code,
            content=response.content,
        )

    client = client_factory(handler)

    client.remove_objects(
        context,
        PRIVATE_BUCKET,
        tuple(payload["object_names"]),
    )

    adapter.remove_objects.assert_called_once_with(
        context,
        PRIVATE_BUCKET,
        tuple(payload["object_names"]),
    )


@pytest.mark.parametrize(
    "secret",
    ["", "short", "x" * 257, "x" * 32 + "\n"],
)
def test_invalid_api_secret(adapter, secret):
    with pytest.raises(RuntimeError):
        create_trusted_cleanup_app(adapter, secret)
