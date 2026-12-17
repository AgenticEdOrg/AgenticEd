import json
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser
from app.main import app


SUPABASE_URL = "http://127.0.0.1:54321"
PUBLISHABLE_KEY = "sb_publishable_test_key_only"

USER_A_ID = "11111111-1111-4111-8111-111111111111"
WORKSPACE_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
USER_B_ID = "22222222-2222-4222-8222-222222222222"
WORKSPACE_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"


def _make_client_spy(monkeypatch, handler):
    recorded_calls = []
    recorded_client_kwargs = []
    real_async_client = httpx.AsyncClient

    def _patched_async_client(**kwargs):
        recorded_client_kwargs.append(kwargs)

        def _transport_handler(request: httpx.Request) -> httpx.Response:
            recorded_calls.append(request)
            return handler(request)

        return real_async_client(
            transport=httpx.MockTransport(_transport_handler),
            **kwargs,
        )

    monkeypatch.setattr(httpx, "AsyncClient", _patched_async_client)
    return recorded_calls, recorded_client_kwargs


@pytest.fixture
def configured_env(monkeypatch):
    monkeypatch.setenv("STUDIO_SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("STUDIO_SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)


@pytest.fixture
def client():
    return TestClient(app)


def test_health_endpoint_stays_public_without_supabase_config(monkeypatch, client):
    monkeypatch.delenv("STUDIO_SUPABASE_PUBLISHABLE_KEY", raising=False)

    response = client.get("/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "agenticed-studio-api",
        "version": "0.1.0",
    }


def test_workspace_returns_503_when_publishable_key_missing(monkeypatch, client):
    monkeypatch.delenv("STUDIO_SUPABASE_PUBLISHABLE_KEY", raising=False)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer user-token-123"},
    )

    assert response.status_code == 503
    assert "user-token-123" not in response.text


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic dXNlcjpwYXNz"},
        {"Authorization": "Bearer "},
        {"Authorization": "Bearer   "},
        {"Authorization": "Bearer bad token"},
        {"Authorization": "Bearer bad\ntoken"},
    ],
)
def test_workspace_rejects_missing_or_malformed_bearer_headers(
    configured_env, monkeypatch, client, headers
):
    recorded_calls, _ = _make_client_spy(
        monkeypatch,
        lambda request: httpx.Response(500),
    )

    response = client.get("/v1/workspace", headers=headers)

    assert response.status_code == 401
    assert response.headers.get("www-authenticate") == "Bearer"
    assert recorded_calls == []


@pytest.mark.parametrize("auth_status", [401, 403])
def test_workspace_rejects_invalid_or_expired_token(
    configured_env, monkeypatch, client, auth_status
):
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/auth/v1/user"
        return httpx.Response(auth_status, json={"msg": "invalid"})

    recorded_calls, _ = _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer expired-token"},
    )

    assert response.status_code == 401
    assert response.headers.get("www-authenticate") == "Bearer"
    assert len(recorded_calls) == 1
    assert "expired-token" not in response.text


@pytest.mark.parametrize(
    "user_payload",
    [
        {"id": USER_A_ID, "role": "anon", "is_anonymous": False, "email_confirmed_at": "2026-12-14T00:00:00Z"},
        {"id": USER_A_ID, "role": "authenticated", "is_anonymous": True, "email_confirmed_at": "2026-12-14T00:00:00Z"},
        {"id": USER_A_ID, "role": "authenticated", "is_anonymous": False, "email_confirmed_at": None},
        {"id": "not-a-uuid", "role": "authenticated", "is_anonymous": False, "email_confirmed_at": "2026-12-14T00:00:00Z"},
        {"id": 12345, "role": "authenticated", "is_anonymous": False, "email_confirmed_at": "2026-12-14T00:00:00Z"},
        ["unexpected-list"],
    ],
)
def test_workspace_rejects_unconfirmed_anonymous_or_invalid_auth_user(
    configured_env, monkeypatch, client, user_payload
):
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/auth/v1/user"
        return httpx.Response(200, json=user_payload)

    recorded_calls, _ = _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer unverified-user-token"},
    )

    assert response.status_code == 401
    assert len(recorded_calls) == 1


