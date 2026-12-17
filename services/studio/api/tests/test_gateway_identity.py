import asyncio
import base64
import json
from uuid import uuid4

import pytest
from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser
from app.workspace import CurrentWorkspace
from app.gateway_identity import (
    verified_session_id,
    get_gateway_identity,
)
from app.gateway_request_limits import (
    GatewayBodyLimitMiddleware,
)


def encode(value):
    return base64.urlsafe_b64encode(
        json.dumps(value).encode()
    ).decode().rstrip("=")


def make_user(**changes):
    user_id = uuid4()
    session_id = uuid4()

    claims = {
        "sub": str(user_id),
        "session_id": str(session_id),
        "role": "authenticated",
        "amr": [{"method": "otp"}],
    }

    claims.update(changes)

    token = (
        encode({"alg": "HS256"})
        + "."
        + encode(claims)
        + ".synthetic-signature"
    )

    return AuthenticatedUser(
        id=user_id,
        access_token=token,
    ), session_id


def test_valid_session_claim():
    user, session_id = make_user()

    assert verified_session_id(user) == session_id


def test_server_derived_identity():
    user, session_id = make_user()

    workspace = CurrentWorkspace(
        workspace_id=uuid4(),
        workspace_name="Test workspace",
        role="owner",
    )

    result = asyncio.run(
        get_gateway_identity(user, workspace)
    )

    assert result.user_id == user.id
    assert result.workspace_id == workspace.workspace_id
    assert result.auth_session_id == session_id


@pytest.mark.parametrize(
    "changes",
    [
        {"session_id": None},
        {"session_id": "invalid"},
        {"session_id": "00000000-0000-0000-0000-000000000000"},
        {"sub": str(uuid4())},
        {"sub": None},
        {"role": "anon"},
        {"role": "service_role"},
        {"is_anonymous": True},
        {"amr": []},
        {"amr": None},
        {"amr": [{"method": "password"}]},
        {"amr": [{"method": "otp"}, {"method": "password"}]},
        {"amr": ["otp"]},
    ],
)
def test_invalid_session_claims(changes):
    user, _ = make_user(**changes)

    with pytest.raises(HTTPException) as error:
        verified_session_id(user)

    assert error.value.status_code == 401
    assert error.value.detail == "Invalid authenticated session."


@pytest.mark.parametrize(
    "token",
    [
        "",
        "invalid",
        "a.b",
        "a.!!!!.c",
        "a..c",
        "a." + "x" * 17000 + ".c",
    ],
)
def test_invalid_token_format(token):
    user = AuthenticatedUser(
        id=uuid4(),
        access_token=token,
    )

    with pytest.raises(HTTPException) as error:
        verified_session_id(user)

    assert error.value.status_code == 401


def test_duplicate_claims_rejected():
    user_id = uuid4()

    payload = (
        '{"sub":"' + str(user_id) + '",'
        '"sub":"' + str(user_id) + '"}'
    )

    encoded = base64.urlsafe_b64encode(
        payload.encode()
    ).decode().rstrip("=")

    user = AuthenticatedUser(
        id=user_id,
        access_token="a." + encoded + ".c",
    )

    with pytest.raises(HTTPException):
        verified_session_id(user)


@pytest.fixture
def client():
    app = FastAPI()
    app.add_middleware(GatewayBodyLimitMiddleware)

    @app.post("/v1/ai/chat")
    @app.post("/v1/credential-sessions")
    async def receive_body(request: Request):
        body = await request.body()
        return {"length": len(body)}

    @app.get("/v1/usage")
    def usage():
        return {"evidence_type": "mock"}

    @app.get("/v1/health")
    def health():
        return {"status": "ok"}

    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.parametrize(
    "path,limit",
    [
        ("/v1/ai/chat", 262144),
        ("/v1/credential-sessions", 8192),
    ],
)
def test_exact_body_limit(client, path, limit):
    response = client.post(
        path,
        content=b"x" * limit,
    )

    assert response.status_code == 200
    assert response.json()["length"] == limit
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "path,limit",
    [
        ("/v1/ai/chat", 262144),
        ("/v1/credential-sessions", 8192),
    ],
)
def test_oversized_body(client, path, limit):
    response = client.post(
        path,
        content=b"x" * (limit + 1),
    )

    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"
    assert (
        response.json()["detail"]["code"]
        == "body_too_large"
    )


def test_usage_no_cache(client):
    response = client.get("/v1/usage")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"


def test_existing_health_unaffected(client):
    response = client.get("/v1/health")

    assert response.status_code == 200
    assert "cache-control" not in response.headers
