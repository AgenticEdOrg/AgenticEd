from starlette.responses import JSONResponse


class GatewayBodyLimitMiddleware:
    MAX_AI_BODY_BYTES = 262144
    MAX_CREDENTIAL_BODY_BYTES = 8192

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope["path"]
        method = scope["method"]

        protected = (
            path.startswith("/v1/ai/")
            or path == "/v1/credential-sessions"
            or path.startswith("/v1/credential-sessions/")
            or path in ("/v1/capabilities", "/v1/usage")
        )

        if not protected:
            await self.app(scope, receive, send)
            return

        async def safe_send(message):
            if message["type"] == "http.response.start":
                headers = [
                    (key, value)
                    for key, value in message.get("headers", [])
                    if key.lower() != b"cache-control"
                ]

                headers.append(
                    (b"cache-control", b"no-store")
                )

                message = dict(message, headers=headers)

            await send(message)

        if method != "POST":
            await self.app(scope, receive, safe_send)
            return

        limit = (
            self.MAX_CREDENTIAL_BODY_BYTES
            if path.startswith("/v1/credential-sessions")
            else self.MAX_AI_BODY_BYTES
        )

        body = bytearray()

        while True:
            message = await receive()

            if message["type"] == "http.disconnect":
                return

            chunk = message.get("body", b"")

            if len(body) + len(chunk) > limit:
                response = JSONResponse(
                    status_code=413,
                    content={
                        "detail": {
                            "code": "body_too_large",
                            "message": "Request body too large.",
                        }
                    },
                )

                await response(scope, receive, safe_send)
                return

            body.extend(chunk)

            if not message.get("more_body", False):
                break

        delivered = False

        async def replay():
            nonlocal delivered

            if not delivered:
                delivered = True

                return {
                    "type": "http.request",
                    "body": bytes(body),
                    "more_body": False,
                }

            return await receive()

        await self.app(scope, replay, safe_send)

    def __init__(self, app):
        self.app = app
