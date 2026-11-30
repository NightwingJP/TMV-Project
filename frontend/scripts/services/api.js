// ==========================================================================
// TMV - Cliente HTTP Base (api.js)
// ==========================================================================

import { obtenerToken, limpiarSesionJWT } from "../auth/sessionStorage.js";

export const API_BASE_URL = "https://tmv-project-6fb99.containers.snapdeploy.app";

function errorDeComunicacion(cause, signal) {
    const cancelada = cause?.name === "AbortError" || signal?.aborted;
    const error = new Error(cancelada
        ? "La petición fue cancelada."
        : "No se pudo conectar con el servidor. Verifica que el backend esté encendido.",
    { cause });
    error.kind = cancelada ? "aborted" : "network";
    if (cancelada) error.name = "AbortError";
    return error;
}

/**
 * Realiza peticiones HTTP contra el backend de TMV con manejo uniforme de JSON y errores.
 * El consumidor serializa los cuerpos JSON. No redirige ni reintenta peticiones.
 * Errores: kind = http | network | aborted | invalid-response.
 * Los errores HTTP conservan status y data, incluso si falla su lectura o la
 * limpieza de sesión (responseError y sessionCleanupError, respectivamente).
 * @param {string} endpoint - Ruta relativa, por ejemplo "/api/productos"
 * @param {RequestInit & { skipAuth?: boolean }} [options]
 * @returns {Promise<any>}
 */
export async function apiFetch(endpoint, options = {}) {
    const { skipAuth = false, headers: customHeaders = {}, body, ...restOptions } = options;

    const headers = new Headers(customHeaders);
    if (body !== undefined && body !== null
        && !(typeof FormData !== "undefined" && body instanceof FormData)
        && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const token = skipAuth ? null : obtenerToken();
    if (token && !headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
    }
    // Una cabecera personalizada de otro usuario no invalida la sesión local.
    const tokenEnviado = headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...restOptions,
            headers,
            body
        });
    } catch (cause) {
        throw errorDeComunicacion(cause, restOptions.signal);
    }

    let sessionCleanupError;
    if (response.status === 401 && token && tokenEnviado === token) {
        try {
            limpiarSesionJWT(token);
        } catch (error) {
            sessionCleanupError = error;
        }
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = (response.headers.get("content-type") || "")
        .split(";")[0].trim().toLowerCase();
    const isJson = contentType === "application/json" || contentType.endsWith("+json");
    let data = null;
    let responseError;
    let texto;
    try {
        texto = await response.text();
    } catch (cause) {
        if (response.ok) throw errorDeComunicacion(cause, restOptions.signal);
        responseError = cause;
    }
    if (texto !== undefined) {
        data = texto;
        if (isJson) {
            try {
                data = JSON.parse(texto);
            } catch (cause) {
                if (response.ok) {
                    const error = new Error("El servidor devolvió una respuesta JSON inválida.", { cause });
                    error.kind = "invalid-response";
                    error.status = response.status;
                    error.data = texto;
                    throw error;
                }
                responseError = cause;
            }
        }
    }

    if (!response.ok) {
        const message = (data && typeof data === "object" && (data.error || data.message))
            || (!responseError && typeof data === "string" && data)
            || `Error HTTP ${response.status}`;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        error.kind = "http";
        if (responseError) error.responseError = responseError;
        if (sessionCleanupError) error.sessionCleanupError = sessionCleanupError;
        throw error;
    }

    return data;
}
