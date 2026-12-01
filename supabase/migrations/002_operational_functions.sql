-- Operaciones de negocio atomicas para ventas, compras e inventario.
-- La migracion 001 crea las tablas; esta migracion agrega el comportamiento.

create sequence if not exists public.sales_receipt_number_seq;

do $$
declare
  v_last_receipt bigint;
begin
  select max(receipt_number) into v_last_receipt from public.sales;
  if v_last_receipt is null then
    perform setval('public.sales_receipt_number_seq', 1, false);
  else
    perform setval('public.sales_receipt_number_seq', v_last_receipt, true);
  end if;
end;
$$;

create or replace function public.create_sale(
  p_customer_id uuid,
  p_operation_date date,
  p_payment_status text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_receipt_number bigint;
  v_total numeric(14, 2) := 0;
  v_item record;
  v_unit_cost numeric(14, 2);
begin
  if p_customer_id is null then
    raise exception 'CUSTOMER_REQUIRED';
  end if;

  if not exists (select 1 from customers where id = p_customer_id and is_active) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;

  if p_payment_status not in ('CONTADO', 'PARCIAL', 'FIADO') then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'ITEMS_REQUIRED';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric, unit_price numeric)
    left join products p on p.id = item.product_id and p.is_active
    where p.id is null
      or item.quantity is null
      or item.quantity <= 0
      or item.unit_price is null
      or item.unit_price < 0
  ) then
    raise exception 'INVALID_SALE_ITEM';
  end if;

  v_receipt_number := nextval('public.sales_receipt_number_seq');

  insert into sales (
    receipt_number,
    customer_id,
    operation_date,
    payment_status,
    notes
  )
  values (
    v_receipt_number,
    p_customer_id,
    coalesce(p_operation_date, current_date),
    p_payment_status,
    nullif(trim(p_notes), '')
  )
  returning id into v_sale_id;

  for v_item in
    select *
    from jsonb_to_recordset(p_items) as item(
      product_id uuid,
      quantity numeric,
      unit_price numeric,
      unit_cost numeric
    )
  loop
    select cost into v_unit_cost from products where id = v_item.product_id;
    v_unit_cost := coalesce(v_item.unit_cost, v_unit_cost, 0);
    v_total := v_total + (v_item.quantity * v_item.unit_price);

    insert into sale_items (
      sale_id,
      product_id,
      quantity,
      unit_price,
      unit_cost,
      line_total
    )
    values (
      v_sale_id,
      v_item.product_id,
      v_item.quantity,
      v_item.unit_price,
      v_unit_cost,
      round(v_item.quantity * v_item.unit_price, 2)
    );

    update products
    set current_stock = current_stock - v_item.quantity,
        updated_at = now()
    where id = v_item.product_id;

    insert into inventory_movements (
      product_id,
      operation_date,
      movement_type,
      quantity_delta,
      reference_type,
      reference_id,
      reason
    )
    values (
      v_item.product_id,
      coalesce(p_operation_date, current_date),
      'SALE',
      -v_item.quantity,
      'SALE',
      v_sale_id,
      'Venta registrada'
    );
  end loop;

  update sales
  set total = round(v_total, 2), updated_at = now()
  where id = v_sale_id;

  return jsonb_build_object(
    'id', v_sale_id,
    'receipt_number', v_receipt_number,
    'total', round(v_total, 2),
    'status', 'ACTIVE'
  );
end;
$$;

