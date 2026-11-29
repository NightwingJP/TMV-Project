// =============================================================================
// TMV - Datos de usuarios (UsuarioData.js)
// -----------------------------------------------------------------------------
// Autenticación real y compatibilidad temporal con los formularios simulados.
// Las funciones locales nunca validan JWT ni respaldan fallos del backend.
// =============================================================================

import { apiFetch } from "../services/api.js";
import {
    obtenerToken, leerTokenEstricto, obtenerPerfil, guardarSesionJWT, limpiarSesionJWT,
    TOKEN_STORAGE_KEY, SESSION_STORAGE_KEY, LEGACY_SESSION_STORAGE_KEY
} from "./sessionStorage.js";

export { SESSION_STORAGE_KEY };

// Roles disponibles en la aplicación
export const ROLES = {
    ADMIN: "ADMIN",
    USER: "USER",
    CLIENTE: "cliente"
};

// Página a la que se redirige cada rol después de iniciar sesión.
// Las rutas son relativas a pages/login.html
export const RUTAS_POR_ROL = {
    [ROLES.ADMIN]: "homePageAdmin.html",
    [ROLES.USER]: "productos.html",
    admin: "homePageAdmin.html", // Compatibilidad con usuarios locales existentes.
    [ROLES.CLIENTE]: "productos.html"
};

// Usuarios fijos del sistema (administrador y cliente de prueba)
export const USUARIOS_FIJOS = [
    {
        nombre: "Administrador TMV",
        email: "admin@tmv.com",
        password: "Admin#2026",
        rol: "admin"
    },
    {
        nombre: "Cliente TMV",
        email: "cliente@tmv.com",
        password: "Cliente#2026",
        rol: ROLES.CLIENTE
    }
];

// Clave de localStorage para guardar y leer los usuarios registrados dinámicamente
export const USERS_STORAGE_KEY = "tmvUsuarios";

// Una operación iniciada antes de un logout o de otro login no puede publicar sesión.
let revisionSesion = 0;
let ultimaValidacion = 0;
if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
        if (event.key === TOKEN_STORAGE_KEY || event.key === null) revisionSesion++;
    });
}

function errorSesionCambiada() {
    const error = new Error("La sesión cambió durante la operación. Intenta de nuevo.");
    error.kind = "session-changed";
    return error;
}

// Valida únicamente el contrato del DTO y devuelve una lista permitida de campos.
function perfilDesdeDTO(dto) {
    if (!dto || typeof dto !== "object" || Array.isArray(dto)
        || !Number.isSafeInteger(dto.id) || dto.id <= 0
        || !["usuario", "email"].every((campo) =>
            typeof dto[campo] === "string" && dto[campo].trim())
        || ![ROLES.ADMIN, ROLES.USER].includes(dto.rol)
        || typeof dto.direccion !== "string"
        || (dto.telefono !== undefined && typeof dto.telefono !== "string")) {
        const error = new Error("El servidor devolvió un perfil de usuario inválido.");
        error.kind = "invalid-response";
        throw error;
    }
    const perfil = {
        id: dto.id, usuario: dto.usuario, email: dto.email,
        direccion: dto.direccion, rol: dto.rol
    };
    if (dto.telefono !== undefined) perfil.telefono = dto.telefono;
    return perfil;
}

/**
 * POST /auth/login. Devuelve Promise<perfil> y guarda el JWT real.
 * Rechaza errores HTTP, persistencia o respuestas de operaciones reemplazadas.
 */
export async function iniciarSesion({ email, contrasenia } = {}) {
    const revision = ++revisionSesion;
    const tokenAnterior = obtenerToken();
    const dto = await apiFetch("/auth/login", {
        method: "POST", skipAuth: true,
        body: JSON.stringify({ email, contrasenia })
    });
    if (revision !== revisionSesion || obtenerToken() !== tokenAnterior) {
        throw errorSesionCambiada();
    }
    const perfil = perfilDesdeDTO(dto);
    if (typeof dto.token !== "string" || !dto.token || /\s/.test(dto.token)) {
        const error = new Error("El servidor no devolvió un token válido.");
        error.kind = "invalid-response";
        throw error;
    }
    guardarSesionJWT({ token: dto.token, perfil });
    return perfil;
}

