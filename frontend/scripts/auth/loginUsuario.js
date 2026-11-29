// =============================================================================
// TMV - Inicio de sesión (loginUsuario.js)
// -----------------------------------------------------------------------------
// Valida los campos del login y autentica mediante iniciarSesion() de
// UsuarioData.js (POST /auth/login con JWT):
//   - ADMIN -> homePageAdmin.html
//   - USER  -> productos.html (o tmvRedirectAfterLogin si aplica)
//   - Error -> mensaje visual en #signin-feedback
// =============================================================================

import { validateEmail } from "../utils/utils.js";
import {
    iniciarSesion,
    validarSesion,
    ROLES,
    RUTAS_POR_ROL
} from "./UsuarioData.js";
import { obtenerToken } from "./sessionStorage.js";

const REDIRECT_STORAGE_KEY = "tmvRedirectAfterLogin";

/**
 * Valida que el primer campo del login contenga un correo electrónico válido.
 * @param {string} correo
 * @returns {string} Mensaje de error o cadena vacía si es válido
 */
export function validarCorreoLogin(correo) {
    return validateEmail(correo);
}

/**
 * Valida que el campo de contraseña en el login no esté vacío.
 * @param {string} contrasena
 * @returns {string} Mensaje de error o cadena vacía si es válido
 */
export function validarContrasenaLogin(contrasena) {
    if ((contrasena || "").trim() === "") {
        return "Ingresa tu contraseña.";
    }
    return "";
}

/**
 * Valida ambos campos del formulario de inicio de sesión.
 * @param {string} correo
 * @param {string} contrasena
 * @returns {{ valido: boolean, errores: { email: string, password: string } }}
 */
export function validarCamposLogin(correo, contrasena) {
    const errorEmail = validarCorreoLogin(correo);
    const errorPassword = validarContrasenaLogin(contrasena);

    return {
        valido: errorEmail === "" && errorPassword === "",
        errores: {
            email: errorEmail,
            password: errorPassword
        }
    };
}

/**
 * Muestra el mensaje de alerta visual en el contenedor de feedback del formulario.
 * @param {HTMLElement | null} feedbackEl
 * @param {string | string[]} mensajes
 */
function mostrarAlertaLogin(feedbackEl, mensajes) {
    if (!feedbackEl) return;
    const texto = Array.isArray(mensajes) ? mensajes.join(" ") : mensajes;
    feedbackEl.textContent = texto;
    feedbackEl.className = "auth-feedback is-error";
    feedbackEl.setAttribute("role", "alert");
}

/**
 * Limpia el contenedor visual de alertas del formulario de login.
 * @param {HTMLElement | null} feedbackEl
 */
function limpiarAlertaLogin(feedbackEl) {
    if (!feedbackEl) return;
    feedbackEl.textContent = "";
    feedbackEl.className = "auth-feedback";
    feedbackEl.removeAttribute("role");
}

/**
 * Lee y elimina la URL guardada antes de redirigir al login.
 * @returns {string | null}
 */
function consumirRedireccionPostLogin() {
    try {
        const url = sessionStorage.getItem(REDIRECT_STORAGE_KEY);
        if (url) sessionStorage.removeItem(REDIRECT_STORAGE_KEY);
        return url || null;
    } catch {
        return null;
    }
}

/**
 * Determina el destino tras iniciar sesión respetando tmvRedirectAfterLogin
 * cuando pertenece al mismo origen y es válido para el rol del usuario.
 * @param {string} rol
 * @returns {string}
 */
function resolverDestinoPostLogin(rol) {
    const destinoPorDefecto = RUTAS_POR_ROL[rol] || "productos.html";
    const redirectGuardado = consumirRedireccionPostLogin();

    if (!redirectGuardado || typeof window === "undefined") {
        return destinoPorDefecto;
    }

    try {
        const parsed = new URL(redirectGuardado, window.location.href);
        if (parsed.origin !== window.location.origin) {
            return destinoPorDefecto;
        }
        const pathLower = parsed.pathname.toLowerCase();
        if (pathLower.endsWith("/login.html")) {
            return destinoPorDefecto;
        }
        if (pathLower.endsWith("/homepageadmin.html") && rol !== ROLES.ADMIN) {
            return destinoPorDefecto;
        }
        return parsed.href;
    } catch {
        return destinoPorDefecto;
    }
}

/**
 * Autentica al usuario contra POST /auth/login mediante UsuarioData.iniciarSesion.
 * La persistencia del JWT y del perfil se realiza dentro de iniciarSesion().
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ exito: boolean, usuario?: object, destino?: string, status?: number, mensaje?: string }>}
 */
