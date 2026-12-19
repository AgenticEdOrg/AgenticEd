import base64
import binascii
import json
from uuid import UUID

from fastapi import Depends, HTTPException

from .auth import AuthenticatedUser, get_current_user
from .workspace import CurrentWorkspace, get_current_workspace
from .ai_gateway import GatewayIdentity


def _reject():
    return HTTPException(
        status_code=401,
        detail="Invalid authenticated session.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _unique_object(pairs):
    result = {}

    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate claim.")
        result[key] = value

    return result


def verified_session_id(user: AuthenticatedUser) -> UUID:
    """Extract session claims only after upstream authentication.

    This function is not a standalone JWT verifier.
    The caller must use the verified AuthenticatedUser dependency.
    """

    token = user.access_token

    if not isinstance(token, str) or len(token) > 16384:
        raise _reject()

    parts = token.split(".")

    if len(parts) != 3 or not all(parts):
        raise _reject()

    try:
        payload = parts[1]
        padding = "=" * (-len(payload) % 4)

        decoded = base64.b64decode(
            payload + padding,
            altchars=b"-_",
            validate=True,
        )

        claims = json.loads(
            decoded,
            object_pairs_hook=_unique_object,
        )

        if not isinstance(claims, dict):
            raise ValueError("Invalid claims.")

        if claims.get("role") != "authenticated":
            raise ValueError("Invalid role.")

        if claims.get("is_anonymous") is True:
            raise ValueError("Anonymous session.")

        if UUID(claims["sub"]) != user.id:
            raise ValueError("Subject mismatch.")

        methods = claims.get("amr")

        if (
            not isinstance(methods, list)
            or not methods
            or any(
                not isinstance(item, dict)
                or item.get("method") != "otp"
                for item in methods
            )
        ):
            raise ValueError("Passwordless session required.")

        session_id = UUID(claims["session_id"])

        if session_id.int == 0:
            raise ValueError("Invalid session identifier.")

        return session_id

    except (
        ValueError,
        TypeError,
        KeyError,
        AttributeError,
        binascii.Error,
        RecursionError,
    ):
        raise _reject() from None


async def get_gateway_identity(
    user: AuthenticatedUser = Depends(get_current_user),
    workspace: CurrentWorkspace = Depends(
        get_current_workspace
    ),
) -> GatewayIdentity:

    if workspace.role != "owner":
        raise HTTPException(
            status_code=403,
            detail="Workspace access denied.",
        )

    return GatewayIdentity(
        workspace_id=workspace.workspace_id,
        user_id=user.id,
        auth_session_id=verified_session_id(user),
    )
