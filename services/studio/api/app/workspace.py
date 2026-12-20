from typing import Literal
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from .auth import AuthenticatedUser, _is_valid_bearer_token, get_current_user
from .config import get_settings


class CurrentWorkspace(BaseModel):
    """Validated current personal workspace for the authenticated user."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    workspace_id: UUID
    workspace_name: str = Field(min_length=1, max_length=200)
    role: Literal["owner"]


class _RpcWorkspaceRow(BaseModel):
    """Strict schema for a single row returned by studio_current_workspace()."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    workspace_id: UUID
    workspace_name: str = Field(min_length=1, max_length=200)
    member_role: Literal["owner"]

    @field_validator("workspace_id", mode="before")
    @classmethod
    def _validate_workspace_id(cls, value: object) -> object:
        if not isinstance(value, str):
            raise ValueError("workspace_id must be a UUID string.")
        return value

    @field_validator("workspace_name", mode="before")
    @classmethod
    def _validate_workspace_name(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("workspace_name must be a string.")
        cleaned = value.strip()
        if not cleaned or any(ord(ch) < 32 or ord(ch) == 127 for ch in cleaned):
            raise ValueError("workspace_name must be a non-empty printable string.")
        return cleaned

    @field_validator("member_role", mode="before")
    @classmethod
    def _validate_member_role(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("member_role must be a string.")
        return value


async def get_current_workspace(
    user: AuthenticatedUser = Depends(get_current_user),
) -> CurrentWorkspace:
    """Resolve the verified user's personal workspace via Supabase RPC."""

    if not _is_valid_bearer_token(user.access_token):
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
            detail="Workspace service unavailable.",
        ) from None

    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {user.access_token}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(
            timeout=10.0,
            follow_redirects=False,
            trust_env=False,
        ) as client:
            response = await client.post(
                f"{settings.supabase_url}/rest/v1/rpc/studio_current_workspace",
                headers=headers,
                json={},
            )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Workspace service timed out.",
        ) from None
    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Workspace service unavailable.",
        ) from None

    if response.status_code == 401:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if response.status_code == 403:
        raise HTTPException(
            status_code=403,
            detail="Workspace access denied.",
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=503,
            detail="Workspace service unavailable.",
        )

    try:
        payload = response.json()
    except ValueError:
        raise HTTPException(
            status_code=502,
            detail="Invalid response from workspace service.",
        ) from None

    if not isinstance(payload, list):
        raise HTTPException(
            status_code=502,
            detail="Invalid response from workspace service.",
        )

    if len(payload) == 0:
        raise HTTPException(
            status_code=403,
            detail="Workspace membership not found.",
        )

    if len(payload) != 1 or not isinstance(payload[0], dict):
        raise HTTPException(
            status_code=502,
            detail="Invalid response from workspace service.",
        )

    raw_row = payload[0]
    raw_role = raw_row.get("member_role")
    if isinstance(raw_role, str) and raw_role and raw_role != "owner":
        raise HTTPException(
            status_code=403,
            detail="Workspace owner role required.",
        )

    try:
        row = _RpcWorkspaceRow.model_validate(raw_row)
    except ValidationError:
        raise HTTPException(
            status_code=502,
            detail="Invalid response from workspace service.",
        ) from None

    return CurrentWorkspace(
        workspace_id=row.workspace_id,
        workspace_name=row.workspace_name,
        role=row.member_role,
    )
