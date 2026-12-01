from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.requests import Request

from .api.routes import router
from .core.access import AccessTokenMiddleware
from .core.config import get_settings
from .core.errors import ApiError

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="API sencilla para la gestión de Depósito Lay.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Accept", "Content-Type", "X-Access-Token", "Idempotency-Key"],
)
app.add_middleware(AccessTokenMiddleware, settings=settings)
app.include_router(router)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, error: ApiError):
    return JSONResponse(
        status_code=error.status_code,
        content={
            "error": {
                "code": error.code,
                "message": error.message,
                "details": error.details,
            }
        },
    )