def test_workspace_returns_validated_workspace_using_original_token_and_publishable_key(
    configured_env, monkeypatch, client
):
    token = "valid-user-a-access-token"

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "GET" and request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        if (
            request.method == "POST"
            and request.url.path == "/rest/v1/rpc/studio_current_workspace"
        ):
            return httpx.Response(
                200,
                json=[
                    {
                        "workspace_id": WORKSPACE_A_ID,
                        "workspace_name": "  Personal Workspace  ",
                        "member_role": "owner",
                    }
                ],
            )
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")

    recorded_calls, recorded_client_kwargs = _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "workspace_id": WORKSPACE_A_ID,
        "workspace_name": "Personal Workspace",
        "role": "owner",
    }
    assert token not in response.text
    assert PUBLISHABLE_KEY not in response.text

    assert len(recorded_calls) == 2
    auth_req, rpc_req = recorded_calls
    assert auth_req.headers["apikey"] == PUBLISHABLE_KEY
    assert auth_req.headers["authorization"] == f"Bearer {token}"

    assert rpc_req.headers["apikey"] == PUBLISHABLE_KEY
    assert rpc_req.headers["authorization"] == f"Bearer {token}"
    assert json.loads(rpc_req.content.decode("utf-8")) == {}
    assert rpc_req.url.query == b""

    for kwargs in recorded_client_kwargs:
        assert kwargs["follow_redirects"] is False
        assert kwargs["trust_env"] is False
        assert kwargs["timeout"] == 10.0


def test_workspace_ignores_frontend_supplied_ids_and_enforces_two_user_isolation(
    configured_env, monkeypatch, client
):
    tokens = {
        "token-user-a": (USER_A_ID, WORKSPACE_A_ID, "User A Workspace"),
        "token-user-b": (USER_B_ID, WORKSPACE_B_ID, "User B Workspace"),
    }

    def handler(request: httpx.Request) -> httpx.Response:
        auth_header = request.headers["authorization"]
        token = auth_header.removeprefix("Bearer ")
        user_id, workspace_id, workspace_name = tokens[token]

        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": user_id,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        if request.url.path == "/rest/v1/rpc/studio_current_workspace":
            assert json.loads(request.content.decode("utf-8")) == {}
            assert request.headers["apikey"] == PUBLISHABLE_KEY
            return httpx.Response(
                200,
                json=[
                    {
                        "workspace_id": workspace_id,
                        "workspace_name": workspace_name,
                        "member_role": "owner",
                    }
                ],
            )
        raise AssertionError(f"Unexpected path: {request.url.path}")

    _make_client_spy(monkeypatch, handler)

    res_a = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer token-user-a"},
    )
    assert res_a.status_code == 200
    assert res_a.json()["workspace_id"] == WORKSPACE_A_ID

    # User B attempts to spoof User A's IDs and apikey via query params and headers.
    res_b = client.get(
        f"/v1/workspace?user_id={USER_A_ID}&workspace_id={WORKSPACE_A_ID}",
        headers={
            "Authorization": "Bearer token-user-b",
            "X-User-Id": USER_A_ID,
            "X-Workspace-Id": WORKSPACE_A_ID,
            "apikey": "attacker-supplied-key",
        },
    )
    assert res_b.status_code == 200
    assert res_b.json() == {
        "workspace_id": WORKSPACE_B_ID,
        "workspace_name": "User B Workspace",
        "role": "owner",
    }


def test_workspace_returns_403_on_missing_membership(configured_env, monkeypatch, client):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        return httpx.Response(200, json=[])

    _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "Workspace membership not found."}


@pytest.mark.parametrize("role", ["member", "admin", "viewer", "OWNER"])
def test_workspace_rejects_non_owner_role(configured_env, monkeypatch, client, role):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        return httpx.Response(
            200,
            json=[
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                    "member_role": role,
                }
            ],
        )

    _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "Workspace owner role required."}


