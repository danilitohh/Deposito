create extension if not exists pgcrypto;

create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  business_name text not null default 'Depósito Lay',
  currency_code text not null default 'COP' check (currency_code = 'COP'),
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.access_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  symbol text not null,
  decimal_places smallint not null default 0 check (decimal_places between 0 and 6),
  created_at timestamptz not null default now()
);

insert into public.units (name, symbol, decimal_places)
values
  ('Unidad', 'und', 0),
  ('Kilogramo', 'kg', 3),
  ('Litro', 'L', 3),
  ('Metro', 'm', 3),
  ('Caja', 'caja', 0),
  ('Paquete', 'paq', 0)
on conflict (name) do nothing;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  unit_id uuid not null references public.units(id),
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  sale_price numeric(14, 2) not null default 0 check (sale_price >= 0),
  minimum_stock numeric(18, 6) not null default 0 check (minimum_stock >= 0),
  current_stock numeric(18, 6) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  receipt_number bigint not null unique,
  customer_id uuid not null references public.customers(id),
  operation_date date not null default current_date,
  payment_status text not null default 'CONTADO'
    check (payment_status in ('CONTADO', 'PARCIAL', 'FIADO')),
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'VOIDED')),
  total numeric(14, 2) not null default 0 check (total >= 0),
  notes text,
  void_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(18, 6) not null check (quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  unit_cost numeric(14, 2) not null check (unit_cost >= 0),
  line_total numeric(14, 2) not null check (line_total >= 0)
);

create table if not exists public.sale_installments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  due_date date not null,
  planned_amount numeric(14, 2) check (planned_amount is null or planned_amount >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  operation_date date not null default current_date,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method text not null default 'EFECTIVO'
    check (payment_method in ('EFECTIVO', 'TRANSFERENCIA', 'OTRO')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.customer_payments(id) on delete cascade,
  sale_id uuid not null references public.sales(id),
  amount numeric(14, 2) not null check (amount > 0),
  unique (payment_id, sale_id)
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  operation_date date not null default current_date,
  payment_status text not null default 'CONTADO'
    check (payment_status in ('CONTADO', 'PARCIAL', 'FIADO')),
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'VOIDED')),
  total numeric(14, 2) not null default 0 check (total >= 0),
  notes text,
  void_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz
);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(18, 6) not null check (quantity > 0),
  unit_cost numeric(14, 2) not null check (unit_cost >= 0),
  line_total numeric(14, 2) not null check (line_total >= 0)
);

create table if not exists public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  operation_date date not null default current_date,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method text not null default 'EFECTIVO'
    check (payment_method in ('EFECTIVO', 'TRANSFERENCIA', 'OTRO')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.supplier_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.supplier_payments(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id),
  amount numeric(14, 2) not null check (amount > 0),
  unique (payment_id, purchase_id)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  operation_date date not null default current_date,
  movement_type text not null
    check (movement_type in ('PURCHASE', 'SALE', 'DAMAGE', 'OWN_USE', 'ADJUSTMENT', 'RETURN', 'OTHER')),
  quantity_delta numeric(18, 6) not null check (quantity_delta <> 0),
  reference_type text,
  reference_id uuid,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.worker_payments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id),
  operation_date date not null default current_date,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method text not null default 'EFECTIVO'
    check (payment_method in ('EFECTIVO', 'TRANSFERENCIA', 'OTRO')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (length(trim(category)) > 0),
  description text not null check (length(trim(description)) > 0),
  operation_date date not null default current_date,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method text not null default 'EFECTIVO'
    check (payment_method in ('EFECTIVO', 'TRANSFERENCIA', 'OTRO')),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('CREATE', 'UPDATE', 'VOID')),
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.idempotency_keys (
  key text primary key,
  request_hash text not null,
  response_status integer,
  response_body jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists app_settings_updated_at on public.app_settings;
create trigger app_settings_updated_at
before update on public.app_settings
for each row execute function public.set_updated_at();

drop trigger if exists customers_updated_at on public.customers;
create trigger customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

drop trigger if exists workers_updated_at on public.workers;
create trigger workers_updated_at
before update on public.workers
for each row execute function public.set_updated_at();

drop trigger if exists suppliers_updated_at on public.suppliers;
create trigger suppliers_updated_at
before update on public.suppliers
for each row execute function public.set_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists sales_updated_at on public.sales;
create trigger sales_updated_at
before update on public.sales
for each row execute function public.set_updated_at();

drop trigger if exists purchases_updated_at on public.purchases;
create trigger purchases_updated_at
before update on public.purchases
for each row execute function public.set_updated_at();

create index if not exists customers_name_idx on public.customers (name);
create index if not exists workers_name_idx on public.workers (name);
create index if not exists suppliers_name_idx on public.suppliers (name);
create index if not exists products_name_idx on public.products (name);
create index if not exists sales_operation_date_idx on public.sales (operation_date desc);
create index if not exists sales_customer_idx on public.sales (customer_id);
create index if not exists purchases_operation_date_idx on public.purchases (operation_date desc);
create index if not exists purchases_supplier_idx on public.purchases (supplier_id);
create index if not exists inventory_product_date_idx
  on public.inventory_movements (product_id, operation_date desc);
create index if not exists customer_payments_date_idx
  on public.customer_payments (operation_date desc);
create index if not exists supplier_payments_date_idx
  on public.supplier_payments (operation_date desc);
create index if not exists expenses_date_idx on public.expenses (operation_date desc);

alter table public.app_settings enable row level security;
alter table public.access_links enable row level security;
alter table public.customers enable row level security;
alter table public.workers enable row level security;
alter table public.suppliers enable row level security;
alter table public.units enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_installments enable row level security;
alter table public.customer_payments enable row level security;
alter table public.customer_payment_allocations enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.supplier_payments enable row level security;
alter table public.supplier_payment_allocations enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.worker_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_log enable row level security;
alter table public.idempotency_keys enable row level security;
