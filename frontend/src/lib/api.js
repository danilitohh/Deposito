const apiBaseUrl = import.meta.env.VITE_API_URL || '';

function getAccessToken() {
  return sessionStorage.getItem('deposito_access_token') || '';
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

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
      message = (body && body.error && body.error.message) || body.detail || message;
    } catch {
      // La respuesta no tenía JSON utilizable.
    }
    throw new Error(message);
  }

  return response.json();
}

export function getHealth() {
  return apiFetch('/api/v1/health');
}

export function getDashboardSummary() {
  return apiFetch('/api/v1/dashboard/summary');
}
