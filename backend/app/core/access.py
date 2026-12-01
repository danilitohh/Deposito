from hmac import compare_digest

from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from .config import Settings


class AccessTokenMiddleware(BaseHTTPMiddleware):
    """Protects the private app without requiring user accounts."""

    def __init__(self, app, settings: Settings):
        super().__init__(app)
        self.settings = settings

    async def dispatch(self, request: Request, call_next):
        public_paths = {"/api/v1/health", "/docs", "/openapi.json", "/redoc"}
        expected = self.settings.app_access_token

        if expected and request.url.path not in public_paths:
            provided = request.headers.get("x-access-token", "")
            if not provided or not compare_digest(provided, expected):
                return JSONResponse(
                    status_code=401,
                    content={
                        "error": {
                            "code": "ACCESS_DENIED",
                            "message": "El enlace de acceso no es válido.",
                        }
                    },
                )

        return await call_next(request)
