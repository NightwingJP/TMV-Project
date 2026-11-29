// Almacenamiento local compartido. No verifica JWT ni concede permisos.
export const TOKEN_STORAGE_KEY = "tmvToken";
export const SESSION_STORAGE_KEY = "tmvSesion";
export const LEGACY_SESSION_STORAGE_KEY = "tmvSesionLegacy";

function tokenValido(token) {
    return typeof token === "string" && token.length > 0 && !/\s/.test(token);
}

// Lista explícita de campos: nunca persistir contraseñas ni datos adicionales.
function normalizarPerfil(perfil) {
    if (!perfil || typeof perfil !== "object" || Array.isArray(perfil)) return null;
    if (!Number.isSafeInteger(perfil.id) || perfil.id <= 0) return null;
    if (!["usuario", "email", "rol"].every((campo) =>
        typeof perfil[campo] === "string" && perfil[campo].trim().length > 0
    )) return null;
    if (typeof perfil.direccion !== "string") return null;
    if (perfil.telefono !== undefined && typeof perfil.telefono !== "string") return null;

    const resultado = {
        id: perfil.id,
        usuario: perfil.usuario,
        email: perfil.email,
        direccion: perfil.direccion,
        rol: perfil.rol
    };
    if (perfil.telefono !== undefined) resultado.telefono = perfil.telefono;
    return resultado;
}

/**
 * @returns {string|null} Token almacenado; no garantiza firma ni vigencia.
 * @throws {Error} kind=storage si la lectura no es posible.
 */
export function leerTokenEstricto() {
    try {
        const token = localStorage.getItem(TOKEN_STORAGE_KEY);
        return tokenValido(token) ? token : null;
    } catch {
        const error = new Error("No se pudo leer el almacenamiento de sesión.");
        error.kind = "storage";
        throw error;
    }
}

/** @returns {string|null} Lectura tolerante, también devuelve null si falla el almacenamiento. */
export function obtenerToken() {
    try {
        return leerTokenEstricto();
    } catch {
        return null;
    }
}

/** @returns {object|null} Perfil local con token presente; no acredita autenticación. */
export function obtenerPerfil() {
    try {
        if (!obtenerToken()) return null;
        return normalizarPerfil(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY)));
    } catch {
        return null;
    }
}

/**
 * Elimina ambas credenciales sin tocar la sesión heredada.
 * @param {string} [tokenEsperado] Si se indica, exige coincidencia exacta.
 * @returns {boolean} false si el token cambió; true si la limpieza se completó.
 * @throws {Error} Si no se puede acceder o limpiar el almacenamiento.
 */
export function limpiarSesionJWT(tokenEsperado) {
    let storage;
    try {
        storage = localStorage;
        if (tokenEsperado !== undefined && storage.getItem(TOKEN_STORAGE_KEY) !== tokenEsperado) {
            return false;
        }
    } catch {
        throw new Error("No se pudo acceder al almacenamiento de sesión.");
    }

    let fallo = false;
    for (const clave of [TOKEN_STORAGE_KEY, SESSION_STORAGE_KEY]) {
        try {
            storage.removeItem(clave);
        } catch {
            fallo = true;
        }
    }
    if (fallo) throw new Error("No se pudo limpiar completamente la sesión.");
    return true;
}

/**
 * Guarda un perfil permitido y publica un token nuevo al final de la escritura.
 * Si el token no cambió, solo actualiza el perfil: no genera eventos de cambio
 * de token en otras pestañas durante una validación de la misma sesión.
 * @param {{token: string, perfil: object}} sesion
 * @returns {void}
 * @throws {TypeError} Datos inválidos; conserva el almacenamiento existente.
 * @throws {Error} Fallo de persistencia; intenta eliminar ambas credenciales.
 * localStorage no es transaccional: si también bloquea las eliminaciones,
 * no puede garantizarse la limpieza física; el fallo siempre se informa.
 */
export function guardarSesionJWT(sesion) {
    const perfil = normalizarPerfil(sesion?.perfil);
    if (!tokenValido(sesion?.token) || !perfil) {
        throw new TypeError("El token o el perfil de sesión no son válidos.");
    }

    try {
        const storage = localStorage;
        if (storage.getItem(TOKEN_STORAGE_KEY) === sesion.token) {
            storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(perfil));
            return;
        }
        storage.removeItem(TOKEN_STORAGE_KEY);
        storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(perfil));
        storage.setItem(TOKEN_STORAGE_KEY, sesion.token);
    } catch {
        try {
            limpiarSesionJWT();
        } catch {
            throw new Error("No se pudo guardar ni limpiar completamente la sesión.");
        }
        throw new Error("No se pudo guardar la sesión; se eliminaron las credenciales locales.");
    }
}
