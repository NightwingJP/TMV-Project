// ==========================================================================
// TMV - Protección de rutas con sesión y rol confirmados por el backend.
// El consumidor debe esperar el resultado antes de mostrar contenido protegido.
// ==========================================================================

import { validarSesion, ROLES } from "./UsuarioData.js";
import { obtenerToken } from "./sessionStorage.js";

// Una protección posterior reemplaza a la anterior en esta página.
let ultimaProteccion = 0;

/**
 * Verifica la sesión remotamente en cada llamada, sin usar el perfil simulado.
 * - Sin sesión o sesión inválida: redirige a destinoLogin.
 * - Sesión válida sin el rol requerido: redirige a destinoSinPermiso.
 * - No verificable o resultado reemplazado: false, sin navegar ni limpiar sesión.
 * Los destinos son explícitos y se resuelven respecto a la página consumidora.
 * @param {{rolesPermitidos?: string[], destinoLogin: string,
 * destinoSinPermiso: string}} opciones Sin roles: cualquier sesión real válida.
 * Una lista vacía no permite ningún rol. Solo se aceptan ADMIN y USER.
 * @returns {Promise<boolean>} true únicamente tras una validación remota vigente.
 * @throws {TypeError} Configuración de roles o destinos incorrecta.
 */
export async function requerirSesion({ rolesPermitidos, destinoLogin, destinoSinPermiso } = {}) {
    if (![destinoLogin, destinoSinPermiso].every((destino) =>
        typeof destino === "string" && destino.trim().length > 0)) {
        throw new TypeError("Debes indicar los destinos de login y acceso sin permiso.");
    }
    if (rolesPermitidos !== undefined && (!Array.isArray(rolesPermitidos)
        || !rolesPermitidos.every((rol) => [ROLES.ADMIN, ROLES.USER].includes(rol)))) {
        throw new TypeError("Los roles permitidos deben ser una lista de ADMIN o USER.");
    }
    // Copia la política para que no cambie mientras se espera al servidor.
    const roles = rolesPermitidos === undefined ? null : [...rolesPermitidos];
    const proteccion = ++ultimaProteccion;
    const token = obtenerToken();

    let resultado;
    try {
        resultado = await validarSesion();
    } catch {
        // Ante un fallo inesperado tampoco se concede acceso ni se borra sesión.
        return false;
    }
    if (proteccion !== ultimaProteccion) return false;

    const tokenActual = obtenerToken();
    if (resultado.estado === "sin_sesion" || resultado.estado === "invalida") {
        // Un 401 puede haber eliminado el token; uno nuevo no debe provocar navegación.
        if (tokenActual !== null && tokenActual !== token) return false;
        window.location.replace(destinoLogin);
        return false;
    }
    if (resultado.estado !== "autenticada" || !token || tokenActual !== token) return false;

    if (roles && !roles.includes(resultado.perfil.rol)) {
        window.location.replace(destinoSinPermiso);
        return false;
    }
    return true;
}

/** @returns {Promise<boolean>} Adaptación compatible con homePageAdmin.html. */
export async function requerirAdmin() {
    return requerirSesion({
        rolesPermitidos: [ROLES.ADMIN],
        destinoLogin: "login.html",
        destinoSinPermiso: "productos.html"
    });
}
