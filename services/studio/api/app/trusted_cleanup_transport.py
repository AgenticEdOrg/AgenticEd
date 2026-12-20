import os
import stat
from pathlib import Path

import httpx

from .deletion_storage import StorageCleanupError


PLATFORM_NAME = os.name

CLEANUP_SOCKET_DIRECTORY = "/run/studio-cleanup"

CLEANUP_SOCKET_PATH = (
    "/run/studio-cleanup/cleanup.sock"
)


def create_cleanup_socket_transport() -> httpx.HTTPTransport:
    """
    Worker-side private Unix socket transport.

    No configurable remote URL, proxy or TCP fallback.
    """

    if PLATFORM_NAME != "posix":
        raise StorageCleanupError(
            "Private cleanup transport unavailable."
        )

    try:
        directory_info = (
            Path(CLEANUP_SOCKET_DIRECTORY).lstat()
        )

        socket_info = Path(CLEANUP_SOCKET_PATH).lstat()

    except OSError:
        raise StorageCleanupError(
            "Private cleanup socket unavailable."
        ) from None

    if not stat.S_ISDIR(directory_info.st_mode):
        raise StorageCleanupError(
            "Invalid cleanup socket directory."
        )

    if not stat.S_ISSOCK(socket_info.st_mode):
        raise StorageCleanupError(
            "Invalid cleanup socket."
        )

    if (
        stat.S_IMODE(directory_info.st_mode) != 0o750
        or stat.S_IMODE(socket_info.st_mode) != 0o660
    ):
        raise StorageCleanupError(
            "Unsafe cleanup socket permissions."
        )

    if (
        directory_info.st_uid != 10001
        or socket_info.st_uid != 10001
        or directory_info.st_gid != 10001
        or socket_info.st_gid != 10001
    ):
        raise StorageCleanupError(
            "Invalid cleanup socket ownership."
        )

    return httpx.HTTPTransport(
        uds=str(CLEANUP_SOCKET_PATH),
        retries=0,
        trust_env=False,
    )
