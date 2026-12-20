import signal
from unittest.mock import patch

import pytest
import uvicorn

from app.trusted_cleanup_server import CleanupServer


@pytest.fixture
def server():
    return CleanupServer(
        uvicorn.Config(
            "unused:app",
            lifespan="off",
        )
    )


@pytest.mark.parametrize(
    "shutdown_signal",
    [signal.SIGTERM, signal.SIGINT],
)
def test_shutdown_signal_sets_exit_flag(
    server,
    shutdown_signal,
):
    with server.capture_signals():
        server.handle_exit(shutdown_signal, None)
        assert server.should_exit is True


def test_signal_handlers_installed(server):
    with server.capture_signals():
        assert (
            signal.getsignal(signal.SIGTERM)
            == server.handle_exit
        )
        assert (
            signal.getsignal(signal.SIGINT)
            == server.handle_exit
        )


def test_shutdown_signal_not_replayed(server):
    with patch("signal.raise_signal") as replay:
        with server.capture_signals():
            server.handle_exit(signal.SIGTERM, None)

        replay.assert_not_called()


def test_original_handlers_restored(server):
    signals = (
        signal.SIGTERM,
        signal.SIGINT,
    )

    original = {
        sig: signal.getsignal(sig)
        for sig in signals
    }

    with server.capture_signals():
        pass

    for sig in signals:
        assert signal.getsignal(sig) == original[sig]


def test_handlers_restored_after_exception(server):
    signals = (
        signal.SIGTERM,
        signal.SIGINT,
    )

    original = {
        sig: signal.getsignal(sig)
        for sig in signals
    }

    with pytest.raises(
        RuntimeError,
        match="Synthetic failure",
    ):
        with server.capture_signals():
            raise RuntimeError("Synthetic failure")

    for sig in signals:
        assert signal.getsignal(sig) == original[sig]


def test_repeated_signal_capture(server):
    original = signal.getsignal(signal.SIGTERM)

    for _ in range(3):
        with server.capture_signals():
            assert (
                signal.getsignal(signal.SIGTERM)
                == server.handle_exit
            )

        assert (
            signal.getsignal(signal.SIGTERM)
            == original
        )


def test_second_interrupt_requests_forced_exit(server):
    with server.capture_signals():
        server.handle_exit(signal.SIGINT, None)

        assert server.should_exit is True
        assert server.force_exit is False

        server.handle_exit(signal.SIGINT, None)

        assert server.force_exit is True
