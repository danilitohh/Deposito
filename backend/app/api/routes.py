from datetime import date
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from ..core.errors import ApiError
from ..core.supabase import execute

router = APIRouter(prefix="/api/v1")

PaymentStatus = Literal["CONTADO", "PARCIAL", "FIADO"]
PaymentMethod = Literal["EFECTIVO", "TRANSFERENCIA", "OTRO"]


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str
    supabaseConfigured: bool


class ContactInput(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    phone: str | None = Field(default=None, max_length=40)


class ProductInput(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    unit_id: UUID
    cost: Decimal = Field(default=0, ge=0)
    sale_price: Decimal = Field(default=0, ge=0)
    minimum_stock: Decimal = Field(default=0, ge=0, multiple_of=1)


class SaleItemInput(BaseModel):
    product_id: UUID
    quantity: Decimal = Field(gt=0, multiple_of=1)
    unit_price: Decimal = Field(ge=0)
    unit_cost: Decimal | None = Field(default=None, ge=0)


class SaleInput(BaseModel):
    customer_id: UUID
    operation_date: date | None = None
    payment_status: PaymentStatus = "CONTADO"
    notes: str | None = Field(default=None, max_length=1000)
    items: list[SaleItemInput] = Field(min_length=1, max_length=100)


class PurchaseItemInput(BaseModel):
    product_id: UUID
    quantity: Decimal = Field(gt=0, multiple_of=1)
    unit_cost: Decimal = Field(ge=0)


class PurchaseInput(BaseModel):
    supplier_id: UUID
    operation_date: date | None = None
    payment_status: PaymentStatus = "CONTADO"
    notes: str | None = Field(default=None, max_length=1000)
    items: list[PurchaseItemInput] = Field(min_length=1, max_length=100)


class InventoryAdjustmentInput(BaseModel):
    product_id: UUID
    quantity_delta: Decimal = Field(multiple_of=1)
    reason: str = Field(min_length=1, max_length=500)


class InventoryMovementInput(BaseModel):
    product_id: UUID
    operation_date: date | None = None
    movement_type: Literal["ADJUSTMENT", "DAMAGE", "OWN_USE", "RETURN", "OTHER"] = "ADJUSTMENT"
    quantity_delta: Decimal = Field(multiple_of=1)
    reason: str = Field(min_length=1, max_length=500)


class PaymentInput(BaseModel):
    contact_id: UUID
    operation_date: date | None = None
    amount: Decimal = Field(gt=0)
    payment_method: PaymentMethod = "EFECTIVO"
    notes: str | None = Field(default=None, max_length=1000)


class ExpenseInput(BaseModel):
    category: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=240)
    operation_date: date | None = None
    amount: Decimal = Field(gt=0)
    payment_method: PaymentMethod = "EFECTIVO"


class SettingsInput(BaseModel):
    business_name: str = Field(min_length=1, max_length=160)
    timezone: str = Field(min_length=1, max_length=80)


def _page(page: int, limit: int) -> tuple[int, int]:
    safe_page = max(page, 1)
    safe_limit = min(max(limit, 1), 100)
    return safe_page, safe_limit


def _paginated(data: list[dict[str, Any]], count: int | None, page: int, limit: int):
    total = count if count is not None else len(data)
    return {
        "data": data,
        "meta": {
            "page": page,
            "limit": limit,
            "total": total,
            "has_more": page * limit < total,
        },
    }


def _payload(model: BaseModel) -> dict[str, Any]:
    return model.model_dump(mode="json", exclude_none=True)


def _clean_name(value: str) -> str:
    return " ".join(value.split())


def _contact_payload(value: ContactInput, phone_required: bool = False):
    payload = {"name": _clean_name(value.name)}
    if phone_required or (value.phone and value.phone.strip()):
        payload["phone"] = (value.phone or "").strip()
    return payload


def _ensure_updated_id(
    resource: str,
    resource_id: UUID,
    values: dict[str, Any],
    active_only: bool = True,
):
    def operation(client):
        query = client.table(resource).update(values).eq("id", str(resource_id))
        if active_only:
            query = query.eq("is_active", True)
        return query.select("*").single().execute()

    result = execute(operation)
    if not result.data:
        raise ApiError(404, "NOT_FOUND", "El registro no existe o está inactivo.")
    return result.data


def _list_contacts(resource: str, search: str | None, page: int, limit: int):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit

    def operation(client):
        query = client.table(resource).select("*", count="exact").eq("is_active", True)
        if search:
            query = query.ilike("name", f"%{search.strip()}%")
        return query.order("name").range(offset, offset + limit - 1).execute()

    result = execute(operation)
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.get("/health", response_model=HealthResponse)
def health():
    from ..core.config import get_settings

    settings = get_settings()
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
        "supabaseConfigured": bool(settings.supabase_url and settings.supabase_secret_key),
    }


