from dataclasses import dataclass, field
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings


bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    access_token: str = field(default="", repr=False)


def _is_valid_bearer_token(token: str) -> bool:
    return bool(token) and not any(
        ch.isspace() or ord(ch) < 32 or ord(ch) == 127
        for ch in token
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> AuthenticatedUser:

    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not _is_valid_bearer_token(credentials.credentials)
    ):
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        settings = get_settings()
    except RuntimeError:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from None

    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {credentials.credentials}",
    }

    try:
        async with httpx.AsyncClient(
            timeout=10.0,
            follow_redirects=False,
            trust_env=False,
        ) as client:
            response = await client.get(
                f"{settings.supabase_url}/auth/v1/user",
                headers=headers,
            )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Authentication service timed out.",
        ) from None
    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from None

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        )

    try:
        user = response.json()

        if (
            not isinstance(user, dict)
            or user.get("role") != "authenticated"
            or user.get("is_anonymous") is True
            or not user.get("email_confirmed_at")
            or not isinstance(user.get("id"), str)
        ):
            raise ValueError("Invalid user")

        user_id = UUID(user["id"])

    except (ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid authenticated user.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    return AuthenticatedUser(
        id=user_id,
        access_token=credentials.credentials,
    )
