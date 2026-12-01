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

Aplicar las migraciones en orden: `001_initial_schema.sql` y `002_operational_functions.sql`. La segunda migración agrega las operaciones atómicas de ventas, compras, anulaciones, ajustes de inventario y el resumen del tablero. La clave secreta de Supabase solo debe existir en el backend o en las variables de entorno de Vercel.

## Módulos disponibles

- Inicio: resumen del día y actividad reciente.
- Ventas: crear, editar, registrar ventas atrasadas y anular devolviendo existencias.
- Inventario: crear y editar productos, consultar stock y hacer ajustes positivos o negativos.
- Contactos: clientes, proveedores y trabajadores con búsqueda y archivado.
- Compras: registrar entradas, costos y anular compras.
- Gastos: crear, editar y eliminar gastos con efectivo, transferencia u otro medio.
- Reportes: ventas, compras, gastos y resultado por periodo.
- Configuración y ayuda: datos básicos del negocio, unidades y guía rápida.

La aplicación necesita conexión a internet para consultar y guardar información. La PWA se puede instalar en celular o tablet, pero no guarda operaciones sin conexión.
