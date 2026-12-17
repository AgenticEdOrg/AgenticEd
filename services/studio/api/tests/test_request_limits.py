import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.mark.parametrize("size", [16385, 32768, 100000])
def test_oversized_request(size):
    with TestClient(app) as client:
        response = client.post(
            "/v1/runs",
            content=b"x" * size,
            headers={"Content-Type": "application/json"},
        )

    assert response.status_code == 413
    assert response.json() == {
        "detail": "Request body too large."
    }


def test_streamed_oversized_request():
    def chunks():
        for _ in range(5):
            yield b"x" * 4096

    with TestClient(app) as client:
        response = client.post(
            "/v1/runs",
            content=chunks(),
            headers={"Content-Type": "application/json"},
        )

    assert response.status_code == 413


def test_normal_request_requires_authentication():
    with TestClient(app) as client:
        response = client.post(
            "/v1/runs",
            json={
                "experiment_id": "scores-to-probabilities",
                "schema_version": "1.0.0",
                "parameters": {"scores": [2, 1, 0]},
            },
        )

    assert response.status_code == 401


def test_health_endpoint_unaffected():
    with TestClient(app) as client:
        response = client.get("/v1/health")

    assert response.status_code == 200
