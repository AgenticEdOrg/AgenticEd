import json
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app import gateway_api as api
from app.ai_gateway import GatewayIdentity
from app.gateway_identity import get_gateway_identity
from app.gateway_extended import ExtendedMockGateway
from app.gateway_usage import GatewayUsageService
from app.budget_engine import InMemoryBudgetEngine
from app.budget_contracts import BudgetPolicy
from app.credential_sessions import InMemoryCredentialManager


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv("STUDIO_ENABLE_MOCK_AI", "1")

    budget = InMemoryBudgetEngine(
        BudgetPolicy(
            enabled=True,
            daily_workspace_limit=1000,
            monthly_workspace_limit=5000,
            daily_global_limit=10000,
            monthly_global_limit=50000,
            workspace_concurrency_limit=10,
            global_concurrency_limit=100,
            workspace_requests_per_minute=100,
        )
    )

    credentials = InMemoryCredentialManager()

    gateway = ExtendedMockGateway(
        budget, credentials
    )

    monkeypatch.setattr(api, "budget", budget)
    monkeypatch.setattr(api, "credentials", credentials)
    monkeypatch.setattr(api, "gateway", gateway)

    monkeypatch.setattr(
        api,
        "usage_service",
        GatewayUsageService(budget),
    )

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    state = {"identity": identity}

    async def authenticated_identity():
        return state["identity"]

    original = dict(app.dependency_overrides)

    app.dependency_overrides[
        get_gateway_identity
    ] = authenticated_identity

    try:
        with TestClient(app) as client:
            yield client, state, budget, credentials

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(original)


def chat_payload(
    mode="managed",
    session_id=None,
    max_output=100,
):
    return {
        "request": {
            "request_id": str(uuid4()),
            "provider_id": "mock",
            "model_id": "mock-chat-v1",
            "mode": mode,
            "messages": [
                {
                    "role": "user",
                    "content": "Explain attention mechanisms.",
                }
            ],
            "max_output_tokens": max_output,
        },
        "credential_session_id": session_id,
    }


def embedding_payload(
    mode="managed",
    session_id=None,
):
    return {
        "request": {
            "request_id": str(uuid4()),
            "provider_id": "mock",
            "model_id": "mock-embedding-v1",
            "mode": mode,
            "inputs": [
                "Attention mechanisms",
                "Neural network architecture",
            ],
        },
        "credential_session_id": session_id,
    }


def create_session(client):
    response = client.post(
        "/v1/credential-sessions",
        json={
            "provider_id": "mock",
            "secret": "mock-test-private-value",
            "ttl_seconds": 900,
        },
    )

    assert response.status_code == 201, response.text

    return response.json()["session_id"]


def test_capabilities(setup):
    client, _, _, _ = setup

    response = client.get("/v1/capabilities")

    assert response.status_code == 200

    data = response.json()

    assert data["schema_version"] == "1.0"
    assert data["live_enabled"] is False
    assert len(data["capabilities"]) == 4
    assert response.headers["cache-control"] == "no-store"


def test_managed_chat(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload(),
    )

    assert response.status_code == 200, response.text

    result = response.json()["result"]

    assert result["mode"] == "managed"
    assert result["evidence_type"] == "mock"
    assert result["usage"]["source"] == "estimated"


def test_create_credential_no_secret_exposure(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/credential-sessions",
        json={
            "provider_id": "mock",
            "secret": "mock-test-private-value",
        },
    )

    assert response.status_code == 201
    assert "session_id" in response.json()
    assert "mock-test-private-value" not in response.text
    assert "secret" not in response.json()
    assert response.headers["cache-control"] == "no-store"


def test_byok_chat(setup):
    client, _, _, _ = setup

    session_id = create_session(client)

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("byok", session_id),
    )

    assert response.status_code == 200, response.text
    assert response.json()["result"]["mode"] == "byok"


