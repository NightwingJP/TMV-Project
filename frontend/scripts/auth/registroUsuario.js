// =============================================================================
// TMV - Registro de usuarios (registroUsuario.js)
// -----------------------------------------------------------------------------
// Valida los campos de registro alineados con UsuarioServiceJPA del backend y
// registra al usuario real mediante registrarUsuario() de UsuarioData.js
// (POST /auth/register).
// =============================================================================

import {
    validateName,
    validateEmail,
    validatePassword
} from "../utils/utils.js";
import { registrarUsuario as registrarUsuarioBackend } from "./UsuarioData.js";

const MAX_USUARIO_LENGTH = 50;
const MAX_DIRECCION_LENGTH = 255;
const MAX_PASSWORD_LENGTH = 255;

// -----------------------------------------------------------------------------
// FUNCIONES DE VALIDACIÓN DE CAMPOS (alineadas con UsuarioServiceJPA)
// -----------------------------------------------------------------------------

// Valida nombre completo (solo letras, al menos nombre y apellido, máx. 50 caracteres)
export function validarNombre(nombre) {
    const mensajeError = validateName(nombre);
    if (mensajeError) {
        return mensajeError;
    }

    const nombreLimpio = (nombre || "").trim().replace(/\s+/g, " ");
    if (nombreLimpio.length > MAX_USUARIO_LENGTH) {
        return `El nombre no puede superar los ${MAX_USUARIO_LENGTH} caracteres.`;
    }

    return "";
}

// Valida que el teléfono contenga únicamente números y tenga exactamente 10 dígitos
export function validarTelefono(telefono) {
    const raw = (telefono || "").trim();

    if (raw === "") {
        return "Ingresa tu número de teléfono.";
    }

    if (!/^\d+$/.test(raw)) {
        return "El teléfono solo puede contener números.";
    }

    if (raw.length !== 10) {
        return "El teléfono debe tener exactamente 10 dígitos.";
    }

    return "";
}

// Valida el formato del correo mediante las reglas de utils.js (máx. 100 caracteres)
export function validarCorreo(correo) {
    return validateEmail(correo);
}

// Valida la dirección de entrega (obligatoria, máx. 255 caracteres)
export function validarDireccion(direccion) {
    const limpia = (direccion || "").trim();

    if (limpia === "") {
        return "Ingresa tu dirección de entrega.";
    }

    if (limpia.length > MAX_DIRECCION_LENGTH) {
        return `La dirección no puede superar los ${MAX_DIRECCION_LENGTH} caracteres.`;
    }

    return "";
}

// Valida que la contraseña cumpla los requisitos de seguridad (8-255 caracteres)
export function validarContrasena(contrasena) {
    const mensajeError = validatePassword(contrasena);
    if (mensajeError) {
        return mensajeError;
    }

    if ((contrasena || "").length > MAX_PASSWORD_LENGTH) {
        return `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres.`;
    }

    return "";
}

export function validarRegistro(datos) {
    const errores = {
        fullName: validarNombre(datos?.fullName),
        phone: validarTelefono(datos?.phone),
        email: validarCorreo(datos?.email),
        address: validarDireccion(datos?.address),
        password: validarContrasena(datos?.password)
    };

    const valido = Object.values(errores).every((e) => e === "");
    return { valido, errores };
}

// -----------------------------------------------------------------------------
// COMUNICACIÓN CON EL BACKEND (vía UsuarioData.registrarUsuario)
// -----------------------------------------------------------------------------

/**
 * Registra un nuevo usuario en POST /auth/register.
 * @param {{ fullName: string, phone: string, email: string, address: string, password: string }} datosFormulario
 * @returns {Promise<{ exito: boolean, usuario?: object, status?: number, mensaje?: string }>}
 */
export async function registrarUsuario(datosFormulario) {
    try {
        const perfil = await registrarUsuarioBackend({
            usuario: (datosFormulario?.fullName || "").trim().replace(/\s+/g, " "),
            telefono: (datosFormulario?.phone || "").trim(),
            email: (datosFormulario?.email || "").trim().toLowerCase(),
            direccion: (datosFormulario?.address || "").trim(),
            contrasenia: datosFormulario?.password || ""
        });
        return { exito: true, usuario: perfil };
    } catch (error) {
        return {
            exito: false,
            status: error?.status,
            mensaje: error?.message || "Ocurrió un error al registrar el usuario."
        };
    }
}

// -----------------------------------------------------------------------------
// INICIALIZACIÓN Y EVENTOS DEL DOM
// -----------------------------------------------------------------------------

