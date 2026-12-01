# Arquitectura inicial

## Flujo

React PWA → FastAPI → Supabase PostgreSQL.

El frontend no consulta directamente las tablas de negocio. FastAPI valida los datos, aplica reglas de inventario y deudas, y ejecuta operaciones atómicas.

## Convenciones

- API bajo /api/v1.
- Recursos en plural.
- Fechas de operación separadas de created_at.
- Dinero en COP con tipos numéricos exactos.
- Cantidades con decimales según la unidad del producto.
- Errores con una forma común: error.code, error.message y error.details.
- Listados paginados desde el inicio.
- Cambios financieros importantes con Idempotency-Key.
- Las anulaciones cambian el estado y conservan el historial.

## Diseño visual

La interfaz usa el rojo, negro carbón, blanco y acero del logo de Depósito Lay. Se evita el negro puro, se mantiene una sola columna en formularios móviles y las acciones tienen textos claros y objetivos táctiles amplios.
