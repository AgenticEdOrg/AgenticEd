import stat
from types import SimpleNamespace
from unittest.mock import patch

import pytest

from app import trusted_cleanup_transport as transport
from app.deletion_storage import StorageCleanupError


@pytest.fixture
def socket_metadata(monkeypatch):
    monkeypatch.setattr(
        transport,
        "PLATFORM_NAME",
        "posix",
    )

    directory = SimpleNamespace(
        st_mode=stat.S_IFDIR | 0o750,
        st_uid=10001,
        st_gid=10001,
    )

    socket = SimpleNamespace(
        st_mode=stat.S_IFSOCK | 0o660,
        st_uid=10001,
        st_gid=10001,
    )

    def fake_lstat(path):
        if path.name == "cleanup.sock":
            return socket

        return directory

    monkeypatch.setattr(
        transport.Path,
        "lstat",
        fake_lstat,
    )

    return directory, socket


def test_valid_private_socket(socket_metadata):
    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        result = transport.create_cleanup_socket_transport()

        factory.assert_called_once_with(
            uds="/run/studio-cleanup/cleanup.sock",
            retries=0,
            trust_env=False,
        )

        assert result is factory.return_value


@pytest.mark.parametrize(
    "index,attribute,value",
    [
        (0, "st_uid", 0),
        (0, "st_uid", 10002),
        (1, "st_uid", 0),
        (1, "st_uid", 10002),
        (0, "st_gid", 0),
        (0, "st_gid", 10002),
        (1, "st_gid", 0),
        (1, "st_gid", 10002),
    ],
)
def test_invalid_ownership_rejected(
    socket_metadata,
    index,
    attribute,
    value,
):
    setattr(
        socket_metadata[index],
        attribute,
        value,
    )

    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        with pytest.raises(
            StorageCleanupError,
            match="ownership",
        ):
            transport.create_cleanup_socket_transport()

        factory.assert_not_called()


@pytest.mark.parametrize(
    "index,mode",
    [
        (0, stat.S_IFDIR | 0o777),
        (0, stat.S_IFDIR | 0o770),
        (0, stat.S_IFDIR | 0o700),
        (0, stat.S_IFDIR | 0o755),
        (0, stat.S_IFDIR | 0o2750),
        (1, stat.S_IFSOCK | 0o666),
        (1, stat.S_IFSOCK | 0o600),
        (1, stat.S_IFSOCK | 0o770),
        (1, stat.S_IFSOCK | 0o640),
    ],
)
def test_invalid_permissions_rejected(
    socket_metadata,
    index,
    mode,
):
    socket_metadata[index].st_mode = mode

    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        with pytest.raises(
            StorageCleanupError,
            match="permissions",
        ):
            transport.create_cleanup_socket_transport()

        factory.assert_not_called()


@pytest.mark.parametrize(
    "index,mode",
    [
        (0, stat.S_IFREG | 0o750),
        (0, stat.S_IFLNK | 0o750),
        (1, stat.S_IFREG | 0o660),
        (1, stat.S_IFLNK | 0o660),
        (1, stat.S_IFDIR | 0o660),
    ],
)
def test_invalid_filesystem_type_rejected(
    socket_metadata,
    index,
    mode,
):
    socket_metadata[index].st_mode = mode

    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        with pytest.raises(StorageCleanupError):
            transport.create_cleanup_socket_transport()

        factory.assert_not_called()


def test_unsupported_platform_rejected(monkeypatch):
    monkeypatch.setattr(
        transport,
        "PLATFORM_NAME",
        "nt",
    )

    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        with pytest.raises(StorageCleanupError):
            transport.create_cleanup_socket_transport()

        factory.assert_not_called()


@pytest.mark.parametrize(
    "error",
    [
        FileNotFoundError,
        PermissionError,
        OSError,
    ],
)
def test_unavailable_socket_rejected(
    socket_metadata,
    monkeypatch,
    error,
):
    def failed_lstat(path):
        raise error("Synthetic filesystem failure")

    monkeypatch.setattr(
        transport.Path,
        "lstat",
        failed_lstat,
    )

    with patch.object(
        transport.httpx,
        "HTTPTransport",
    ) as factory:

        with pytest.raises(
            StorageCleanupError,
            match="unavailable",
        ):
            transport.create_cleanup_socket_transport()

        factory.assert_not_called()
