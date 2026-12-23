import errno
import os
import stat
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app import trusted_cleanup_server as server


@pytest.fixture
def metadata(monkeypatch):
    monkeypatch.setattr(
        server.os, "getuid", lambda: 10001, raising=False
    )
    monkeypatch.setattr(
        server.os, "getgid", lambda: 10001, raising=False
    )

    return SimpleNamespace(
        st_mode=stat.S_IFSOCK | 0o660,
        st_uid=10001,
        st_gid=10001,
        st_nlink=1,
        st_dev=10,
        st_ino=20,
    )


@pytest.fixture
def probe(monkeypatch):
    # Simulate the POSIX socket constant on Windows.
    monkeypatch.setattr(
        server.socket, "AF_UNIX", 1, raising=False
    )

    instance = MagicMock()
    factory = MagicMock()
    factory.return_value.__enter__.return_value = instance

    monkeypatch.setattr(
        server.socket, "socket", factory
    )

    return instance


def test_missing_socket_is_safe(monkeypatch, probe):
    path = MagicMock(spec=Path)
    path.lstat.side_effect = FileNotFoundError

    server.remove_stale_socket(path)

    path.unlink.assert_not_called()
    probe.connect.assert_not_called()


def test_verified_stale_socket_removed(metadata, probe):
    path = MagicMock(spec=Path)
    path.lstat.return_value = metadata

    probe.connect.side_effect = ConnectionRefusedError(
        errno.ECONNREFUSED, "refused"
    )

    server.remove_stale_socket(path)

    path.unlink.assert_called_once_with()


def test_live_socket_preserved(metadata, probe):
    path = MagicMock(spec=Path)
    path.lstat.return_value = metadata

    with pytest.raises(RuntimeError, match="already active"):
        server.remove_stale_socket(path)

    path.unlink.assert_not_called()


@pytest.mark.parametrize(
    "field,value",
    [
        ("st_mode", stat.S_IFREG | 0o660),
        ("st_mode", stat.S_IFLNK | 0o777),
        ("st_mode", stat.S_IFDIR | 0o750),
        ("st_mode", stat.S_IFSOCK | 0o666),
        ("st_mode", stat.S_IFSOCK | 0o600),
        ("st_uid", 0),
        ("st_uid", 10002),
        ("st_gid", 0),
        ("st_gid", 10002),
        ("st_nlink", 2),
    ],
)
def test_unsafe_socket_preserved(
    metadata, probe, field, value
):
    setattr(metadata, field, value)

    path = MagicMock(spec=Path)
    path.lstat.return_value = metadata

    with pytest.raises(RuntimeError, match="Unsafe existing"):
        server.remove_stale_socket(path)

    path.unlink.assert_not_called()
    probe.connect.assert_not_called()


@pytest.mark.parametrize(
    "error_code",
    [
        errno.EACCES,
        errno.EPERM,
        errno.ENOENT,
        errno.ETIMEDOUT,
        errno.EAGAIN,
        errno.EIO,
    ],
)
def test_ambiguous_socket_failure_preserved(
    metadata, probe, error_code
):
    path = MagicMock(spec=Path)
    path.lstat.return_value = metadata

    probe.connect.side_effect = OSError(
        error_code, "unavailable"
    )

    with pytest.raises(RuntimeError, match="state unavailable"):
        server.remove_stale_socket(path)

    path.unlink.assert_not_called()


@pytest.mark.parametrize(
    "field,value",
    [
        ("st_ino", 21),
        ("st_dev", 11),
        ("st_uid", 10002),
        ("st_gid", 10002),
        ("st_mode", stat.S_IFSOCK | 0o666),
        ("st_nlink", 2),
    ],
)
def test_replaced_socket_preserved(
    metadata, probe, field, value
):
    changed = SimpleNamespace(**vars(metadata))
    setattr(changed, field, value)

    path = MagicMock(spec=Path)
    path.lstat.side_effect = [metadata, changed]

    probe.connect.side_effect = ConnectionRefusedError(
        errno.ECONNREFUSED, "refused"
    )

    with pytest.raises(RuntimeError, match="changed"):
        server.remove_stale_socket(path)

    path.unlink.assert_not_called()


def test_socket_disappears_during_probe(metadata, probe):
    path = MagicMock(spec=Path)
    path.lstat.side_effect = [
        metadata,
        FileNotFoundError(),
    ]

    probe.connect.side_effect = ConnectionRefusedError(
        errno.ECONNREFUSED, "refused"
    )

    with pytest.raises(FileNotFoundError):
        server.remove_stale_socket(path)

    path.unlink.assert_not_called()


def test_server_holds_lock_during_execution(monkeypatch):
    events = []

    from contextlib import contextmanager

    @contextmanager
    def lock():
        events.append("lock")
        try:
            yield
        finally:
            events.append("unlock")

    monkeypatch.setattr(
        server,
        "validate_socket_directory",
        lambda: events.append("validate"),
    )
    monkeypatch.setattr(server, "acquire_server_lock", lock)
    monkeypatch.setattr(
        server,
        "serve_locked",
        lambda: events.append("serve"),
    )

    server.serve()

    assert events == [
        "validate", "lock", "serve", "unlock"
    ]


def test_lock_failure_prevents_server_start(monkeypatch):
    from contextlib import contextmanager

    @contextmanager
    def lock():
        raise RuntimeError("Lock unavailable")
        yield

    start = MagicMock()

    monkeypatch.setattr(
        server,
        "validate_socket_directory",
        lambda: None,
    )
    monkeypatch.setattr(server, "acquire_server_lock", lock)
    monkeypatch.setattr(server, "serve_locked", start)

    with pytest.raises(RuntimeError, match="Lock unavailable"):
        server.serve()

    start.assert_not_called()
