"""Bounded process supervision for the deletion worker."""

import subprocess
import sys

from .deletion_worker_runtime import (
    validate_worker_environment,
)


HARD_WORKER_TIMEOUT_SECONDS = 150.0
WORKER_TIMEOUT_EXIT_CODE = 124


def run_supervised() -> int:
    """Run one worker process with a bounded execution time."""

    validate_worker_environment()

    try:
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "app.deletion_worker_runtime",
            ],
            stdin=subprocess.DEVNULL,
            timeout=HARD_WORKER_TIMEOUT_SECONDS,
            check=False,
        )

    except subprocess.TimeoutExpired:
        print(
            "Deletion worker exceeded process timeout.",
            file=sys.stderr,
        )

        return WORKER_TIMEOUT_EXIT_CODE

    return result.returncode


if __name__ == "__main__":
    raise SystemExit(run_supervised())
