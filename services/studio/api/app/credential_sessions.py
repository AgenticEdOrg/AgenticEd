from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from threading import RLock
from uuid import UUID, uuid4


class CredentialError(RuntimeError):
    pass


class CredentialRejected(CredentialError):
    pass


class CredentialUnavailable(CredentialError):
    pass


class CredentialCapacityExceeded(CredentialError):
    pass


@dataclass(frozen=True, slots=True)
class CredentialSession:
    session_id: UUID
    workspace_id: UUID
    user_id: UUID
    auth_session_id: UUID
    provider_id: str
    created_at: datetime
    expires_at: datetime


@dataclass(frozen=True, slots=True)
class _CredentialRecord:
    session: CredentialSession
    secret: str = field(repr=False)


class InMemoryCredentialManager:
    """Temporary mock-only credential sessions."""

    ALLOWED_PROVIDERS = frozenset({"mock"})
    MAX_TTL_SECONDS = 3600
    MAX_SECRET_LENGTH = 4096
    MAX_SESSIONS = 1000
    MAX_SESSIONS_PER_WORKSPACE = 5

    def __init__(self):
        self._lock = RLock()
        self._records = {}

    @staticmethod
    def _now():
        return datetime.now(timezone.utc)

    def _purge_expired(self, now):
        expired = [
            session_id
            for session_id, record in self._records.items()
            if record.session.expires_at <= now
        ]

        for session_id in expired:
            del self._records[session_id]

    @staticmethod
    def _validate_identity(
        workspace_id,
        user_id,
        auth_session_id,
    ):
        if not all(
            isinstance(value, UUID)
            for value in (
                workspace_id,
                user_id,
                auth_session_id,
            )
        ):
            raise CredentialRejected("Invalid identity.")

    def create(
        self,
        workspace_id: UUID,
        user_id: UUID,
        auth_session_id: UUID,
        provider_id: str,
        secret: str,
        ttl_seconds: int = 900,
    ) -> CredentialSession:

        self._validate_identity(
            workspace_id,
            user_id,
            auth_session_id,
        )

        if (
            type(provider_id) is not str
            or provider_id not in self.ALLOWED_PROVIDERS
        ):
            raise CredentialRejected("Unsupported provider.")

        if (
            type(secret) is not str
            or not 1 <= len(secret) <= self.MAX_SECRET_LENGTH
            or any(not 33 <= ord(c) <= 126 for c in secret)
        ):
            raise CredentialRejected("Invalid credential.")

        if not secret.startswith("mock-test-"):
            raise CredentialRejected(
                "Only synthetic mock credentials are allowed."
            )

        if (
            type(ttl_seconds) is not int
            or not 1 <= ttl_seconds <= self.MAX_TTL_SECONDS
        ):
            raise CredentialRejected("Invalid session lifetime.")

        with self._lock:
            now = self._now()
            self._purge_expired(now)

            if len(self._records) >= self.MAX_SESSIONS:
                raise CredentialCapacityExceeded(
                    "Credential capacity exceeded."
                )

            workspace_count = sum(
                record.session.workspace_id == workspace_id
                for record in self._records.values()
            )

            if workspace_count >= self.MAX_SESSIONS_PER_WORKSPACE:
                raise CredentialCapacityExceeded(
                    "Workspace credential capacity exceeded."
                )

            session = CredentialSession(
                session_id=uuid4(),
                workspace_id=workspace_id,
                user_id=user_id,
                auth_session_id=auth_session_id,
                provider_id=provider_id,
                created_at=now,
                expires_at=now + timedelta(
                    seconds=ttl_seconds
                ),
            )

            self._records[session.session_id] = (
                _CredentialRecord(
                    session=session,
                    secret=secret,
                )
            )

            return session

    def _get(
        self,
        workspace_id,
        user_id,
        auth_session_id,
        session_id,
    ):
        self._validate_identity(
            workspace_id,
            user_id,
            auth_session_id,
        )

        self._purge_expired(self._now())

        if not isinstance(session_id, UUID):
            raise CredentialUnavailable(
                "Credential session unavailable."
            )

        record = self._records.get(session_id)

        if (
            record is None
            or record.session.workspace_id != workspace_id
            or record.session.user_id != user_id
            or record.session.auth_session_id != auth_session_id
        ):
            raise CredentialUnavailable(
                "Credential session unavailable."
            )

        return record

    def resolve(
        self,
        workspace_id: UUID,
        user_id: UUID,
        auth_session_id: UUID,
        session_id: UUID,
        provider_id: str,
    ) -> str:

        with self._lock:
            record = self._get(
                workspace_id,
                user_id,
                auth_session_id,
                session_id,
            )

            if record.session.provider_id != provider_id:
                raise CredentialUnavailable(
                    "Credential session unavailable."
                )

            return record.secret

    def revoke(
        self,
        workspace_id: UUID,
        user_id: UUID,
        auth_session_id: UUID,
        session_id: UUID,
    ) -> None:

        with self._lock:
            record = self._get(
                workspace_id,
                user_id,
                auth_session_id,
                session_id,
            )

            del self._records[record.session.session_id]

    def revoke_workspace(
        self,
        workspace_id: UUID,
    ) -> int:
        """Internal trusted workspace cleanup operation."""

        with self._lock:
            self._purge_expired(self._now())

            matching = [
                session_id
                for session_id, record in self._records.items()
                if record.session.workspace_id == workspace_id
            ]

            for session_id in matching:
                del self._records[session_id]

            return len(matching)

    def clear(self):
        """Internal shutdown cleanup operation."""

        with self._lock:
            self._records.clear()
