import os

from .deletion_worker import process_next_job
from .trusted_cleanup_client import TrustedCleanupClient
from .trusted_cleanup_transport import (
    create_cleanup_socket_transport,
)


FORBIDDEN_ENVIRONMENT = (
    "STUDIO_CLEANUP_ISSUER_JWT_SECRET",
    "STUDIO_CLEANUP_ISSUER_DATABASE_URL",
    "STUDIO_CLEANUP_STORAGE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_SERVICE_KEY",
    "SERVICE_ROLE_KEY",
    "SERVICE_KEY",
    "AUTH_JWT_SECRET",
    "GOTRUE_JWT_SECRET",
    "SUPABASE_JWT_SECRET",
)


def validate_worker_environment() -> None:
    if any(
        name in os.environ
        for name in FORBIDDEN_ENVIRONMENT
    ):
        raise RuntimeError(
            "Unsafe deletion worker configuration."
        )

    database_url = os.getenv(
        "STUDIO_DELETION_DATABASE_URL", ""
    )

    if not database_url.strip():
        raise RuntimeError(
            "Deletion worker database unavailable."
        )


def run_once() -> str:
    """
    Process at most one durable deletion job.

    Storage operations must use the private trusted
    cleanup service. No direct storage fallback.
    """

    validate_worker_environment()

    adapter = TrustedCleanupClient(
        transport_factory=create_cleanup_socket_transport
    )

    return process_next_job(adapter)


if __name__ == "__main__":
    print(run_once())
