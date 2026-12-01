# Depósito Lay

Aplicación web instalable para administrar ventas, inventario, compras, deudas, trabajadores y gastos del depósito.

## Stack

- Frontend: React + Vite.
- PWA: vite-plugin-pwa.
- Backend: FastAPI.
- Base de datos: Supabase PostgreSQL.
- Despliegue: Vercel.

La aplicación necesita conexión a internet para consultar y guardar información. La PWA se puede instalar en celular o tablet, pero no guarda operaciones sin conexión.

## Desarrollo del frontend

Desde la carpeta frontend:

    pnpm install
    pnpm dev

## Desarrollo del backend

Se requiere Python 3.12 o superior:

    python -m venv .venv
    .venv\Scripts\Activate.ps1
    pip install -r backend/requirements.txt
    uvicorn app.main:app --reload --app-dir backend

## Supabase

Aplicar la migración supabase/migrations/001_initial_schema.sql en el proyecto de Supabase. La clave secreta de Supabase solo debe existir en el backend o en las variables de entorno de Vercel.

## Estado inicial

La primera entrega contiene la base visual responsive, navegación de módulos, pantalla de venta inicial, conexión de salud con FastAPI, migración inicial y colores de Depósito Lay. Los CRUD y las transacciones completas se conectarán sobre esta base.
