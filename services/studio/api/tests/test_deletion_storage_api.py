import json
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock
from uuid import uuid4

import httpx
import pytest

from app.deletion_credentials import (
    StorageCleanupCredential,
    StorageCredentialError,
)
from app.deletion_storage import (
    StorageCleanupContext,
    StorageCleanupError,
)
from app.deletion_storage_api import (
    SupabaseStorageCleanupAdapter,
)


CONTEXT = StorageCleanupContext(
    job_id=uuid4(),
    workspace_id=uuid4(),
    lease_token=uuid4(),
)

BUCKET = "studio-private"
NAME = f"{CONTEXT.workspace_id}/papers/test.pdf"
TOKEN = "synthetic-cleanup-token"
KEY = "synthetic-publishable-key"


@pytest.fixture
def provider():
    provider = MagicMock()
    provider.get_credential.return_value = (
        StorageCleanupCredential(
            access_token=TOKEN,
            expires_at=datetime.now(timezone.utc)
            + timedelta(minutes=1),
        )
    )
    return provider


def make_adapter(provider, handler):
    return SupabaseStorageCleanupAdapter(
        publishable_key=KEY,
        credential_provider=provider,
        transport_factory=lambda: httpx.MockTransport(handler),
    )


def test_successful_deletion(provider):
    def handler(request):
        assert request.method == "DELETE"
        assert str(request.url) == (
            "http://127.0.0.1:54321"
            "/storage/v1/object/studio-private"
        )
        assert request.headers["apikey"] == KEY
        assert request.headers["authorization"] == (
            f"Bearer {TOKEN}"
        )
        assert json.loads(request.content) == {
            "prefixes": [NAME]
        }

        return httpx.Response(
            200, json=[{"name": NAME}]
        )

    adapter = make_adapter(provider, handler)

    adapter.remove_objects(CONTEXT, BUCKET, (NAME,))

    provider.get_credential.assert_called_once_with(
        CONTEXT
    )


@pytest.mark.parametrize(
    "status",
    [301, 302, 307, 401, 403, 404, 429, 500, 503],
)
def test_http_failure_rejected(provider, status):
    handler = MagicMock(
        return_value=httpx.Response(
            status,
            text="synthetic sensitive response",
            headers={
                "Location": "https://example.invalid"
            },
        )
    )

    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError) as error:
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )

    assert TOKEN not in str(error.value)
    assert "synthetic sensitive response" not in str(
        error.value
    )
    assert handler.call_count == 1


def test_expired_credential_rejected(provider):
    provider.get_credential.return_value = (
        StorageCleanupCredential(
            access_token=TOKEN,
            expires_at=datetime.now(timezone.utc)
            - timedelta(seconds=1),
        )
    )

    handler = MagicMock()
    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )

    handler.assert_not_called()


def test_credential_provider_failure(provider):
    provider.get_credential.side_effect = (
        StorageCredentialError(TOKEN)
    )

    handler = MagicMock()
    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError) as error:
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )

    assert TOKEN not in str(error.value)
    handler.assert_not_called()


def test_cross_workspace_rejected(provider):
    handler = MagicMock()
    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT,
            BUCKET,
            (f"{uuid4()}/test.pdf",),
        )

    provider.get_credential.assert_not_called()
    handler.assert_not_called()


def test_wrong_bucket_rejected(provider):
    handler = MagicMock()
    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT, "public-bucket", (NAME,)
        )

    provider.get_credential.assert_not_called()
    handler.assert_not_called()


def test_empty_batch(provider):
    handler = MagicMock()
    adapter = make_adapter(provider, handler)

    adapter.remove_objects(CONTEXT, BUCKET, ())

    provider.get_credential.assert_not_called()
    handler.assert_not_called()


def test_request_timeout(provider):
    def handler(request):
        raise httpx.ReadTimeout(
            "Synthetic timeout",
            request=request,
        )

    adapter = make_adapter(provider, handler)

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )


@pytest.mark.parametrize(
    "result",
    [
        {},
        None,
        [],
        [None],
        [{"name": 123}],
        [{"name": "unexpected.pdf"}],
        [{"name": NAME}, {"name": NAME}],
    ],
)
def test_invalid_response_rejected(provider, result):
    adapter = make_adapter(
        provider,
        lambda request: httpx.Response(
            200, json=result
        ),
    )

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )


def test_malformed_json_rejected(provider):
    adapter = make_adapter(
        provider,
        lambda request: httpx.Response(
            200, text="not-json"
        ),
    )

    with pytest.raises(StorageCleanupError):
        adapter.remove_objects(
            CONTEXT, BUCKET, (NAME,)
        )


def test_missing_publishable_key(provider):
    with pytest.raises(StorageCleanupError):
        SupabaseStorageCleanupAdapter(
            publishable_key="",
            credential_provider=provider,
            transport_factory=lambda: httpx.MockTransport(
                MagicMock()
            ),
        )


def test_multiple_batches_use_fresh_transports(provider):
    second_name = (
        f"{CONTEXT.workspace_id}/papers/second.pdf"
    )

    transports = []
    closed_transports = []
    requests = []

    class TrackingTransport(httpx.MockTransport):
        def close(self):
            closed_transports.append(self)
            super().close()

    def handler(request):
        names = json.loads(request.content)["prefixes"]
        requests.append(names)

        return httpx.Response(
            200,
            json=[{"name": name} for name in names],
        )

    def transport_factory():
        transport = TrackingTransport(handler)
        transports.append(transport)
        return transport

    adapter = SupabaseStorageCleanupAdapter(
        publishable_key=KEY,
        credential_provider=provider,
        transport_factory=transport_factory,
    )

    adapter.remove_objects(CONTEXT, BUCKET, (NAME,))
    adapter.remove_objects(
        CONTEXT, BUCKET, (second_name,)
    )

    assert len(transports) == 2
    assert transports[0] is not transports[1]
    assert closed_transports == transports
    assert requests == [[NAME], [second_name]]
    assert provider.get_credential.call_count == 2


def test_multiple_objects_in_single_batch(provider):
    second_name = (
        f"{CONTEXT.workspace_id}/exports/test.ipynb"
    )

    def handler(request):
        assert json.loads(request.content) == {
            "prefixes": [NAME, second_name]
        }

        return httpx.Response(
            200,
            json=[
                {"name": second_name},
                {"name": NAME},
            ],
        )

    adapter = make_adapter(provider, handler)

    adapter.remove_objects(
        CONTEXT,
        BUCKET,
        (NAME, second_name),
    )

    provider.get_credential.assert_called_once_with(
        CONTEXT
    )
