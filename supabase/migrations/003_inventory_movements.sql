-- Registra movimientos manuales de inventario con fecha, tipo y motivo.
-- Es una operación aditiva: no modifica ni elimina movimientos existentes.

create or replace function public.record_inventory_movement(
  p_product_id uuid,
  p_operation_date date,
  p_movement_type text,
  p_quantity_delta numeric,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock numeric(18, 6);
begin
  if p_movement_type not in ('ADJUSTMENT', 'DAMAGE', 'OWN_USE', 'RETURN', 'OTHER') then
    raise exception 'INVALID_MOVEMENT_TYPE';
  end if;

  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'INVALID_ADJUSTMENT';
  end if;

  update products
  set current_stock = current_stock + p_quantity_delta,
      updated_at = now()
  where id = p_product_id
    and is_active
  returning current_stock into v_stock;

  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  insert into inventory_movements (
    product_id,
    operation_date,
    movement_type,
    quantity_delta,
    reason
  )
  values (
    p_product_id,
    coalesce(p_operation_date, current_date),
    p_movement_type,
    p_quantity_delta,
    nullif(trim(p_reason), '')
  );

  return jsonb_build_object(
    'product_id', p_product_id,
    'current_stock', v_stock
  );
end;
$$;

revoke execute on function public.record_inventory_movement(uuid, date, text, numeric, text)
  from public, anon, authenticated;
grant execute on function public.record_inventory_movement(uuid, date, text, numeric, text)
  to service_role;
