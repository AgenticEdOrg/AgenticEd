from uuid import uuid4

import pytest

from app.budget_contracts import BudgetRequest
from app.provider_contracts import (
    ProviderMode,
    ProviderUsage,
)
from test_gateway_api import (
    setup,
    chat_payload,
    embedding_payload,
    create_session,
)


@pytest.mark.parametrize(
    "mode",
    ["managed", "byok"],
)
@pytest.mark.parametrize(
    "endpoint",
    ["chat", "structured", "stream", "embeddings"],
)
def test_capability_token_accounting(
    setup, mode, endpoint
):
    client, state, budget, _ = setup

    session = (
        create_session(client)
        if mode == "byok"
        else None
    )

    if endpoint == "embeddings":
        payload = embedding_payload(mode, session)
        expected_input = 5
        expected_output = 0
    else:
        payload = chat_payload(mode, session)
        expected_input = 3
        expected_output = 8

    response = client.post(
        f"/v1/ai/{endpoint}",
        json=payload,
    )

    assert response.status_code == 200, response.text

    usage = client.get("/v1/usage").json()
    selected = usage[mode]

    assert selected["input_tokens"] == expected_input
    assert selected["output_tokens"] == expected_output
    assert selected["estimated_usage_requests"] == 1
    assert selected["reported_usage_requests"] == 0
    assert selected["unknown_usage_requests"] == 0
    assert selected["completed_requests"] == 1

    records = budget.list_workspace(
        state["identity"].workspace_id
    )

    assert len(records) == 1
    assert records[0].usage.input_tokens == expected_input
    assert records[0].usage.output_tokens == expected_output

    other = "byok" if mode == "managed" else "managed"

    assert usage[other]["input_tokens"] == 0
    assert usage[other]["output_tokens"] == 0


def test_accumulated_token_usage(setup):
    client, _, _, _ = setup

    for _ in range(3):
        response = client.post(
            "/v1/ai/chat",
            json=chat_payload(),
        )

        assert response.status_code == 200

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["input_tokens"] == 9
    assert usage["output_tokens"] == 24
    assert usage["estimated_usage_requests"] == 3


def test_duplicate_does_not_double_count(setup):
    client, _, _, _ = setup

    payload = chat_payload()

    assert client.post(
        "/v1/ai/chat",
        json=payload,
    ).status_code == 200

    assert client.post(
        "/v1/ai/chat",
        json=payload,
    ).status_code == 409

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["input_tokens"] == 3
    assert usage["output_tokens"] == 8
    assert usage["completed_requests"] == 1


def test_rejected_request_not_metered(setup):
    client, _, _, _ = setup

    response = client.post(
        "/v1/ai/chat",
        json=chat_payload("byok"),
    )

    assert response.status_code in (404, 422)

    usage = client.get("/v1/usage").json()["byok"]

    assert usage["input_tokens"] == 0
    assert usage["output_tokens"] == 0
    assert usage["estimated_usage_requests"] == 0


def reserve(budget, workspace):
    return budget.reserve(
        BudgetRequest(
            workspace_id=workspace,
            request_id=uuid4(),
            mode=ProviderMode.MANAGED,
            maximum_cost_microusd=100,
            price_version="mock-v1",
        )
    )


def test_unknown_usage_classification(setup):
    client, state, budget, _ = setup

    workspace = state["identity"].workspace_id
    record = reserve(budget, workspace)

    budget.dispatch(
        workspace,
        record.reservation_id,
    )

    budget.reconcile(
        workspace,
        record.reservation_id,
        19,
    )

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["unknown_usage_requests"] == 1
    assert usage["estimated_usage_requests"] == 0
    assert usage["reported_usage_requests"] == 0
    assert usage["completed_requests"] == 1


def test_reported_usage_classification(setup):
    client, state, budget, _ = setup

    workspace = state["identity"].workspace_id
    record = reserve(budget, workspace)

    budget.dispatch(
        workspace,
        record.reservation_id,
    )

    budget.reconcile(
        workspace,
        record.reservation_id,
        19,
        usage=ProviderUsage(
            input_tokens=3,
            output_tokens=8,
            source="reported",
        ),
    )

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["reported_usage_requests"] == 1
    assert usage["estimated_usage_requests"] == 0
    assert usage["input_tokens"] == 3
    assert usage["output_tokens"] == 8


def test_pending_usage_not_counted(setup):
    client, state, budget, _ = setup

    workspace = state["identity"].workspace_id

    reserve(budget, workspace)

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["pending_requests"] == 1
    assert usage["input_tokens"] == 0
    assert usage["output_tokens"] == 0
    assert usage["unknown_usage_requests"] == 0


def test_uncertain_usage_not_fabricated(setup):
    client, state, budget, _ = setup

    workspace = state["identity"].workspace_id
    record = reserve(budget, workspace)

    budget.dispatch(
        workspace,
        record.reservation_id,
    )

    budget.mark_uncertain(
        workspace,
        record.reservation_id,
    )

    usage = client.get("/v1/usage").json()["managed"]

    assert usage["uncertain_requests"] == 1
    assert usage["input_tokens"] == 0
    assert usage["output_tokens"] == 0
    assert usage["outstanding_cost_microusd"] == 100
