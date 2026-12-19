from uuid import uuid4

import pytest

from app.workspace import CurrentWorkspace
from app.workspace_scope import workspace_cache_key


WORKSPACE_A = CurrentWorkspace(
    workspace_id=uuid4(),
    workspace_name="Workspace A",
    role="owner",
)

WORKSPACE_B = CurrentWorkspace(
    workspace_id=uuid4(),
    workspace_name="Workspace B",
    role="owner",
)

FINGERPRINT = "paper-v1:explain-attention"


def test_deterministic_cache_key():
    first = workspace_cache_key(
        WORKSPACE_A, "retrieval", FINGERPRINT
    )
    second = workspace_cache_key(
        WORKSPACE_A, "retrieval", FINGERPRINT
    )

    assert first == second


def test_cross_workspace_isolation():
    first = workspace_cache_key(
        WORKSPACE_A, "retrieval", FINGERPRINT
    )
    second = workspace_cache_key(
        WORKSPACE_B, "retrieval", FINGERPRINT
    )

    assert first != second


def test_namespace_isolation():
    keys = {
        workspace_cache_key(
            WORKSPACE_A, namespace, FINGERPRINT
        )
        for namespace in (
            "retrieval",
            "embedding",
            "explanation",
        )
    }

    assert len(keys) == 3


def test_different_fingerprints():
    first = workspace_cache_key(
        WORKSPACE_A, "retrieval", "paper-v1"
    )
    second = workspace_cache_key(
        WORKSPACE_A, "retrieval", "paper-v2"
    )

    assert first != second


def test_raw_fingerprint_not_exposed():
    key = workspace_cache_key(
        WORKSPACE_A, "explanation", FINGERPRINT
    )

    assert FINGERPRINT not in key


def test_workspace_prefix():
    key = workspace_cache_key(
        WORKSPACE_A, "retrieval", FINGERPRINT
    )

    assert key.startswith(
        f"studio:v1:{WORKSPACE_A.workspace_id}:retrieval:"
    )

    digest = key.rsplit(":", 1)[-1]

    assert len(digest) == 64
    assert all(c in "0123456789abcdef" for c in digest)


@pytest.mark.parametrize(
    "namespace",
    ["public", "unknown", "", None],
)
def test_invalid_namespace(namespace):
    with pytest.raises(ValueError):
        workspace_cache_key(
            WORKSPACE_A, namespace, FINGERPRINT
        )


@pytest.mark.parametrize(
    "fingerprint",
    ["", "   ", None, 123, "x" * 8193],
)
def test_invalid_fingerprint(fingerprint):
    with pytest.raises(ValueError):
        workspace_cache_key(
            WORKSPACE_A, "retrieval", fingerprint
        )


@pytest.mark.parametrize(
    "workspace",
    [None, str(uuid4()), {"workspace_id": str(uuid4())}],
)
def test_unverified_workspace_rejected(workspace):
    with pytest.raises(ValueError):
        workspace_cache_key(
            workspace, "retrieval", FINGERPRINT
        )


def test_invalid_workspace_identity():
    workspace = CurrentWorkspace.model_construct(
        workspace_id="invalid",
        workspace_name="Invalid",
        role="owner",
    )

    with pytest.raises(ValueError):
        workspace_cache_key(
            workspace, "retrieval", FINGERPRINT
        )


def test_non_owner_rejected():
    workspace = CurrentWorkspace.model_construct(
        workspace_id=uuid4(),
        workspace_name="Invalid role",
        role="viewer",
    )

    with pytest.raises(ValueError):
        workspace_cache_key(
            workspace, "retrieval", FINGERPRINT
        )


def test_maximum_fingerprint_length():
    key = workspace_cache_key(
        WORKSPACE_A, "retrieval", "x" * 8192
    )

    assert len(key.rsplit(":", 1)[-1]) == 64


def test_unicode_fingerprint():
    first = workspace_cache_key(
        WORKSPACE_A, "retrieval", "Research Kannada ಕನ್ನಡ"
    )
    second = workspace_cache_key(
        WORKSPACE_A, "retrieval", "Research Kannada ಕನ್ನಡ"
    )

    assert first == second
