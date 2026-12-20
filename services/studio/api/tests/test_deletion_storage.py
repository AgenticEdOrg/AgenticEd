from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app.deletion_storage import (
    StorageCleanupContext,
    StorageCleanupError,
    validate_storage_objects,
    cleanup_storage_batch,
)


WORKSPACE_A = uuid4()
WORKSPACE_B = uuid4()

CONTEXT = StorageCleanupContext(
    job_id=uuid4(),
    workspace_id=WORKSPACE_A,
    lease_token=uuid4(),
)


def object_row(name, bucket="studio-private"):
    return {
        "bucket_id": bucket,
        "object_name": name,
    }


def test_valid_workspace_objects():
    names = (
        f"{WORKSPACE_A}/papers/file.pdf",
        f"{WORKSPACE_A}/exports/notebook.ipynb",
    )

    rows = [object_row(name) for name in names]

    assert validate_storage_objects(
        WORKSPACE_A, rows
    ) == names


def test_cross_workspace_rejected():
    with pytest.raises(StorageCleanupError):
        validate_storage_objects(
            WORKSPACE_A,
            [object_row(f"{WORKSPACE_B}/file.pdf")],
        )


def test_wrong_bucket_rejected():
    with pytest.raises(StorageCleanupError):
        validate_storage_objects(
            WORKSPACE_A,
            [object_row(
                f"{WORKSPACE_A}/file.pdf",
                "public-bucket",
            )],
        )


@pytest.mark.parametrize(
    "suffix",
    [
        "../file.pdf",
        "papers/../../file.pdf",
        "%2e%2e/file.pdf",
        "papers\\file.pdf",
        "/file.pdf",
        "papers//file.pdf",
        "./file.pdf",
        "file\n.pdf",
        "file\x00.pdf",
        "file\x7f.pdf",
        "",
        "a" * 1025,
    ],
)
def test_unsafe_paths_rejected(suffix):
    with pytest.raises(StorageCleanupError):
        validate_storage_objects(
            WORKSPACE_A,
            [object_row(f"{WORKSPACE_A}/{suffix}")],
        )


def test_duplicate_objects_rejected():
    row = object_row(f"{WORKSPACE_A}/file.pdf")

    with pytest.raises(StorageCleanupError):
        validate_storage_objects(
            WORKSPACE_A, [row, row]
        )


def test_batch_limit_rejected():
    rows = [
        object_row(f"{WORKSPACE_A}/{i}.pdf")
        for i in range(101)
    ]

    with pytest.raises(StorageCleanupError):
        validate_storage_objects(WORKSPACE_A, rows)


def test_maximum_batch_accepted():
    rows = [
        object_row(f"{WORKSPACE_A}/{i}.pdf")
        for i in range(100)
    ]

    assert len(validate_storage_objects(
        WORKSPACE_A, rows
    )) == 100


@pytest.mark.parametrize(
    "row",
    [
        None,
        {},
        {"bucket_id": "studio-private"},
        object_row(None),
        object_row(123),
    ],
)
def test_invalid_records_rejected(row):
    with pytest.raises(StorageCleanupError):
        validate_storage_objects(WORKSPACE_A, [row])


def test_empty_batch():
    adapter = MagicMock()

    assert cleanup_storage_batch(
        adapter, CONTEXT, []
    ) == 0

    adapter.remove_objects.assert_not_called()


def test_valid_batch_delegated():
    adapter = MagicMock()
    name = f"{WORKSPACE_A}/file.pdf"

    assert cleanup_storage_batch(
        adapter,
        CONTEXT,
        [object_row(name)],
    ) == 1

    adapter.remove_objects.assert_called_once_with(
        CONTEXT,
        "studio-private",
        (name,),
    )


def test_mixed_workspace_batch_never_deleted():
    adapter = MagicMock()

    rows = [
        object_row(f"{WORKSPACE_A}/file.pdf"),
        object_row(f"{WORKSPACE_B}/file.pdf"),
    ]

    with pytest.raises(StorageCleanupError):
        cleanup_storage_batch(
            adapter, CONTEXT, rows
        )

    adapter.remove_objects.assert_not_called()


def test_adapter_failure_propagates():
    adapter = MagicMock()

    adapter.remove_objects.side_effect = (
        StorageCleanupError("Synthetic failure")
    )

    with pytest.raises(StorageCleanupError):
        cleanup_storage_batch(
            adapter,
            CONTEXT,
            [object_row(f"{WORKSPACE_A}/file.pdf")],
        )


def test_context_lease_token_hidden():
    assert str(CONTEXT.lease_token) not in repr(CONTEXT)
    assert "lease_token" not in repr(CONTEXT)


def test_context_is_immutable():
    from dataclasses import FrozenInstanceError

    with pytest.raises(FrozenInstanceError):
        CONTEXT.workspace_id = WORKSPACE_B


def test_adapter_receives_authorization_context():
    adapter = MagicMock()
    name = f"{WORKSPACE_A}/paper.pdf"

    cleanup_storage_batch(
        adapter,
        CONTEXT,
        [object_row(name)],
    )

    received = adapter.remove_objects.call_args.args[0]

    assert received.job_id == CONTEXT.job_id
    assert received.workspace_id == WORKSPACE_A
    assert received.lease_token == CONTEXT.lease_token