export async function autenticarUsuario(email, password) {
    try {
        const perfil = await iniciarSesion({
            email: (email || "").trim().toLowerCase(),
            contrasenia: password || ""
        });

        return {
            exito: true,
            usuario: perfil,
            destino: resolverDestinoPostLogin(perfil.rol)
        };
    } catch (error) {
        return {
            exito: false,
            status: error?.status,
            mensaje: error?.message || "Correo o contraseña incorrectos."
        };
    }
}

/**
 * Inicializa las validaciones, eventos y autenticación del formulario de login (#form-signin).
 */
export function initLoginUsuario() {
    if (typeof document === "undefined") return;

    const formularioLogin = document.getElementById("form-signin");
    if (!formularioLogin || formularioLogin.dataset.loginBound === "true") return;
    formularioLogin.dataset.loginBound = "true";

    // Si ya existe un JWT vigente validado por /auth/me, redirigir directamente según rol
    if (obtenerToken()) {
        validarSesion()
            .then((resultado) => {
                if (resultado?.estado === "autenticada" && resultado.perfil) {
                    window.location.replace(resolverDestinoPostLogin(resultado.perfil.rol));
                }
            })
            .catch(() => { /* Si el backend no responde, permitir usar el formulario */ });
    }

    const campoEmail = document.getElementById("signin-email");
    const errorEmail = document.getElementById("error-signin-email");
    const campoPassword = document.getElementById("signin-password");
    const errorPassword = document.getElementById("error-signin-password");
    const feedbackLogin = document.getElementById("signin-feedback");
    const botonIngresar = formularioLogin.querySelector('button[type="submit"]');
    const textoOriginalBoton = botonIngresar?.textContent || "Ingresar";

    const comprobarEmail = () => {
        if (!campoEmail) return "";
        const mensaje = validarCorreoLogin(campoEmail.value);
        if (errorEmail) errorEmail.textContent = mensaje;
        campoEmail.setAttribute("aria-invalid", mensaje ? "true" : "false");
        return mensaje;
    };

    const comprobarPassword = () => {
        if (!campoPassword) return "";
        const mensaje = validarContrasenaLogin(campoPassword.value);
        if (errorPassword) errorPassword.textContent = mensaje;
        campoPassword.setAttribute("aria-invalid", mensaje ? "true" : "false");
        return mensaje;
    };

    // 1. Validación en tiempo real (blur / input)
    let emailRevisado = false;
    let passwordRevisado = false;

    if (campoEmail) {
        campoEmail.setAttribute("aria-describedby", "error-signin-email");
        if (errorEmail) errorEmail.setAttribute("aria-live", "polite");

        campoEmail.addEventListener("blur", () => {
            emailRevisado = true;
            comprobarEmail();
        });

        campoEmail.addEventListener("input", () => {
            if (emailRevisado) comprobarEmail();
            limpiarAlertaLogin(feedbackLogin);
        });
    }

    if (campoPassword) {
        campoPassword.setAttribute("aria-describedby", "error-signin-password");
        if (errorPassword) errorPassword.setAttribute("aria-live", "polite");

        campoPassword.addEventListener("blur", () => {
            passwordRevisado = true;
            comprobarPassword();
        });

        campoPassword.addEventListener("input", () => {
            if (passwordRevisado) comprobarPassword();
            limpiarAlertaLogin(feedbackLogin);
        });
    }

    let enviando = false;

    // 2. Envío del formulario al backend
    formularioLogin.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (enviando) return;

        limpiarAlertaLogin(feedbackLogin);

        emailRevisado = true;
        passwordRevisado = true;

        const errEmail = comprobarEmail();
        const errPassword = comprobarPassword();

        if (errEmail || errPassword) {
            const errores = [errEmail, errPassword].filter(Boolean);
            mostrarAlertaLogin(feedbackLogin, errores);
            (errEmail ? campoEmail : campoPassword)?.focus();
            return;
        }

        const email = (campoEmail?.value || "").trim();
        const password = campoPassword?.value || "";

        enviando = true;
        if (botonIngresar) {
            botonIngresar.disabled = true;
            botonIngresar.textContent = "Ingresando...";
        }

        try {
            const resultado = await autenticarUsuario(email, password);

            if (!resultado.exito) {
                mostrarAlertaLogin(feedbackLogin, resultado.mensaje);
                campoPassword?.focus();
                return;
            }

            window.location.href = resultado.destino;
        } finally {
            enviando = false;
            if (botonIngresar) {
                botonIngresar.disabled = false;
                botonIngresar.textContent = textoOriginalBoton;
            }
        }
    });
}
