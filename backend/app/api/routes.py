from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from ..core.config import get_settings

router = APIRouter(prefix="/api/v1")


class HealthResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
    )

    status: str
    app: str
    environment: str
    supabase_configured: bool = Field(alias="supabaseConfigured")


class DashboardSummary(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
    )

    sales_today: int = Field(0, alias="salesToday")
    customer_balance: int = Field(0, alias="customerBalance")
    low_stock_products: int = Field(0, alias="lowStockProducts")
    pending_supplier_balance: int = Field(0, alias="pendingSupplierBalance")


@router.get("/health", response_model=HealthResponse, tags=["system"])
def health() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        environment=settings.environment,
        supabase_configured=bool(
            settings.supabase_url and settings.supabase_secret_key
        ),
    )


@router.get(
    "/dashboard/summary",
    response_model=DashboardSummary,
    tags=["dashboard"],
)
def dashboard_summary() -> DashboardSummary:
    """Returns empty totals until the first Supabase queries are connected."""

    return DashboardSummary()