@router.get("/dashboard/summary")
def dashboard_summary():
    result = execute(lambda client: client.rpc("dashboard_summary", {}).execute())
    return result.data or {
        "salesToday": 0,
        "customerBalance": 0,
        "lowStockProducts": 0,
        "pendingSupplierBalance": 0,
    }


@router.get("/dashboard/activity")
def dashboard_activity(limit: int = Query(default=8, ge=1, le=30)):
    result = execute(
        lambda client: client.table("sales")
        .select("id,receipt_number,operation_date,total,status,customers(name)")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return {"data": result.data or []}


@router.get("/customers")
def list_customers(
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    return _list_contacts("customers", search, page, limit)


@router.post("/customers", status_code=201)
def create_customer(payload: ContactInput):
    return execute(
        lambda client: client.table("customers")
        .insert(_contact_payload(payload, phone_required=True))
        .select("*")
        .single()
        .execute()
    ).data


@router.patch("/customers/{customer_id}")
def update_customer(customer_id: UUID, payload: ContactInput):
    return _ensure_updated_id("customers", customer_id, _contact_payload(payload, phone_required=True))


@router.delete("/customers/{customer_id}", status_code=204)
def deactivate_customer(customer_id: UUID):
    _ensure_updated_id("customers", customer_id, {"is_active": False})


@router.get("/suppliers")
def list_suppliers(
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    return _list_contacts("suppliers", search, page, limit)


@router.post("/suppliers", status_code=201)
def create_supplier(payload: ContactInput):
    return execute(
        lambda client: client.table("suppliers")
        .insert(_contact_payload(payload))
        .select("*")
        .single()
        .execute()
    ).data


@router.patch("/suppliers/{supplier_id}")
def update_supplier(supplier_id: UUID, payload: ContactInput):
    return _ensure_updated_id("suppliers", supplier_id, _contact_payload(payload))


@router.delete("/suppliers/{supplier_id}", status_code=204)
def deactivate_supplier(supplier_id: UUID):
    _ensure_updated_id("suppliers", supplier_id, {"is_active": False})


@router.get("/workers")
def list_workers(
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    return _list_contacts("workers", search, page, limit)


@router.post("/workers", status_code=201)
def create_worker(payload: ContactInput):
    return execute(
        lambda client: client.table("workers")
        .insert(_contact_payload(payload, phone_required=True))
        .select("*")
        .single()
        .execute()
    ).data


@router.patch("/workers/{worker_id}")
def update_worker(worker_id: UUID, payload: ContactInput):
    return _ensure_updated_id("workers", worker_id, _contact_payload(payload, phone_required=True))


@router.delete("/workers/{worker_id}", status_code=204)
def deactivate_worker(worker_id: UUID):
    _ensure_updated_id("workers", worker_id, {"is_active": False})


@router.get("/units")
def list_units():
    result = execute(lambda client: client.table("units").select("*").order("name").execute())
    return {"data": result.data or []}


@router.get("/products")
def list_products(
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit

    def operation(client):
        query = (
            client.table("products")
            .select("*, units(id,name,symbol,decimal_places)", count="exact")
            .eq("is_active", True)
        )
        if search:
            query = query.ilike("name", f"%{search.strip()}%")
        return query.order("name").range(offset, offset + limit - 1).execute()

    result = execute(operation)
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.get("/products/{product_id}")
def get_product(product_id: UUID):
    result = execute(
        lambda client: client.table("products")
        .select("*, units(id,name,symbol,decimal_places)")
        .eq("id", str(product_id))
        .single()
        .execute()
    )
    if not result.data:
        raise ApiError(404, "PRODUCT_NOT_FOUND", "El producto no existe.")
    return result.data


@router.post("/products", status_code=201)
def create_product(payload: ProductInput):
    return execute(
        lambda client: client.table("products")
        .insert(_payload(payload))
        .select("*, units(id,name,symbol,decimal_places)")
        .single()
        .execute()
    ).data


@router.patch("/products/{product_id}")
def update_product(product_id: UUID, payload: ProductInput):
    return _ensure_updated_id("products", product_id, _payload(payload))


@router.delete("/products/{product_id}", status_code=204)
def deactivate_product(product_id: UUID):
    _ensure_updated_id("products", product_id, {"is_active": False})


@router.get("/sales")
def list_sales(
    search: str | None = None,
    status: Literal["ACTIVE", "VOIDED", "ALL"] = "ALL",
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit

    def operation(client):
        query = client.table("sales").select("*, customers(id,name,phone)", count="exact")
        if status != "ALL":
            query = query.eq("status", status)
        if search and search.strip().isdigit():
            query = query.eq("receipt_number", int(search.strip()))
        return query.order("operation_date", desc=True).order("created_at", desc=True).range(
            offset, offset + limit - 1
        ).execute()

    result = execute(operation)
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.get("/sales/{sale_id}")
def get_sale(sale_id: UUID):
    result = execute(
        lambda client: client.table("sales")
        .select("*, customers(id,name,phone), sale_items(*, products(id,name,sale_price,units(id,name,symbol)))")
        .eq("id", str(sale_id))
        .single()
        .execute()
    )
    if not result.data:
        raise ApiError(404, "SALE_NOT_FOUND", "La venta no existe.")
    return result.data


def _sale_rpc_payload(payload: SaleInput):
    return {
        "p_customer_id": str(payload.customer_id),
        "p_operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
        "p_payment_status": payload.payment_status,
        "p_notes": payload.notes,
        "p_items": [_payload(item) for item in payload.items],
    }


@router.post("/sales", status_code=201)
def create_sale(payload: SaleInput):
    result = execute(lambda client: client.rpc("create_sale", _sale_rpc_payload(payload)).execute())
    return result.data


@router.patch("/sales/{sale_id}")
def update_sale(sale_id: UUID, payload: SaleInput):
    params = _sale_rpc_payload(payload)
    params["p_sale_id"] = str(sale_id)
    result = execute(lambda client: client.rpc("update_sale", params).execute())
    return result.data


@router.post("/sales/{sale_id}/void")
def void_sale(sale_id: UUID, reason: str = "Venta anulada"):
    result = execute(
        lambda client: client.rpc("void_sale", {"p_sale_id": str(sale_id), "p_reason": reason}).execute()
    )
    return result.data


@router.get("/purchases")
def list_purchases(
    status: Literal["ACTIVE", "VOIDED", "ALL"] = "ALL",
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit

    def operation(client):
        query = client.table("purchases").select("*, suppliers(id,name,phone)", count="exact")
        if status != "ALL":
            query = query.eq("status", status)
        return query.order("operation_date", desc=True).order("created_at", desc=True).range(
            offset, offset + limit - 1
        ).execute()

    result = execute(operation)
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


def _purchase_rpc_payload(payload: PurchaseInput):
    return {
        "p_supplier_id": str(payload.supplier_id),
        "p_operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
        "p_payment_status": payload.payment_status,
        "p_notes": payload.notes,
        "p_items": [_payload(item) for item in payload.items],
    }


@router.post("/purchases", status_code=201)
def create_purchase(payload: PurchaseInput):
    result = execute(lambda client: client.rpc("create_purchase", _purchase_rpc_payload(payload)).execute())
    return result.data


@router.post("/purchases/{purchase_id}/void")
def void_purchase(purchase_id: UUID, reason: str = "Compra anulada"):
    result = execute(
        lambda client: client.rpc(
            "void_purchase", {"p_purchase_id": str(purchase_id), "p_reason": reason}
        ).execute()
    )
    return result.data


@router.get("/inventory/movements")
def list_inventory_movements(
    product_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit

    def operation(client):
        query = client.table("inventory_movements").select("*, products(id,name)", count="exact")
        if product_id:
            query = query.eq("product_id", str(product_id))
        return query.order("operation_date", desc=True).order("created_at", desc=True).range(
            offset, offset + limit - 1
        ).execute()

    result = execute(operation)
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.post("/inventory/adjustments", status_code=201)
def adjust_inventory(payload: InventoryAdjustmentInput):
    result = execute(
        lambda client: client.rpc(
            "adjust_inventory",
            {
                "p_product_id": str(payload.product_id),
                "p_quantity_delta": str(payload.quantity_delta),
                "p_reason": payload.reason.strip(),
            },
        ).execute()
    )
    return result.data


@router.post("/inventory/movements", status_code=201)
def create_inventory_movement(payload: InventoryMovementInput):
    result = execute(
        lambda client: client.rpc(
            "record_inventory_movement",
            {
                "p_product_id": str(payload.product_id),
                "p_operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
                "p_movement_type": payload.movement_type,
                "p_quantity_delta": str(payload.quantity_delta),
                "p_reason": payload.reason.strip(),
            },
        ).execute()
    )
    return result.data


@router.get("/customer-payments")
def list_customer_payments(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit
    result = execute(
        lambda client: client.table("customer_payments")
        .select("*, customers(id,name)", count="exact")
        .order("operation_date", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.post("/customer-payments", status_code=201)
def create_customer_payment(payload: PaymentInput):
    values = {
        "customer_id": str(payload.contact_id),
        "operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
        "amount": str(payload.amount),
        "payment_method": payload.payment_method,
        "notes": payload.notes,
    }
    values = {key: value for key, value in values.items() if value is not None}
    return execute(
        lambda client: client.table("customer_payments").insert(values).select("*").single().execute()
    ).data


@router.get("/supplier-payments")
def list_supplier_payments(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit
    result = execute(
        lambda client: client.table("supplier_payments")
        .select("*, suppliers(id,name)", count="exact")
        .order("operation_date", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.post("/supplier-payments", status_code=201)
def create_supplier_payment(payload: PaymentInput):
    values = {
        "supplier_id": str(payload.contact_id),
        "operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
        "amount": str(payload.amount),
        "payment_method": payload.payment_method,
        "notes": payload.notes,
    }
    values = {key: value for key, value in values.items() if value is not None}
    return execute(
        lambda client: client.table("supplier_payments").insert(values).select("*").single().execute()
    ).data


@router.get("/worker-payments")
def list_worker_payments(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit
    result = execute(
        lambda client: client.table("worker_payments")
        .select("*, workers(id,name)", count="exact")
        .order("operation_date", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.post("/worker-payments", status_code=201)
def create_worker_payment(payload: PaymentInput):
    values = {
        "worker_id": str(payload.contact_id),
        "operation_date": payload.operation_date.isoformat() if payload.operation_date else None,
        "amount": str(payload.amount),
        "payment_method": payload.payment_method,
        "notes": payload.notes,
    }
    values = {key: value for key, value in values.items() if value is not None}
    return execute(
        lambda client: client.table("worker_payments").insert(values).select("*").single().execute()
    ).data


@router.get("/expenses")
def list_expenses(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
):
    page, limit = _page(page, limit)
    offset = (page - 1) * limit
    result = execute(
        lambda client: client.table("expenses")
        .select("*", count="exact")
        .order("operation_date", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return _paginated(result.data or [], getattr(result, "count", None), page, limit)


@router.post("/expenses", status_code=201)
def create_expense(payload: ExpenseInput):
    return execute(
        lambda client: client.table("expenses").insert(_payload(payload)).select("*").single().execute()
    ).data


@router.patch("/expenses/{expense_id}")
def update_expense(expense_id: UUID, payload: ExpenseInput):
    return _ensure_updated_id("expenses", expense_id, _payload(payload), active_only=False)


@router.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: UUID):
    result = execute(
        lambda client: client.table("expenses").delete().eq("id", str(expense_id)).select("id").execute()
    )
    if not result.data:
        raise ApiError(404, "NOT_FOUND", "El gasto no existe.")


@router.get("/reports/summary")
def report_summary(start_date: date | None = None, end_date: date | None = None):
    start = start_date or date.today().replace(day=1)
    end = end_date or date.today()
    if start > end:
        raise ApiError(400, "INVALID_DATE_RANGE", "La fecha inicial no puede ser posterior a la final.")

    def operation(client):
        sales = (
            client.table("sales")
            .select("total")
            .eq("status", "ACTIVE")
            .gte("operation_date", start.isoformat())
            .lte("operation_date", end.isoformat())
            .execute()
        )
        purchases = (
            client.table("purchases")
            .select("total")
            .eq("status", "ACTIVE")
            .gte("operation_date", start.isoformat())
            .lte("operation_date", end.isoformat())
            .execute()
        )
        expenses = (
            client.table("expenses")
            .select("amount")
            .gte("operation_date", start.isoformat())
            .lte("operation_date", end.isoformat())
            .execute()
        )
        total_sales = sum((Decimal(str(row.get("total", 0))) for row in sales.data or []), Decimal("0"))
        total_purchases = sum((Decimal(str(row.get("total", 0))) for row in purchases.data or []), Decimal("0"))
        total_expenses = sum((Decimal(str(row.get("amount", 0))) for row in expenses.data or []), Decimal("0"))
        return {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "sales": total_sales,
            "purchases": total_purchases,
            "expenses": total_expenses,
            "grossResult": total_sales - total_purchases - total_expenses,
            "salesCount": len(sales.data or []),
        }

    return execute(operation)


@router.get("/settings")
def get_settings():
    result = execute(lambda client: client.table("app_settings").select("*").eq("id", 1).single().execute())
    return result.data


@router.patch("/settings")
def update_settings(payload: SettingsInput):
    return execute(
        lambda client: client.table("app_settings")
        .update({"business_name": payload.business_name.strip(), "timezone": payload.timezone.strip()})
        .eq("id", 1)
        .select("*")
        .single()
        .execute()
    ).data