/** POST /auth/register. Devuelve Promise<perfil>; no inicia ni cambia sesión. */
export async function registrarUsuario(datosDTO = {}) {
    const { usuario, telefono, email, direccion, contrasenia } = datosDTO;
    const dto = await apiFetch("/auth/register", {
        method: "POST", skipAuth: true,
        body: JSON.stringify({ usuario, telefono, email, direccion, contrasenia })
    });
    return perfilDesdeDTO(dto);
}

/**
 * GET /auth/me. Nunca consulta usuarios simulados.
 * @returns {Promise<{estado: 'autenticada'|'sin_sesion'|'invalida'|'no_verificable',
 * perfil?: object, error?: Error}>}
 * Los fallos de red, almacenamiento o respuestas reemplazadas no autorizan acceso.
 */
export async function validarSesion() {
    let token;
    try {
        token = leerTokenEstricto();
    } catch (error) {
        return { estado: "no_verificable", error };
    }
    if (!token) return { estado: "sin_sesion" };
    const revision = revisionSesion;
    const consulta = ++ultimaValidacion;
    let guardandoPerfil = false;
    try {
        const dto = await apiFetch("/auth/me");
        if (revision !== revisionSesion || consulta !== ultimaValidacion || leerTokenEstricto() !== token) {
            throw errorSesionCambiada();
        }
        const perfil = perfilDesdeDTO(dto);
        guardandoPerfil = true;
        guardarSesionJWT({ token, perfil });
        return { estado: "autenticada", perfil };
    } catch (error) {
        let actual;
        try {
            actual = leerTokenEstricto();
        } catch (sessionReadError) {
            // Conserva, por ejemplo, un 401 original y el fallo de limpieza de apiFetch.
            if (error.kind !== "storage") error.sessionReadError = sessionReadError;
            return { estado: "no_verificable", error };
        }
        if (revision !== revisionSesion || consulta !== ultimaValidacion
            || (!guardandoPerfil && actual !== token && !(error.status === 401 && actual === null))) {
            return { estado: "no_verificable", error: errorSesionCambiada() };
        }
        // apiFetch ya intentó limpiar el token rechazado, sin ocultar errores HTTP.
        return { estado: error.status === 401 ? "invalida" : "no_verificable", error };
    }
}

function perfilLegacy(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos)
        || !["nombre", "email", "rol"].every((campo) =>
            typeof datos[campo] === "string" && datos[campo].trim())) return null;
    return { nombre: datos.nombre, email: datos.email, rol: datos.rol };
}

// Migración diferida: no escribe al importar y nunca mueve perfiles asociados a JWT.
function separarSesionAnterior() {
    if (localStorage.getItem(TOKEN_STORAGE_KEY) !== null) return;
    const texto = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!texto) return;
    let perfil;
    try { perfil = perfilLegacy(JSON.parse(texto)); } catch { return; }
    if (!perfil) return;
    localStorage.setItem(LEGACY_SESSION_STORAGE_KEY, JSON.stringify(perfil));
    localStorage.removeItem(SESSION_STORAGE_KEY);
}

/**
 * Obtiene la lista de usuarios registrados almacenados en localStorage.
 * @returns {Array<object>}
 */
export function obtenerUsuariosRegistrados() {
    try {
        const data = localStorage.getItem(USERS_STORAGE_KEY);
        const usuarios = data ? JSON.parse(data) : [];
        return Array.isArray(usuarios) ? usuarios : [];
    } catch (error) {
        console.warn("[TMV Auth] Error al leer usuarios registrados de localStorage:", error);
        return [];
    }
}

/**
 * Comprueba si un correo ya se encuentra registrado (en usuarios fijos o en localStorage).
 * @param {string} email
 * @returns {boolean}
 */
export function existeUsuario(email) {
    const correoNormalizado = (email || "").trim().toLowerCase();
    if (!correoNormalizado) return false;

    // 1. Revisa usuarios fijos
    const existeEnFijos = USUARIOS_FIJOS.some(
        (u) => u.email.toLowerCase() === correoNormalizado
    );
    if (existeEnFijos) return true;

    // 2. Revisa usuarios en localStorage
    const registrados = obtenerUsuariosRegistrados();
    return registrados.some(
        (u) => (u.email || "").toLowerCase() === correoNormalizado
    );
}