def test_byok_requires_credentials(setup):
    client, _, budget, _ = setup

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("byok"),
    )

    assert response.status_code in (404, 422)

    usage = client.get("/v1/usage").json()

    assert usage["managed"]["total_requests"] == 0
    assert usage["byok"]["total_requests"] == 0


def test_managed_rejects_byok_session(setup):
    client, _, _, _ = setup

    session_id = create_session(client)

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("managed", session_id),
    )

    assert response.status_code == 422


def test_credential_revocation(setup):
    client, _, _, _ = setup

    session_id = create_session(client)

    response = client.delete(
        f"/v1/credential-sessions/{session_id}"
    )

    assert response.status_code == 204

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("byok", session_id),
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "changed",
    ["workspace_id", "user_id", "auth_session_id"],
)
def test_cross_identity_credential_denied(setup, changed):
    client, state, _, _ = setup

    session_id = create_session(client)
    identity = state["identity"]

    values = {
        "workspace_id": identity.workspace_id,
        "user_id": identity.user_id,
        "auth_session_id": identity.auth_session_id,
    }

    values[changed] = uuid4()

    state["identity"] = GatewayIdentity(**values)

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("byok", session_id),
    )

    assert response.status_code == 404

    response = client.delete(
        f"/v1/credential-sessions/{session_id}"
    )

    assert response.status_code == 404


@pytest.mark.parametrize("mode", ["managed", "byok"])
def test_structured_output(setup, mode):
    client, _, _, _ = setup

    session_id = (
        create_session(client)
        if mode == "byok"
        else None
    )

    response = client.post(
        "/v1/ai/structured",
        json=chat_payload(mode, session_id),
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["analysis"]["evidence_type"] == "mock"
    assert data["response"]["mode"] == mode


@pytest.mark.parametrize("mode", ["managed", "byok"])
def test_embeddings(setup, mode):
    client, _, _, _ = setup

    session_id = (
        create_session(client)
        if mode == "byok"
        else None
    )

    response = client.post(
        "/v1/ai/embeddings",
        json=embedding_payload(mode, session_id),
    )

    assert response.status_code == 200, response.text

    result = response.json()["result"]

    assert result["dimensions"] == 16
    assert len(result["vectors"]) == 2
    assert result["mode"] == mode


@pytest.mark.parametrize("mode", ["managed", "byok"])
def test_streaming(setup, mode):
    client, _, _, _ = setup

    session_id = (
        create_session(client)
        if mode == "byok"
        else None
    )

    response = client.post(
        "/v1/ai/stream",
        json=chat_payload(mode, session_id),
    )

    assert response.status_code == 200, response.text

    assert response.headers["content-type"].startswith(
        "application/x-ndjson"
    )

    events = [
        json.loads(line)
        for line in response.text.splitlines()
    ]

    assert events[0]["event"] == "delta"
    assert events[-1]["event"] == "completed"

    assert all(
        event["evidence_type"] == "mock"
        for event in events
    )

    usage = client.get("/v1/usage").json()

    assert usage[mode]["completed_requests"] == 1


def test_usage_separates_modes(setup):
    client, _, _, _ = setup

    assert client.post(
        "/v1/ai/chat",
        json=chat_payload(),
    ).status_code == 200

    session_id = create_session(client)

    assert client.post(
        "/v1/ai/embeddings",
        json=embedding_payload("byok", session_id),
    ).status_code == 200

    response = client.get("/v1/usage")

    assert response.status_code == 200

    usage = response.json()

    assert usage["managed"]["completed_requests"] == 1
    assert usage["byok"]["completed_requests"] == 1

    assert (
        usage["managed"]["reconciled_cost_microusd"]
        == 19
    )

    assert (
        usage["byok"]["reconciled_cost_microusd"]
        == 5
    )


def test_usage_workspace_isolation(setup):
    client, state, _, _ = setup

    assert client.post(
        "/v1/ai/chat",
        json=chat_payload(),
    ).status_code == 200

    state["identity"] = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    usage = client.get("/v1/usage").json()

    assert usage["managed"]["total_requests"] == 0
    assert usage["byok"]["total_requests"] == 0


def test_duplicate_request(setup):
    client, _, _, _ = setup

    payload = chat_payload()

    assert client.post(
        "/v1/ai/chat",
        json=payload,
    ).status_code == 200

    response = client.post(
        "/v1/ai/chat",
        json=payload,
    )

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == (
        "duplicate_request"
    )


def test_budget_exceeded(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload(max_output=1000),
    )

    assert response.status_code == 429
    assert response.json()["detail"]["code"] == (
        "budget_exceeded"
    )


def test_kill_switch(setup):
    client, _, budget, _ = setup

    budget.set_enabled(False)

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload(),
    )

    assert response.status_code == 503