create or replace function public.update_sale(
  p_sale_id uuid,
  p_customer_id uuid,
  p_operation_date date,
  p_payment_status text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale sales%rowtype;
  v_item record;
  v_old record;
  v_total numeric(14, 2) := 0;
  v_unit_cost numeric(14, 2);
begin
  select * into v_sale from sales where id = p_sale_id for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
  if v_sale.status = 'VOIDED' then raise exception 'SALE_VOIDED'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'ITEMS_REQUIRED'; end if;
  if not exists (select 1 from customers where id = p_customer_id and is_active) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;

  for v_old in select * from sale_items where sale_id = p_sale_id loop
    update products
    set current_stock = current_stock + v_old.quantity, updated_at = now()
    where id = v_old.product_id;

    insert into inventory_movements (
      product_id, operation_date, movement_type, quantity_delta,
      reference_type, reference_id, reason
    )
    values (
      v_old.product_id, current_date, 'RETURN', v_old.quantity,
      'SALE', p_sale_id, 'Reverso por edición de venta'
    );
  end loop;

  delete from sale_items where sale_id = p_sale_id;

  for v_item in
    select * from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity numeric, unit_price numeric, unit_cost numeric
    )
  loop
    if not exists (select 1 from products where id = v_item.product_id and is_active) then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;
    if v_item.quantity is null or v_item.quantity <= 0 or v_item.unit_price is null or v_item.unit_price < 0 then
      raise exception 'INVALID_SALE_ITEM';
    end if;

    select cost into v_unit_cost from products where id = v_item.product_id;
    v_unit_cost := coalesce(v_item.unit_cost, v_unit_cost, 0);
    v_total := v_total + v_item.quantity * v_item.unit_price;

    insert into sale_items (sale_id, product_id, quantity, unit_price, unit_cost, line_total)
    values (
      p_sale_id, v_item.product_id, v_item.quantity, v_item.unit_price,
      v_unit_cost, round(v_item.quantity * v_item.unit_price, 2)
    );

    update products
    set current_stock = current_stock - v_item.quantity, updated_at = now()
    where id = v_item.product_id;

    insert into inventory_movements (
      product_id, operation_date, movement_type, quantity_delta,
      reference_type, reference_id, reason
    )
    values (
      v_item.product_id, coalesce(p_operation_date, current_date), 'SALE',
      -v_item.quantity, 'SALE', p_sale_id, 'Venta editada'
    );
  end loop;

  update sales
  set customer_id = p_customer_id,
      operation_date = coalesce(p_operation_date, operation_date),
      payment_status = p_payment_status,
      notes = nullif(trim(p_notes), ''),
      total = round(v_total, 2),
      updated_at = now()
  where id = p_sale_id;

  return jsonb_build_object(
    'id', p_sale_id,
    'receipt_number', v_sale.receipt_number,
    'total', round(v_total, 2),
    'status', 'ACTIVE'
  );
end;
$$;

