from functools import lru_cache

from supabase import Client, create_client

from .config import get_settings
from .errors import ApiError


@lru_cache
def get_supabase() -> Client:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_secret_key:
        raise ApiError(
            503,
            "SUPABASE_NOT_CONFIGURED",
            "La base de datos todavía no está configurada en el servidor.",
        )

    return create_client(settings.supabase_url, settings.supabase_secret_key)


def translate_database_error(error: Exception) -> ApiError:
    raw_message = getattr(error, "message", None) or str(error)
    message = raw_message.strip() or "No se pudo completar la operación."
    known_codes = {
        "CUSTOMER_REQUIRED": "CUSTOMER_REQUIRED",
        "CUSTOMER_NOT_FOUND": "CUSTOMER_NOT_FOUND",
        "SUPPLIER_NOT_FOUND": "SUPPLIER_NOT_FOUND",
        "PRODUCT_NOT_FOUND": "PRODUCT_NOT_FOUND",
        "SALE_NOT_FOUND": "SALE_NOT_FOUND",
        "SALE_VOIDED": "SALE_VOIDED",
        "SALE_ALREADY_VOIDED": "SALE_ALREADY_VOIDED",
        "PURCHASE_NOT_FOUND": "PURCHASE_NOT_FOUND",
        "PURCHASE_ALREADY_VOIDED": "PURCHASE_ALREADY_VOIDED",
        "ITEMS_REQUIRED": "ITEMS_REQUIRED",
        "INVALID_PAYMENT_STATUS": "INVALID_PAYMENT_STATUS",
        "INVALID_SALE_ITEM": "INVALID_SALE_ITEM",
        "INVALID_PURCHASE_ITEM": "INVALID_PURCHASE_ITEM",
        "INVALID_ADJUSTMENT": "INVALID_ADJUSTMENT",
        "INVALID_MOVEMENT_TYPE": "INVALID_MOVEMENT_TYPE",
    }

    friendly_messages = {
        "CUSTOMER_REQUIRED": "Selecciona un cliente para registrar la venta.",
        "CUSTOMER_NOT_FOUND": "El cliente seleccionado no existe o está inactivo.",
        "SUPPLIER_NOT_FOUND": "El proveedor seleccionado no existe o está inactivo.",
        "PRODUCT_NOT_FOUND": "Uno de los productos no existe o está inactivo.",
        "SALE_NOT_FOUND": "La venta no existe.",
        "SALE_VOIDED": "Una venta anulada no se puede editar.",
        "SALE_ALREADY_VOIDED": "La venta ya estaba anulada.",
        "PURCHASE_NOT_FOUND": "La compra no existe.",
        "PURCHASE_ALREADY_VOIDED": "La compra ya estaba anulada.",
        "ITEMS_REQUIRED": "Agrega al menos un producto.",
        "INVALID_PAYMENT_STATUS": "La forma de pago no es válida.",
        "INVALID_SALE_ITEM": "Revisa los productos, cantidades y precios de la venta.",
        "INVALID_PURCHASE_ITEM": "Revisa los productos, cantidades y costos de la compra.",
        "INVALID_ADJUSTMENT": "La cantidad del ajuste debe ser diferente de cero.",
        "INVALID_MOVEMENT_TYPE": "El tipo de movimiento no es válido.",
    }

    for candidate in known_codes:
        if candidate in message:
            return ApiError(400, candidate, friendly_messages[candidate])

    return ApiError(400, "DATABASE_ERROR", "No se pudo completar la operación.", message)


def execute(operation):
    """Ejecuta una operación de Supabase y traduce errores técnicos."""

    try:
        return operation(get_supabase())
    except ApiError:
        raise
    except Exception as error:
        raise translate_database_error(error) from error
