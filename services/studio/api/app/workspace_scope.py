import hashlib
import json
from typing import Literal
from uuid import UUID

from .workspace import CurrentWorkspace


CacheNamespace = Literal[
    "retrieval",
    "embedding",
    "explanation",
]

ALLOWED_NAMESPACES = frozenset({
    "retrieval",
    "embedding",
    "explanation",
})


def workspace_cache_key(
    workspace: CurrentWorkspace,
    namespace: CacheNamespace,
    fingerprint: str,
) -> str:
    """Build a deterministic workspace-scoped cache key."""

    if not isinstance(workspace, CurrentWorkspace):
        raise ValueError("Verified workspace required.")

    if not isinstance(workspace.workspace_id, UUID):
        raise ValueError("Invalid workspace identity.")

    if workspace.role != "owner":
        raise ValueError("Workspace owner required.")

    if namespace not in ALLOWED_NAMESPACES:
        raise ValueError("Invalid cache namespace.")

    if (
        not isinstance(fingerprint, str)
        or not fingerprint.strip()
        or len(fingerprint) > 8192
    ):
        raise ValueError("Invalid cache fingerprint.")

    payload = json.dumps(
        [
            "v1",
            str(workspace.workspace_id),
            namespace,
            fingerprint,
        ],
        ensure_ascii=True,
        separators=(",", ":"),
    )

    digest = hashlib.sha256(
        payload.encode("utf-8")
    ).hexdigest()

    return (
        f"studio:v1:{workspace.workspace_id}:"
        f"{namespace}:{digest}"
    )
