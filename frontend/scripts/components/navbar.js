import { getTotalCartCount } from "../pages/carrito.js";
import { ROLES, cerrarSesion } from "../auth/UsuarioData.js";
import {
    obtenerToken,
    obtenerPerfil,
    TOKEN_STORAGE_KEY,
    SESSION_STORAGE_KEY
} from "../auth/sessionStorage.js";

const USER_ICON_SVG = `
    <svg class="tmv-auth-icon" viewBox="0 0 24 24" width="16" height="16" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
    </svg>
`;

const LOGOUT_ICON_SVG = `
    <svg class="tmv-auth-icon" viewBox="0 0 24 24" width="16" height="16" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
        <polyline points="16 17 21 12 16 7"></polyline>
        <line x1="21" y1="12" x2="9" y2="12"></line>
    </svg>
`;

// Actualiza el número del carrito en el navbar con el total guardado en localStorage
export function updateNavbarCartBadge() {
    const cartBadge = document.getElementById("tmvCartBadge");
    if (!cartBadge) return;

    const totalCount = getTotalCartCount();
    cartBadge.textContent = String(totalCount);

    cartBadge.classList.remove("badge-pop");
    void cartBadge.offsetWidth;
    cartBadge.classList.add("badge-pop");
}

/**
 * Renderiza los controles de autenticación del navbar público según la sesión JWT:
 *  - Sin sesión: botón "Iniciar Sesión"
 *  - USER: nombre del usuario + botón "Cerrar Sesión"
 *  - ADMIN: enlace "Panel Admin" + botón "Cerrar Sesión"
 */
export function renderNavbarAuthState(pathToRoot, pathToPages) {
    const actionsContainer = document.querySelector(".tmv-actions");
    if (!actionsContainer) return;

    actionsContainer.querySelector("#tmvAuthBtn")?.remove();
    actionsContainer.querySelector("#tmvAuthGroup")?.remove();

    const authGroup = document.createElement("div");
    authGroup.className = "tmv-auth-group";
    authGroup.id = "tmvAuthGroup";

    const token = obtenerToken();
    const perfil = token ? obtenerPerfil() : null;

    if (!token || !perfil) {
        const loginLink = document.createElement("a");
        loginLink.href = `${pathToPages}login.html`;
        loginLink.setAttribute("data-path", "login.html");
        loginLink.className = "btn-tmv-outline tmv-auth-btn";
        loginLink.id = "tmvAuthBtn";
        loginLink.innerHTML = `${USER_ICON_SVG}<span>Iniciar Sesión</span>`;
        authGroup.appendChild(loginLink);
        actionsContainer.appendChild(authGroup);
        return;
    }

    const nombreUsuario = perfil.usuario || perfil.email || "Usuario";

    if (perfil.rol === ROLES.ADMIN) {
        const adminLink = document.createElement("a");
        adminLink.href = `${pathToPages}homePageAdmin.html`;
        adminLink.setAttribute("data-path", "homePageAdmin.html");
        adminLink.className = "btn-tmv tmv-auth-btn tmv-admin-panel-btn";
        adminLink.id = "tmvAdminPanelBtn";
        adminLink.title = `Sesión de administrador: ${nombreUsuario}`;
        adminLink.innerHTML = `${USER_ICON_SVG}<span>Panel Admin</span>`;
        authGroup.appendChild(adminLink);
    } else {
        const userPill = document.createElement("span");
        userPill.className = "tmv-user-pill";
        userPill.id = "tmvUserGreeting";
        userPill.title = perfil.email || nombreUsuario;
        userPill.innerHTML = USER_ICON_SVG;

        const nameSpan = document.createElement("span");
        nameSpan.className = "tmv-user-pill-name";
        nameSpan.textContent = nombreUsuario;
        userPill.appendChild(nameSpan);

        authGroup.appendChild(userPill);
    }

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "btn-tmv-outline tmv-auth-btn tmv-logout-btn";
    logoutBtn.id = "tmvLogoutBtn";
    logoutBtn.setAttribute("aria-label", "Cerrar sesión");
    logoutBtn.innerHTML = `${LOGOUT_ICON_SVG}<span>Cerrar Sesión</span>`;
    logoutBtn.addEventListener("click", (event) => {
        event.preventDefault();
        cerrarSesion();
        window.location.href = `${pathToRoot}index.html`;
    });

    authGroup.appendChild(logoutBtn);
    actionsContainer.appendChild(authGroup);
}