def test_unavailable_budget_store(setup):
    client, _, budget, _ = setup

    budget.set_available(False)

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload(),
    )

    assert response.status_code == 503

    assert client.get(
        "/v1/usage"
    ).status_code == 503


def test_stream_rejection_before_headers(setup):
    client, _, budget, _ = setup

    budget.set_enabled(False)

    response = client.post(
        "/v1/ai/stream",
        json=chat_payload(),
    )

    assert response.status_code == 503
    assert "application/json" in response.headers[
        "content-type"
    ]


def test_client_cannot_supply_workspace(setup):
    client, _, _, _ = setup

    payload = chat_payload()
    payload["workspace_id"] = str(uuid4())

    response = client.post(
        "/v1/ai/chat",
        json=payload,
    )

    assert response.status_code == 422


def test_chat_validation_redacts_input(setup):
    client, _, _, _ = setup

    private = "private-research-content-123"

    payload = chat_payload()
    payload["request"]["mode"] = private

    response = client.post(
        "/v1/ai/chat",
        json=payload,
    )

    assert response.status_code == 422
    assert private not in response.text


def test_credential_validation_redacts_input(setup):
    client, _, _, _ = setup

    private = "mock-test-private-value"

    response = client.post(
        "/v1/credential-sessions",
        json={
            "provider_id": "mock",
            "secret": private,
            "ttl_seconds": -1,
        },
    )

    assert response.status_code == 422
    assert private not in response.text


def test_real_credentials_rejected(setup):
    client, _, _, _ = setup

    private = "not-an-approved-mock-credential"

    response = client.post(
        "/v1/credential-sessions",
        json={
            "provider_id": "mock",
            "secret": private,
        },
    )

    assert response.status_code == 422
    assert private not in response.text


def test_oversized_request(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/ai/chat",
        content=b"x" * 262145,
    )

    assert response.status_code == 413


def test_malformed_json(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/ai/chat",
        content=b"{invalid",
        headers={
            "Content-Type": "application/json"
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/v1/capabilities"),
        ("GET", "/v1/usage"),
        ("POST", "/v1/credential-sessions"),
        (
            "DELETE",
            "/v1/credential-sessions/"
            "11111111-1111-4111-8111-111111111111",
        ),
        ("POST", "/v1/ai/chat"),
        ("POST", "/v1/ai/stream"),
        ("POST", "/v1/ai/structured"),
        ("POST", "/v1/ai/embeddings"),
    ],
)
def test_all_endpoints_require_identity(
    setup, method, path
):
    client, _, _, _ = setup

    async def denied():
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
        )

    app.dependency_overrides[
        get_gateway_identity
    ] = denied

    response = client.request(
        method,
        path,
        json={},
    )

    assert response.status_code == 401


def test_missing_bearer_actual_dependency(setup):
    client, _, _, _ = setup

    app.dependency_overrides.pop(
        get_gateway_identity, None
    )

    response = client.get("/v1/capabilities")

    assert response.status_code == 401


def test_disabled_by_default(setup, monkeypatch):
    client, _, _, _ = setup

    monkeypatch.delenv(
        "STUDIO_ENABLE_MOCK_AI",
        raising=False,
    )

    response = client.get("/v1/capabilities")

    assert response.status_code == 503

    assert response.json()["detail"]["code"] == (
        "mock_disabled"
    )
