from datetime import datetime, timezone
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app import main
from app.database import DatabaseUnavailable
from app.experiment_execution import (
    ExperimentRejected,
    ExperimentUnavailable,
)
from app.run_schemas import SavedRun, SavedRunList
from app.workspace import CurrentWorkspace, get_current_workspace


WORKSPACE_A = uuid4()
WORKSPACE_B = uuid4()
RUN_ID = uuid4()

PAYLOAD = {
    "experiment_id": "scores-to-probabilities",
    "schema_version": "1.0.0",
    "parameters": {"scores": [2, 1, 0]},
}


@pytest.fixture
def client():
    main.app.dependency_overrides[get_current_workspace] = (
        lambda: CurrentWorkspace(
            workspace_id=WORKSPACE_A,
            workspace_name="Test Workspace",
            role="owner",
        )
    )

    try:
        yield TestClient(main.app)
    finally:
        main.app.dependency_overrides.clear()


def sample_run(workspace_id=WORKSPACE_A):
    return SavedRun(
        id=RUN_ID,
        workspace_id=workspace_id,
        **PAYLOAD,
        result={
            "maximum": 2.0,
            "shifted": [0.0, -1.0, -2.0],
            "exponentials": [
                1.0,
                0.36787944117144233,
                0.1353352832366127,
            ],
            "denominator": 1.5032147244080551,
            "probabilities": [
                0.6652409557748218,
                0.24472847105479764,
                0.09003057317038046,
            ],
            "sum": 1.0,
        },
        evidence_type="illustrative",
        execution_type="server",
        created_at=datetime.now(timezone.utc),
    )


def test_create_run(client, monkeypatch):
    def create(workspace_id, request):
        assert workspace_id == WORKSPACE_A
        assert request.parameters.scores == [2, 1, 0]
        return sample_run()

    monkeypatch.setattr(main, "create_saved_run", create)

    response = client.post("/v1/runs", json=PAYLOAD)

    assert response.status_code == 201
    assert response.json()["workspace_id"] == str(WORKSPACE_A)


def test_list_runs(client, monkeypatch):
    def list_runs(workspace_id, limit, offset):
        assert workspace_id == WORKSPACE_A
        assert limit == 10
        assert offset == 0
        return SavedRunList(
            items=[sample_run()],
            limit=limit,
            offset=offset,
        )

    monkeypatch.setattr(main, "list_saved_runs", list_runs)

    response = client.get("/v1/runs?limit=10")

    assert response.status_code == 200
    assert len(response.json()["items"]) == 1


def test_get_run(client, monkeypatch):
    def get_run(workspace_id, run_id):
        assert workspace_id == WORKSPACE_A
        assert run_id == RUN_ID
        return sample_run()

    monkeypatch.setattr(main, "get_saved_run", get_run)

    response = client.get(f"/v1/runs/{RUN_ID}")

    assert response.status_code == 200
    assert response.json()["id"] == str(RUN_ID)


def test_delete_run(client, monkeypatch):
    def delete_run(workspace_id, run_id):
        assert workspace_id == WORKSPACE_A
        assert run_id == RUN_ID
        return True

    monkeypatch.setattr(main, "delete_saved_run", delete_run)

    response = client.delete(f"/v1/runs/{RUN_ID}")

    assert response.status_code == 204
    assert response.content == b""


@pytest.mark.parametrize("method", ["get", "delete"])
def test_missing_run(client, monkeypatch, method):
    monkeypatch.setattr(main, "get_saved_run", lambda *a: None)
    monkeypatch.setattr(main, "delete_saved_run", lambda *a: False)

    response = getattr(client, method)(f"/v1/runs/{RUN_ID}")

    assert response.status_code == 404


@pytest.mark.parametrize("field", [
    "workspace_id", "result", "user_id", "execution_type"
])
def test_reject_injected_fields(client, monkeypatch, field):
    def forbidden(*args):
        pytest.fail("Invalid request reached database operation")

    monkeypatch.setattr(main, "create_saved_run", forbidden)

    response = client.post(
        "/v1/runs",
        json={**PAYLOAD, field: "injected"},
    )

    assert response.status_code == 422


@pytest.mark.parametrize("query", [
    "limit=0",
    "limit=101",
    "offset=-1",
    "offset=10001",
])
def test_invalid_pagination(client, query):
    response = client.get(f"/v1/runs?{query}")
    assert response.status_code == 422


@pytest.mark.parametrize("method", ["get", "delete"])
def test_invalid_uuid(client, method):
    response = getattr(client, method)("/v1/runs/not-a-uuid")
    assert response.status_code == 422


@pytest.mark.parametrize("error,expected", [
    (ExperimentRejected, 422),
    (ExperimentUnavailable, 503),
    (DatabaseUnavailable, 503),
])
def test_create_errors(client, monkeypatch, error, expected):
    def fail(*args):
        raise error("sensitive internal information")

    monkeypatch.setattr(main, "create_saved_run", fail)

    response = client.post("/v1/runs", json=PAYLOAD)

    assert response.status_code == expected
    assert "sensitive internal information" not in response.text


@pytest.mark.parametrize("method,path", [
    ("post", "/v1/runs"),
    ("get", "/v1/runs"),
    ("get", f"/v1/runs/{RUN_ID}"),
    ("delete", f"/v1/runs/{RUN_ID}"),
])
def test_authentication_required(method, path):
    with TestClient(main.app) as client:
        kwargs = {"json": PAYLOAD} if method == "post" else {}
        response = getattr(client, method)(path, **kwargs)

    assert response.status_code == 401


def test_workspace_spoofing(client, monkeypatch):
    def list_runs(workspace_id, limit, offset):
        assert workspace_id == WORKSPACE_A
        return SavedRunList(items=[], limit=limit, offset=offset)

    monkeypatch.setattr(main, "list_saved_runs", list_runs)

    response = client.get(
        f"/v1/runs?workspace_id={WORKSPACE_B}",
        headers={"X-Workspace-Id": str(WORKSPACE_B)},
    )

    assert response.status_code == 200
