const apiBaseUrl = import.meta.env.VITE_API_URL || '';

function getAccessToken() {
  return sessionStorage.getItem('deposito_access_token') || '';
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const accessToken = getAccessToken();
  if (accessToken) {
    headers.set('X-Access-Token', accessToken);
  }

  const response = await fetch(apiBaseUrl + path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = 'No se pudo completar la solicitud.';
    try {
      const body = await response.json();
      message =
        body?.error?.message ||
        body?.detail?.message ||
        body?.detail?.error?.message ||
        (typeof body?.detail === 'string' ? body.detail : message);
    } catch {
      // La respuesta no tenía JSON utilizable.
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

function queryString(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

function list(path, params = {}) {
  return apiFetch(`${path}${queryString(params)}`);
}

function send(path, method, body) {
  return apiFetch(path, { method, body: JSON.stringify(body) });
}

export function getHealth() {
  return apiFetch('/api/v1/health');
}

export function getDashboardSummary() {
  return apiFetch('/api/v1/dashboard/summary');
}

export function getDashboardActivity(limit = 8) {
  return list('/api/v1/dashboard/activity', { limit });
}

export const listCustomers = (params) => list('/api/v1/customers', params);
export const createCustomer = (body) => send('/api/v1/customers', 'POST', body);
export const updateCustomer = (id, body) => send(`/api/v1/customers/${id}`, 'PATCH', body);
export const deactivateCustomer = (id) => apiFetch(`/api/v1/customers/${id}`, { method: 'DELETE' });

export const listSuppliers = (params) => list('/api/v1/suppliers', params);
export const createSupplier = (body) => send('/api/v1/suppliers', 'POST', body);
export const updateSupplier = (id, body) => send(`/api/v1/suppliers/${id}`, 'PATCH', body);
export const deactivateSupplier = (id) => apiFetch(`/api/v1/suppliers/${id}`, { method: 'DELETE' });

export const listWorkers = (params) => list('/api/v1/workers', params);
export const createWorker = (body) => send('/api/v1/workers', 'POST', body);
export const updateWorker = (id, body) => send(`/api/v1/workers/${id}`, 'PATCH', body);
export const deactivateWorker = (id) => apiFetch(`/api/v1/workers/${id}`, { method: 'DELETE' });

export const listUnits = () => apiFetch('/api/v1/units');
export const listProducts = (params) => list('/api/v1/products', params);
export const getProduct = (id) => apiFetch(`/api/v1/products/${id}`);
export const createProduct = (body) => send('/api/v1/products', 'POST', body);
export const updateProduct = (id, body) => send(`/api/v1/products/${id}`, 'PATCH', body);
export const deactivateProduct = (id) => apiFetch(`/api/v1/products/${id}`, { method: 'DELETE' });
export const adjustInventory = (body) => send('/api/v1/inventory/adjustments', 'POST', body);
export const recordInventoryMovement = (body) => send('/api/v1/inventory/movements', 'POST', body);
export const listInventoryMovements = (params) => list('/api/v1/inventory/movements', params);

export const listSales = (params) => list('/api/v1/sales', params);
export const getSale = (id) => apiFetch(`/api/v1/sales/${id}`);
export const createSale = (body) => send('/api/v1/sales', 'POST', body);
export const updateSale = (id, body) => send(`/api/v1/sales/${id}`, 'PATCH', body);
export const voidSale = (id, reason) =>
  apiFetch(`/api/v1/sales/${id}/void${queryString({ reason })}`, { method: 'POST' });

export const listPurchases = (params) => list('/api/v1/purchases', params);
export const createPurchase = (body) => send('/api/v1/purchases', 'POST', body);
export const voidPurchase = (id, reason) =>
  apiFetch(`/api/v1/purchases/${id}/void${queryString({ reason })}`, { method: 'POST' });

export const listExpenses = (params) => list('/api/v1/expenses', params);
export const createExpense = (body) => send('/api/v1/expenses', 'POST', body);
export const updateExpense = (id, body) => send(`/api/v1/expenses/${id}`, 'PATCH', body);
export const deleteExpense = (id) => apiFetch(`/api/v1/expenses/${id}`, { method: 'DELETE' });

export const listCustomerPayments = (params) => list('/api/v1/customer-payments', params);
export const createCustomerPayment = (body) => send('/api/v1/customer-payments', 'POST', body);
export const listSupplierPayments = (params) => list('/api/v1/supplier-payments', params);
export const createSupplierPayment = (body) => send('/api/v1/supplier-payments', 'POST', body);
export const listWorkerPayments = (params) => list('/api/v1/worker-payments', params);
export const createWorkerPayment = (body) => send('/api/v1/worker-payments', 'POST', body);

export const getReportSummary = (params) => list('/api/v1/reports/summary', params);
export const getSettings = () => apiFetch('/api/v1/settings');
export const updateSettings = (body) => send('/api/v1/settings', 'PATCH', body);