export function initNavbar() {
    const navToggle = document.getElementById("tmvNavToggle");
    const navWrapper = document.getElementById("tmvNavWrapper");
    const navLinks = document.querySelectorAll(".tmv-nav-link");
    const brandLink = document.querySelector(".tmv-brand-link");
    const logoCube = document.querySelector(".tmv-brand-cube");
    const logoLetters = document.querySelector(".tmv-brand-letters");

    const pathname = window.location.pathname;
    const isInsidePages = /\/pages(\/|$)/i.test(pathname);

    const pathToRoot = isInsidePages ? "../" : "./";
    const pathToPages = isInsidePages ? "./" : "pages/";

    // Ajustar rutas según si estamos en la raíz o dentro de /pages/
    if (brandLink) {
        brandLink.setAttribute("href", `${pathToRoot}index.html`);
    }

    if (logoCube) {
        logoCube.setAttribute("src", `${pathToRoot}assets/images/logos/logo-cube.png`);
    }

    if (logoLetters) {
        logoLetters.setAttribute("src", `${pathToRoot}assets/images/logos/logo-tmv.png`);
    }

    const elementsWithPath = document.querySelectorAll("[data-path]");
    elementsWithPath.forEach((element) => {
        const targetPath = element.getAttribute("data-path");
        if (!targetPath) return;

        if (targetPath === "index.html") {
            element.setAttribute("href", `${pathToRoot}index.html`);
        } else {
            element.setAttribute("href", `${pathToPages}${targetPath}`);
        }
    });

    // Renderizar estado de autenticación (visitante / USER / ADMIN)
    renderNavbarAuthState(pathToRoot, pathToPages);

    if (!window.__tmvAuthNavbarStorageBound) {
        window.addEventListener("storage", (event) => {
            if (event.key === TOKEN_STORAGE_KEY || event.key === SESSION_STORAGE_KEY || event.key === null) {
                renderNavbarAuthState(pathToRoot, pathToPages);
            }
        });
        window.__tmvAuthNavbarStorageBound = true;
    }

    const cartBtn = document.getElementById("tmvCartBtn");
    if (cartBtn) {
        cartBtn.addEventListener("click", (event) => {
            if (!obtenerToken()) {
                event.preventDefault();
                const destinoCarrito = new URL(`${pathToPages}carrito.html`, window.location.href).href;
                try {
                    sessionStorage.setItem("tmvRedirectAfterLogin", destinoCarrito);
                } catch {
                    // Ignorar si sessionStorage no está disponible
                }
                window.location.href = `${pathToPages}login.html`;
            }
        });
    }

    // Sincronizar contador del carrito al cargar la página y al recibir cambios
    updateNavbarCartBadge();

    if (!window.__tmvCartNavbarListenerBound) {
        document.addEventListener("cart:updated", () => {
            updateNavbarCartBadge();
        });
        window.__tmvCartNavbarListenerBound = true;
    }

    // Marcar enlace activo según la página actual
    let currentFile = pathname.substring(pathname.lastIndexOf("/") + 1);
    if (!currentFile || currentFile === "") {
        currentFile = "index.html";
    }

    navLinks.forEach((link) => {
        const targetPath = link.getAttribute("data-path");
        if (targetPath === currentFile) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        } else {
            link.classList.remove("active");
            link.removeAttribute("aria-current");
        }
    });

    // Menú móvil
    if (navToggle && navWrapper) {
        navToggle.addEventListener("click", () => {
            const isOpen = navWrapper.classList.toggle("is-open");
            navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        });

        document.addEventListener("click", (event) => {
            if (!navWrapper.contains(event.target) && !navToggle.contains(event.target)) {
                navWrapper.classList.remove("is-open");
                navToggle.setAttribute("aria-expanded", "false");
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && navWrapper.classList.contains("is-open")) {
                navWrapper.classList.remove("is-open");
                navToggle.setAttribute("aria-expanded", "false");
            }
        });
    }
}
