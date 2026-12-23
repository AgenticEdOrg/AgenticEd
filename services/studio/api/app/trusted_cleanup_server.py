import asyncio
import errno
import os
import signal
import socket
import stat
from contextlib import contextmanager
from pathlib import Path

import uvicorn

from .trusted_cleanup_runtime import create_app

from .trusted_cleanup_transport import (
    CLEANUP_SOCKET_DIRECTORY,
    CLEANUP_SOCKET_PATH,
)


class CleanupServer(uvicorn.Server):

    @contextmanager
    def capture_signals(self):

        signals = (
            signal.SIGINT,
            signal.SIGTERM,
        )

        original_handlers = {}

        try:
            for sig in signals:
                original_handlers[sig] = signal.signal(
                    sig,
                    self.handle_exit,
                )

            yield

        finally:
            for sig, handler in original_handlers.items():
                signal.signal(sig, handler)



def validate_socket_directory() -> None:

    if os.name != "posix":
        raise RuntimeError(
            "Unsupported cleanup server platform."
        )

    if os.getuid() == 0:
        raise RuntimeError(
            "Root cleanup server execution forbidden."
        )

    directory = Path(CLEANUP_SOCKET_DIRECTORY)

    info = directory.lstat()

    if not stat.S_ISDIR(info.st_mode):
        raise RuntimeError(
            "Invalid cleanup socket directory."
        )

    if info.st_uid != os.getuid():
        raise RuntimeError(
            "Invalid cleanup directory ownership."
        )

    if info.st_gid != os.getgid():
        raise RuntimeError(
            "Invalid cleanup directory group."
        )

    if stat.S_IMODE(info.st_mode) != 0o750:
        raise RuntimeError(
            "Unsafe cleanup directory permissions."
        )



@contextmanager
def acquire_server_lock():
    """Hold an exclusive lock for the entire server lifetime."""

    import fcntl

    lock_path = Path(CLEANUP_SOCKET_DIRECTORY) / "server.lock"

    flags = (
        os.O_CREAT
        | os.O_RDWR
        | os.O_NOFOLLOW
        | os.O_CLOEXEC
        | os.O_NONBLOCK
    )

    descriptor = os.open(lock_path, flags, 0o600)

    try:
        info = os.fstat(descriptor)

        if (
            not stat.S_ISREG(info.st_mode)
            or info.st_uid != os.getuid()
            or info.st_gid != os.getgid()
            or stat.S_IMODE(info.st_mode) != 0o600
            or info.st_nlink != 1
        ):
            raise RuntimeError(
                "Unsafe cleanup server lock."
            )

        try:
            fcntl.flock(
                descriptor,
                fcntl.LOCK_EX | fcntl.LOCK_NB,
            )
        except BlockingIOError:
            raise RuntimeError(
                "Cleanup server already running."
            ) from None

        current = lock_path.lstat()

        if (
            current.st_dev != info.st_dev
            or current.st_ino != info.st_ino
        ):
            raise RuntimeError(
                "Cleanup server lock changed."
            )

        yield

    finally:
        os.close(descriptor)


def remove_stale_socket(socket_path: Path) -> None:
    """Remove only a verified stale socket under the server lock."""

    try:
        info = socket_path.lstat()
    except FileNotFoundError:
        return

    if (
        not stat.S_ISSOCK(info.st_mode)
        or info.st_uid != os.getuid()
        or info.st_gid != os.getgid()
        or stat.S_IMODE(info.st_mode) != 0o660
        or info.st_nlink != 1
    ):
        raise RuntimeError(
            "Unsafe existing cleanup socket."
        )

    with socket.socket(
        socket.AF_UNIX,
        socket.SOCK_STREAM,
    ) as probe:

        probe.settimeout(1.0)

        try:
            probe.connect(str(socket_path))
        except OSError as error:
            if error.errno != errno.ECONNREFUSED:
                raise RuntimeError(
                    "Cleanup socket state unavailable."
                ) from None
        else:
            raise RuntimeError(
                "Cleanup socket already active."
            )

    current = socket_path.lstat()

    if (
        current.st_dev != info.st_dev
        or current.st_ino != info.st_ino
        or current.st_mode != info.st_mode
        or current.st_uid != info.st_uid
        or current.st_gid != info.st_gid
        or current.st_nlink != 1
    ):
        raise RuntimeError(
            "Cleanup socket changed during recovery."
        )

    socket_path.unlink()


def serve() -> None:

    validate_socket_directory()

    with acquire_server_lock():
        serve_locked()


def serve_locked() -> None:

    app = create_app()

    socket_path = Path(CLEANUP_SOCKET_PATH)

    remove_stale_socket(socket_path)

    listener = socket.socket(
        socket.AF_UNIX,
        socket.SOCK_STREAM,
    )

    created = False

    previous_umask = os.umask(0o117)

    try:
        listener.bind(str(socket_path))
        created = True

        os.chmod(socket_path, 0o660)

        info = socket_path.lstat()

        if (
            not stat.S_ISSOCK(info.st_mode)
            or info.st_uid != os.getuid()
            or info.st_gid != os.getgid()
            or stat.S_IMODE(info.st_mode) != 0o660
        ):
            raise RuntimeError(
                "Unsafe cleanup socket configuration."
            )

        listener.listen(16)

        print(
            "Trusted cleanup socket ready",
            flush=True,
        )

        server = CleanupServer(
            uvicorn.Config(
                app,
                log_level="warning",
                access_log=False,
                lifespan="off",
                proxy_headers=False,
                workers=1,
                timeout_keep_alive=5,
                timeout_graceful_shutdown=30,
            )
        )

        async def run_server() -> None:
            try:
                await server.serve(sockets=[listener])
            finally:
                listener.close()

                if created:
                    socket_path.unlink(missing_ok=True)

        asyncio.run(run_server())

    finally:
        os.umask(previous_umask)

        listener.close()

        if created:
            socket_path.unlink(missing_ok=True)


if __name__ == "__main__":
    serve()
