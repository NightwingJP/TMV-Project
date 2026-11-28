// ==========================================================================
// TMV - Cliente HTTP Base (api.js)
// ==========================================================================

export const API_BASE_URL = "http://localhost:8080";

/**
 * Realiza peticiones HTTP contra el backend de TMV con manejo uniforme de JSON y errores.
 * @param {string} endpoint - Ruta relativa, por ejemplo "/api/productos"
 * @param {RequestInit & { skipAuth?: boolean }} [options]
 * @returns {Promise<any>}
 */
export async function apiFetch(endpoint, options = {}) {
    const { skipAuth = false, headers: customHeaders = {}, body, ...restOptions } = options;

    const headers = { ...customHeaders };
    if (body !== undefined && !(body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    if (!skipAuth && typeof localStorage !== "undefined") {
        const token = localStorage.getItem("tmvToken");
        if (token && !headers["Authorization"]) {
            headers["Authorization"] = `Bearer ${token}`;
        }
    }

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...restOptions,
            headers,
            body
        });
    } catch {
        throw new Error("No se pudo conectar con el servidor. Verifica que el backend esté encendido.");
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const data = isJson ? await response.json().catch(() => null) : await response.text().catch(() => "");

    if (!response.ok) {
        const message = (data && typeof data === "object" && (data.error || data.message))
            || (typeof data === "string" && data)
            || `Error HTTP ${response.status}`;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}