export function initRegistroUsuario() {
    if (typeof document === "undefined") return;

    const formularioRegistro = document.getElementById("form-signup");
    if (!formularioRegistro || formularioRegistro.dataset.registerBound === "true") return;
    formularioRegistro.dataset.registerBound = "true";

    const campoNombre = document.getElementById("signup-fullname");
    const errorNombre = document.getElementById("error-fullname");

    const campoTelefono = document.getElementById("signup-phone");
    const errorTelefono = document.getElementById("error-phone");

    const campoCorreo = document.getElementById("signup-email");
    const errorCorreo = document.getElementById("error-email");

    const campoDireccion = document.getElementById("signup-address");
    const errorDireccion = document.getElementById("error-address");

    const campoPassword = document.getElementById("signup-password");
    const errorPassword = document.getElementById("error-password");

    const feedbackRegistro = document.getElementById("signup-feedback");
    const botonEnviar = formularioRegistro.querySelector('button[type="submit"]');
    const textoOriginalBoton = botonEnviar?.textContent || "Registrarse";

    const limpiarFeedbackRegistro = () => {
        if (!feedbackRegistro) return;
        feedbackRegistro.textContent = "";
        feedbackRegistro.className = "auth-feedback";
        feedbackRegistro.removeAttribute("role");
    };

    const mostrarFeedbackRegistro = (mensaje, tipo) => {
        if (!feedbackRegistro) return;
        feedbackRegistro.textContent = mensaje;
        feedbackRegistro.className = `auth-feedback ${tipo === "ok" ? "is-success" : "is-error"}`;
        feedbackRegistro.setAttribute("role", tipo === "ok" ? "status" : "alert");
    };

    const campos = [
        { input: campoNombre, errorEl: errorNombre, errorId: "error-fullname", validate: validarNombre, revisado: false },
        { input: campoTelefono, errorEl: errorTelefono, errorId: "error-phone", validate: validarTelefono, revisado: false },
        { input: campoCorreo, errorEl: errorCorreo, errorId: "error-email", validate: validarCorreo, revisado: false },
        { input: campoDireccion, errorEl: errorDireccion, errorId: "error-address", validate: validarDireccion, revisado: false },
        { input: campoPassword, errorEl: errorPassword, errorId: "error-password", validate: validarContrasena, revisado: false }
    ];

    const comprobarCampo = (campo) => {
        if (!campo.input) return true;
        const mensaje = campo.validate(campo.input.value);
        if (campo.errorEl) campo.errorEl.textContent = mensaje;
        campo.input.setAttribute("aria-invalid", mensaje ? "true" : "false");
        return mensaje === "";
    };

    campos.forEach((campo) => {
        if (!campo.input) return;
        campo.input.setAttribute("aria-describedby", campo.errorId);
        if (campo.errorEl) campo.errorEl.setAttribute("aria-live", "polite");

        campo.input.addEventListener("blur", () => {
            campo.revisado = true;
            comprobarCampo(campo);
        });

        campo.input.addEventListener("input", () => {
            if (campo.revisado) comprobarCampo(campo);
            limpiarFeedbackRegistro();
        });
    });

    let enviando = false;

    formularioRegistro.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (enviando) return;

        limpiarFeedbackRegistro();

        let primerInvalido = null;
        campos.forEach((campo) => {
            campo.revisado = true;
            const esValido = comprobarCampo(campo);
            if (!esValido && !primerInvalido) {
                primerInvalido = campo.input;
            }
        });

        if (primerInvalido) {
            primerInvalido.focus();
            return;
        }

        const datos = {
            fullName: campoNombre?.value || "",
            phone: campoTelefono?.value || "",
            email: campoCorreo?.value || "",
            address: campoDireccion?.value || "",
            password: campoPassword?.value || ""
        };
        const emailIngresado = datos.email.trim().toLowerCase();

        enviando = true;
        if (botonEnviar) {
            botonEnviar.disabled = true;
            botonEnviar.textContent = "Registrando...";
        }

        try {
            const resultado = await registrarUsuario(datos);

            if (resultado.exito) {
                mostrarFeedbackRegistro(
                    "¡Registro exitoso! Ya puedes iniciar sesión con tus credenciales.",
                    "ok"
                );

                formularioRegistro.reset();
                campos.forEach((campo) => {
                    campo.revisado = false;
                    if (campo.errorEl) campo.errorEl.textContent = "";
                    campo.input?.setAttribute("aria-invalid", "false");
                });

                const campoSigninEmail = document.getElementById("signin-email");
                if (campoSigninEmail) {
                    campoSigninEmail.value = emailIngresado;
                }

                setTimeout(() => {
                    const notebook = document.getElementById("authNotebook");
                    notebook?.classList.remove("active");
                    const campoSigninPass = document.getElementById("signin-password");
                    campoSigninPass?.focus();
                }, 1500);
                return;
            }

            const msg = resultado.mensaje || "Ocurrió un error al registrar el usuario.";
            mostrarFeedbackRegistro(msg, "error");

            if (resultado.status === 409) {
                const msgLower = msg.toLowerCase();
                if (msgLower.includes("email") || msgLower.includes("correo")) {
                    if (errorCorreo) errorCorreo.textContent = msg;
                    campoCorreo?.setAttribute("aria-invalid", "true");
                    campoCorreo?.focus();
                } else if (msgLower.includes("usuario") || msgLower.includes("nombre")) {
                    if (errorNombre) errorNombre.textContent = msg;
                    campoNombre?.setAttribute("aria-invalid", "true");
                    campoNombre?.focus();
                }
            }
        } finally {
            enviando = false;
            if (botonEnviar) {
                botonEnviar.disabled = false;
                botonEnviar.textContent = textoOriginalBoton;
            }
        }
    });
}