@pytest.mark.parametrize(
    "rpc_response_kwargs",
    [
        {"content": b"not-valid-json"},
        {"json": {"workspace_id": WORKSPACE_A_ID}},
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                    "member_role": "owner",
                },
                {
                    "workspace_id": WORKSPACE_B_ID,
                    "workspace_name": "Duplicate Workspace",
                    "member_role": "owner",
                },
            ]
        },
        {"json": [None]},
        {
            "json": [
                {
                    "workspace_id": "not-a-uuid",
                    "workspace_name": "Personal Workspace",
                    "member_role": "owner",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": 123,
                    "workspace_name": "Personal Workspace",
                    "member_role": "owner",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "   ",
                    "member_role": "owner",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Bad\nName",
                    "member_role": "owner",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": 42,
                    "member_role": "owner",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                    "member_role": "",
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                    "member_role": 123,
                }
            ]
        },
        {
            "json": [
                {
                    "workspace_id": WORKSPACE_A_ID,
                    "workspace_name": "Personal Workspace",
                    "member_role": "owner",
                    "unexpected": "field",
                }
            ]
        },
    ],
)
def test_workspace_rejects_malformed_rpc_responses(
    configured_env, monkeypatch, client, rpc_response_kwargs
):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        return httpx.Response(200, **rpc_response_kwargs)

    _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 502
    assert response.json() == {"detail": "Invalid response from workspace service."}


@pytest.mark.parametrize(
    ("rpc_status", "expected_status"),
    [
        (401, 401),
        (403, 403),
        (302, 503),
        (404, 503),
        (500, 503),
        (503, 503),
    ],
)
def test_workspace_handles_rpc_http_error_statuses(
    configured_env, monkeypatch, client, rpc_status, expected_status
):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        return httpx.Response(rpc_status, json={"error": "upstream"})

    _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == expected_status
    assert "valid-token" not in response.text


@pytest.mark.parametrize(
    ("fail_stage", "exc_cls", "expected_status"),
    [
        ("auth", httpx.ReadTimeout, 504),
        ("auth", httpx.ConnectError, 503),
        ("rpc", httpx.ReadTimeout, 504),
        ("rpc", httpx.ConnectError, 503),
    ],
)
def test_workspace_handles_timeouts_and_unavailable_services(
    configured_env, monkeypatch, client, fail_stage, exc_cls, expected_status
):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            if fail_stage == "auth":
                raise exc_cls("network error", request=request)
            return httpx.Response(
                200,
                json={
                    "id": USER_A_ID,
                    "role": "authenticated",
                    "is_anonymous": False,
                    "email_confirmed_at": "2026-12-14T00:00:00Z",
                },
            )
        if fail_stage == "rpc":
            raise exc_cls("network error", request=request)
        raise AssertionError("Should not reach")

    _make_client_spy(monkeypatch, handler)

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == expected_status
    assert "valid-token" not in response.text
    assert PUBLISHABLE_KEY not in response.text


def test_workspace_returns_503_when_auth_service_returns_500(
    configured_env, monkeypatch, client
):
    _make_client_spy(
        monkeypatch,
        lambda request: httpx.Response(500, json={"error": "boom"}),
    )

    response = client.get(
        "/v1/workspace",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 503
    assert response.json() == {"detail": "Authentication service unavailable."}


def test_workspace_rejects_empty_access_token_on_authenticated_user(
    configured_env, monkeypatch, client
):
    from app.auth import get_current_user

    recorded_calls, _ = _make_client_spy(
        monkeypatch,
        lambda request: httpx.Response(200),
    )
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id=uuid4(),
        access_token="",
    )
    try:
        response = client.get("/v1/workspace")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
    assert response.headers.get("www-authenticate") == "Bearer"
    assert recorded_calls == []


def test_authenticated_user_repr_does_not_leak_access_token():
    user = AuthenticatedUser(
        id=uuid4(),
        access_token="super-secret-bearer-token",
    )
    assert "super-secret-bearer-token" not in repr(user)
