from dataclasses import dataclass, field
from typing import Protocol
from uuid import UUID


PRIVATE_BUCKET = "studio-private"
MAX_BATCH_SIZE = 100


class StorageCleanupError(RuntimeError):
    pass


@dataclass(frozen=True)
class StorageCleanupContext:
    job_id: UUID
    workspace_id: UUID
    lease_token: UUID = field(repr=False)


class StorageCleanupAdapter(Protocol):
    def remove_objects(
        self,
        context: StorageCleanupContext,
        bucket_id: str,
        object_names: tuple[str, ...],
    ) -> None:
        ...


def validate_storage_objects(
    workspace_id: UUID,
    rows: list[dict],
) -> tuple[str, ...]:
    if len(rows) > MAX_BATCH_SIZE:
        raise StorageCleanupError(
            "Storage cleanup batch exceeds limit."
        )

    prefix = f"{workspace_id}/"
    names = []

    for row in rows:
        if not isinstance(row, dict):
            raise StorageCleanupError(
                "Invalid storage object record."
            )

        bucket = row.get("bucket_id")
        name = row.get("object_name")

        if bucket != PRIVATE_BUCKET:
            raise StorageCleanupError(
                "Unexpected storage bucket."
            )

        if (
            not isinstance(name, str)
            or not name.startswith(prefix)
            or len(name) <= len(prefix)
            or len(name.encode("utf-8")) > 1024
            or "\\" in name
            or "%" in name
            or any(
                ord(char) < 32 or ord(char) == 127
                for char in name
            )
            or any(
                part in ("", ".", "..")
                for part in name.split("/")
            )
        ):
            raise StorageCleanupError(
                "Invalid workspace storage path."
            )

        if name in names:
            raise StorageCleanupError(
                "Duplicate storage object."
            )

        names.append(name)

    return tuple(names)


def cleanup_storage_batch(
    adapter: StorageCleanupAdapter,
    context: StorageCleanupContext,
    rows: list[dict],
) -> int:
    names = validate_storage_objects(
        context.workspace_id,
        rows,
    )

    if not names:
        return 0

    adapter.remove_objects(
        context,
        PRIVATE_BUCKET,
        names,
    )

    return len(names)
