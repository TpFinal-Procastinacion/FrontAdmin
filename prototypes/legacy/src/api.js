import { getApiBaseUrl, getClientTimezone } from "./config.js";
import { getSession, clearSession } from "./session.js";
import { showToast } from "./toast.js";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * Cliente fetch centralizado: agrega base URL, Bearer token y
 * X-Client-Timezone; normaliza errores a ApiError con el `detail` del backend.
 * En 401 limpia la sesión y redirige a /login (la sesión expiró o es inválida).
 */
export async function apiFetch(path, { method = "GET", query, body, headers = {}, auth = true } = {}) {
  const url = new URL(getApiBaseUrl() + path);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    });
  }

  const finalHeaders = {
    "Content-Type": "application/json",
    "X-Client-Timezone": getClientTimezone(),
    ...headers,
  };

  if (auth) {
    const session = getSession();
    if (!session) {
      location.hash = "#/login";
      throw new ApiError("No autenticado", 401);
    }
    finalHeaders.Authorization = `Bearer ${session.accessToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    throw new ApiError(
      `No se pudo conectar con la API en ${getApiBaseUrl()}. ¿Está corriendo el backend?`,
      0
    );
  }

  if (response.status === 401 && auth) {
    clearSession();
    showToast("Sesión expirada, volvé a iniciar sesión", "error");
    location.hash = "#/login";
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const detail = data?.detail || `Error ${response.status}`;
    throw new ApiError(detail, response.status);
  }

  return data;
}
