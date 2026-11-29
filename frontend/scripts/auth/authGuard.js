// ==========================================================================
// TMV - Guard de seguridad (authGuard.js)
// Protege páginas exclusivas del administrador validando el rol REAL contra
// GET /auth/me (no se confía en lo que diga localStorage).
//
// NOTA: Corresponde a `requerirAdmin()` de la Fase 1.2 (UsuarioData.js).
// Cuando se implemente la Fase 1, mover esta función a UsuarioData.js y
// actualizar el import en homePageAdmin.js.
// ==========================================================================

import { apiFetch } from "../services/api.js";

const TOKEN_KEY = "tmvToken";
const SESSION_KEY = "tmvSesion";

function limpiarSesion() {
    try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(SESSION_KEY);
    } catch { /* storage no disponible */ }
}

/**
 * Exige sesión de ADMIN confirmada por el backend.
 *  - Sin token o 401  -> login.html
 *  - Rol distinto de ADMIN -> productos.html
 * @returns {Promise<boolean>} true si puede ver la página
 */
export async function requerirAdmin() {
    let token = null;
    try { token = localStorage.getItem(TOKEN_KEY); } catch { /* noop */ }

    if (!token) {
        window.location.replace("login.html");
        return false;
    }

    try {
        const perfil = await apiFetch("/auth/me");
        const rol = String(perfil?.rol || "").replace(/^ROLE_/i, "").toUpperCase();
        if (rol !== "ADMIN") {
            window.location.replace("productos.html");
            return false;
        }
        return true;
    } catch (error) {
        if (error?.status === 401) limpiarSesion();
        // 401/403 o backend caído: no se muestra el panel
        window.location.replace(error?.status === 403 ? "productos.html" : "login.html");
        return false;
    }
}