/**
 * Guarda un nuevo usuario en localStorage si su correo no está registrado previamente.
 * @param {object} nuevoUsuario - Datos del usuario { nombre, phone, email, password, rol }
 * @returns {{ exito: boolean, usuario?: object, mensaje?: string }}
 */
export function guardarUsuario(nuevoUsuario) {
    if (!nuevoUsuario || !nuevoUsuario.email || !nuevoUsuario.password) {
        return { exito: false, mensaje: "Datos de usuario incompletos." };
    }

    const emailNormalizado = nuevoUsuario.email.trim().toLowerCase();

    if (existeUsuario(emailNormalizado)) {
        return {
            exito: false,
            mensaje: "Este correo electrónico ya se encuentra registrado."
        };
    }

    const usuarioParaGuardar = {
        nombre: (nuevoUsuario.nombre || nuevoUsuario.fullName || "").trim(),
        phone: (nuevoUsuario.phone || "").trim(),
        email: emailNormalizado,
        password: nuevoUsuario.password,
        rol: nuevoUsuario.rol || ROLES.CLIENTE,
        fechaRegistro: new Date().toISOString()
    };

    try {
        const registrados = obtenerUsuariosRegistrados();
        registrados.push(usuarioParaGuardar);
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(registrados));
        return { exito: true, usuario: usuarioParaGuardar };
    } catch (error) {
        console.error("[TMV Auth] Error al guardar usuario en localStorage:", error);
        return {
            exito: false,
            mensaje: "No se pudo guardar el usuario en el almacenamiento local."
        };
    }
}

/**
 * Busca un usuario por correo (sin distinguir mayúsculas) y contraseña (exacta)
 * tanto en usuarios fijos como en usuarios registrados en localStorage.
 * @param {string} email
 * @param {string} password
 * @returns {object|null} El usuario encontrado o null si las credenciales no coinciden
 */
export function buscarUsuarioFijo(email, password) {
    const correo = (email || "").trim().toLowerCase();
    if (!correo || !password) return null;

    // 1. Buscar en usuarios fijos
    const usuarioFijo = USUARIOS_FIJOS.find(
        (usuario) => usuario.email.toLowerCase() === correo && usuario.password === password
    );
    if (usuarioFijo) return usuarioFijo;

    // 2. Buscar en usuarios registrados en localStorage
    const registrados = obtenerUsuariosRegistrados();
    const usuarioRegistrado = registrados.find(
        (usuario) => (usuario.email || "").toLowerCase() === correo && usuario.password === password
    );

    return usuarioRegistrado || null;
}

// Alias para mantener coherencia semántica en nuevos desarrollos
export const buscarUsuario = buscarUsuarioFijo;

/**
 * Guarda exclusivamente una sesión simulada (sin contraseña). Contrato síncrono.
 * @param {object} usuario
 */
export function guardarSesion(usuario) {
    try {
        separarSesionAnterior();
        localStorage.setItem(
            LEGACY_SESSION_STORAGE_KEY,
            JSON.stringify({
                nombre: usuario.nombre,
                email: usuario.email,
                rol: usuario.rol
            })
        );
    } catch (error) {
        console.warn("[TMV Auth] No se pudo guardar la sesión:", error);
    }
}

/**
 * Lectura local síncrona; no acredita autenticación.
 * Con token presente solo devuelve el perfil JWT, sin respaldo simulado.
 * @returns {object|null} Perfil JWT o perfil heredado, según la sesión existente.
 */
export function obtenerSesion() {
    try {
        if (localStorage.getItem(TOKEN_STORAGE_KEY) !== null) return obtenerPerfil();
        separarSesionAnterior();
        return perfilLegacy(JSON.parse(localStorage.getItem(LEGACY_SESSION_STORAGE_KEY)));
    } catch {
        return null;
    }
}

/**
 * Cierra ambas sesiones e invalida operaciones pendientes, sin navegar.
 * @returns {boolean} false si el almacenamiento impidió completar la limpieza.
 */
export function cerrarSesion() {
    revisionSesion++;
    let completa = true;
    try {
        limpiarSesionJWT();
    } catch {
        completa = false;
    }
    try {
        localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
    } catch {
        completa = false;
    }
    return completa;
}