create or replace function public.void_sale(p_sale_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale sales%rowtype;
  v_item record;
begin
  select * into v_sale from sales where id = p_sale_id for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
  if v_sale.status = 'VOIDED' then raise exception 'SALE_ALREADY_VOIDED'; end if;

  for v_item in select * from sale_items where sale_id = p_sale_id loop
    update products
    set current_stock = current_stock + v_item.quantity, updated_at = now()
    where id = v_item.product_id;

    insert into inventory_movements (
      product_id, operation_date, movement_type, quantity_delta,
      reference_type, reference_id, reason
    )
    values (
      v_item.product_id, current_date, 'RETURN', v_item.quantity,
      'SALE', p_sale_id, coalesce(nullif(trim(p_reason), ''), 'Venta anulada')
    );
  end loop;

  update sales
  set status = 'VOIDED',
      void_reason = nullif(trim(p_reason), ''),
      voided_at = now(),
      updated_at = now()
  where id = p_sale_id;

  return jsonb_build_object('id', p_sale_id, 'status', 'VOIDED');
end;
$$;

create or replace function public.create_purchase(
  p_supplier_id uuid,
  p_operation_date date,
  p_payment_status text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase_id uuid;
  v_total numeric(14, 2) := 0;
  v_item record;
begin
  if not exists (select 1 from suppliers where id = p_supplier_id and is_active) then
    raise exception 'SUPPLIER_NOT_FOUND';
  end if;
  if p_payment_status not in ('CONTADO', 'PARCIAL', 'FIADO') then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'ITEMS_REQUIRED'; end if;

  insert into purchases (supplier_id, operation_date, payment_status, notes)
  values (
    p_supplier_id, coalesce(p_operation_date, current_date), p_payment_status,
    nullif(trim(p_notes), '')
  )
  returning id into v_purchase_id;

  for v_item in
    select * from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity numeric, unit_cost numeric
    )
  loop
    if not exists (select 1 from products where id = v_item.product_id and is_active) then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;
    if v_item.quantity is null or v_item.quantity <= 0 or v_item.unit_cost is null or v_item.unit_cost < 0 then
      raise exception 'INVALID_PURCHASE_ITEM';
    end if;

    v_total := v_total + v_item.quantity * v_item.unit_cost;

    insert into purchase_items (purchase_id, product_id, quantity, unit_cost, line_total)
    values (
      v_purchase_id, v_item.product_id, v_item.quantity, v_item.unit_cost,
      round(v_item.quantity * v_item.unit_cost, 2)
    );

    update products
    set current_stock = current_stock + v_item.quantity,
        cost = v_item.unit_cost,
        updated_at = now()
    where id = v_item.product_id;

    insert into inventory_movements (
      product_id, operation_date, movement_type, quantity_delta,
      reference_type, reference_id, reason
    )
    values (
      v_item.product_id, coalesce(p_operation_date, current_date), 'PURCHASE',
      v_item.quantity, 'PURCHASE', v_purchase_id, 'Compra registrada'
    );
  end loop;

  update purchases set total = round(v_total, 2), updated_at = now()
  where id = v_purchase_id;

  return jsonb_build_object('id', v_purchase_id, 'total', round(v_total, 2), 'status', 'ACTIVE');
end;
$$;

create or replace function public.void_purchase(p_purchase_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase purchases%rowtype;
  v_item record;
begin
  select * into v_purchase from purchases where id = p_purchase_id for update;
  if not found then raise exception 'PURCHASE_NOT_FOUND'; end if;
  if v_purchase.status = 'VOIDED' then raise exception 'PURCHASE_ALREADY_VOIDED'; end if;

  for v_item in select * from purchase_items where purchase_id = p_purchase_id loop
    update products
    set current_stock = current_stock - v_item.quantity, updated_at = now()
    where id = v_item.product_id;

    insert into inventory_movements (
      product_id, operation_date, movement_type, quantity_delta,
      reference_type, reference_id, reason
    )
    values (
      v_item.product_id, current_date, 'RETURN', -v_item.quantity,
      'PURCHASE', p_purchase_id, coalesce(nullif(trim(p_reason), ''), 'Compra anulada')
    );
  end loop;

  update purchases
  set status = 'VOIDED',
      void_reason = nullif(trim(p_reason), ''),
      voided_at = now(),
      updated_at = now()
  where id = p_purchase_id;

  return jsonb_build_object('id', p_purchase_id, 'status', 'VOIDED');
end;
$$;

create or replace function public.adjust_inventory(
  p_product_id uuid,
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
  if p_quantity_delta is null or p_quantity_delta = 0 then raise exception 'INVALID_ADJUSTMENT'; end if;
  update products
  set current_stock = current_stock + p_quantity_delta, updated_at = now()
  where id = p_product_id and is_active
  returning current_stock into v_stock;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;

  insert into inventory_movements (
    product_id, operation_date, movement_type, quantity_delta, reason
  )
  values (
    p_product_id, current_date, 'ADJUSTMENT', p_quantity_delta,
    nullif(trim(p_reason), '')
  );

  return jsonb_build_object('product_id', p_product_id, 'current_stock', v_stock);
end;
$$;

create or replace function public.dashboard_summary()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sales_today numeric(14, 2);
  v_customer_balance numeric(14, 2);
  v_low_stock integer;
  v_supplier_balance numeric(14, 2);
begin
  select coalesce(sum(total), 0) into v_sales_today
  from sales
  where operation_date = current_date and status = 'ACTIVE';

  select coalesce(
    (select sum(total) from sales where status = 'ACTIVE' and payment_status <> 'CONTADO'), 0
  ) - coalesce((select sum(amount) from customer_payments), 0)
  into v_customer_balance;

  select count(*) into v_low_stock
  from products
  where is_active and current_stock <= minimum_stock;

  select coalesce(
    (select sum(total) from purchases where status = 'ACTIVE' and payment_status <> 'CONTADO'), 0
  ) - coalesce((select sum(amount) from supplier_payments), 0)
  into v_supplier_balance;

  return jsonb_build_object(
    'salesToday', v_sales_today,
    'customerBalance', round(v_customer_balance, 2),
    'lowStockProducts', v_low_stock,
    'pendingSupplierBalance', round(v_supplier_balance, 2)
  );
end;
$$;

revoke execute on function public.create_sale(uuid, date, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.update_sale(uuid, uuid, date, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.void_sale(uuid, text) from public, anon, authenticated;
revoke execute on function public.create_purchase(uuid, date, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.void_purchase(uuid, text) from public, anon, authenticated;
revoke execute on function public.adjust_inventory(uuid, numeric, text) from public, anon, authenticated;
revoke execute on function public.dashboard_summary() from public, anon, authenticated;

grant execute on function public.create_sale(uuid, date, text, text, jsonb) to service_role;
grant execute on function public.update_sale(uuid, uuid, date, text, text, jsonb) to service_role;
grant execute on function public.void_sale(uuid, text) to service_role;
grant execute on function public.create_purchase(uuid, date, text, text, jsonb) to service_role;
grant execute on function public.void_purchase(uuid, text) to service_role;
grant execute on function public.adjust_inventory(uuid, numeric, text) to service_role;
grant execute on function public.dashboard_summary() to service_role;
