// ==========================================================================
// TMV - Panel de Administración (homePageAdmin.js)
// CRUD de productos contra la API (MySQL): crear, modificar y retirar.
// ==========================================================================

import { requerirAdmin } from "../auth/authGuard.js";
import {
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    normalizarUrlImagen
} from "../services/product-service.js";

const PLACEHOLDER_IMAGE = "https://placehold.co/300x240?text=TMV+Producto";

const MAX_TITULO = 120;
const MAX_CATEGORIA = 60;
const MAX_IMAGEN = 255;

/** Id del producto en edición; null cuando el formulario está en modo "crear". */
let editingProductId = null;
let productosCache = [];
let timerMensaje = null;

// Referencias al DOM (se asignan en init)
let formulario, vistaPrevia, listaProductos, mensaje;
let inputTitulo, selectCategoria, inputDescripcion, inputPrecio, inputStock, inputImagen, inputEditId;
let tituloFormulario, subtituloFormulario, btnGuardar, btnCancelar;

const formatearPrecio = (valor) =>
    new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 2 })
        .format(Number(valor) || 0);

function mostrarMensaje(texto, tipo = "ok") {
    if (!mensaje) return;
    const colores = { ok: "#155724", error: "#dc3545", aviso: "#856404" };
    mensaje.style.color = colores[tipo] || colores.ok;
    mensaje.textContent = texto;
    clearTimeout(timerMensaje);
    if (tipo !== "error") {
        timerMensaje = setTimeout(() => { mensaje.textContent = ""; }, 5000);
    }
}

/** Traduce errores HTTP del backend a mensajes claros para el administrador. */
function mensajeDeError(error) {
    switch (error?.status) {
        case 400: return `Datos inválidos: ${error.message}`;
        case 401: return "Tu sesión expiró. Inicia sesión de nuevo como administrador.";
        case 403: return "No tienes permisos de administrador para esta acción.";
        case 404: return "El producto ya no existe en el catálogo.";
        case 409: return "El producto ya fue retirado del catálogo.";
        default: return error?.message || "Ocurrió un error inesperado.";
    }
}

function manejarErrorSesion(error) {
    if (error?.status === 401 || error?.status === 403) {
        setTimeout(() => window.location.replace("login.html"), 1800);
    }
}

// ---------- Formulario: modos crear / editar ----------

function actualizarVistaPrevia() {
    const url = normalizarUrlImagen(inputImagen.value);
    vistaPrevia.src = url || PLACEHOLDER_IMAGE;
}

function asegurarOpcionCategoria(categoria) {
    const existe = Array.from(selectCategoria.options).some((o) => o.value === categoria);
    if (!existe && categoria) {
        selectCategoria.add(new Option(categoria, categoria));
    }
}

function salirModoEdicion() {
    editingProductId = null;
    inputEditId.value = "";
    formulario.reset();
    tituloFormulario.textContent = "Agregar nuevo producto";
    subtituloFormulario.textContent = "Completa la información e indica la URL o ruta de la imagen para agregar un producto al catálogo.";
    btnGuardar.textContent = "+ Agregar al catálogo";
    btnCancelar.hidden = true;
    inputStock.value = "0";
    vistaPrevia.src = PLACEHOLDER_IMAGE;
}

function entrarModoEdicion(producto) {
    editingProductId = producto.id;
    inputEditId.value = String(producto.id);

    inputTitulo.value = producto.title;
    asegurarOpcionCategoria(producto.category);
    selectCategoria.value = producto.category;
    inputDescripcion.value = producto.description;
    inputPrecio.value = producto.price;
    inputStock.value = producto.stock;
    inputImagen.value = producto.rawImage || "";
    actualizarVistaPrevia();

    tituloFormulario.textContent = "Editar producto";
    subtituloFormulario.textContent = `Modificando "${producto.title}". Guarda los cambios o cancela la edición.`;
    btnGuardar.textContent = "Guardar cambios";
    btnCancelar.hidden = false;

    mensaje.textContent = "";
    document.getElementById("agregar-producto")?.scrollIntoView({ behavior: "smooth", block: "start" });
    inputTitulo.focus({ preventScroll: true });
}

// ---------- Validación local ----------

function leerYValidarFormulario() {
    const titulo = inputTitulo.value.trim();
    const categoria = selectCategoria.value.trim();
    const descripcion = inputDescripcion.value.trim();
    const precio = Number(inputPrecio.value);
    const stockTexto = inputStock.value.trim();
    const stock = Number(stockTexto);
    const imagen = normalizarUrlImagen(inputImagen.value);

    if (!titulo || titulo.length > MAX_TITULO) {
        return { error: `El nombre es obligatorio y admite hasta ${MAX_TITULO} caracteres.` };
    }
    if (!categoria || categoria.length > MAX_CATEGORIA) {
        return { error: `La categoría es obligatoria y admite hasta ${MAX_CATEGORIA} caracteres.` };
    }
    if (!inputPrecio.value || !Number.isFinite(precio) || precio <= 0) {
        return { error: "El precio debe ser mayor que cero." };
    }
    if (Math.round(precio * 100) / 100 !== precio) {
        return { error: "El precio admite máximo 2 decimales." };
    }
    if (stockTexto === "" || !Number.isInteger(stock) || stock < 0) {
        return { error: "El stock debe ser un número entero igual o mayor a cero." };
    }
    if (imagen.length > MAX_IMAGEN) {
        return { error: `La URL de la imagen admite hasta ${MAX_IMAGEN} caracteres.` };
    }

    return { datos: { title: titulo, category: categoria, description: descripcion, price: precio, stock, image: imagen } };
}

// ---------- Envío (POST / PATCH) ----------

async function manejarEnvio(evento) {
    evento.preventDefault();

    const { error, datos } = leerYValidarFormulario();
    if (error) {
        mostrarMensaje(error, "error");
        return;
    }

    btnGuardar.disabled = true;
    try {
        if (editingProductId === null) {
            const creado = await createProduct(datos);
            salirModoEdicion();
            mostrarMensaje(`¡Producto "${creado.title}" agregado con éxito al catálogo!`, "ok");
        } else {
            const actualizado = await updateProduct(editingProductId, datos);
            salirModoEdicion();
            mostrarMensaje(`Producto "${actualizado.title}" actualizado correctamente.`, "ok");
        }
        await renderizarProductosAdmin();
    } catch (err) {
        console.error("[TMV Admin] Error al guardar producto:", err);
        mostrarMensaje(mensajeDeError(err), "error");
        manejarErrorSesion(err);
        // Si el producto ya no está activo, salimos de edición y refrescamos la lista
        if (editingProductId !== null && (err.status === 404 || err.status === 409)) {
            salirModoEdicion();
            await renderizarProductosAdmin();
        }
    } finally {
        btnGuardar.disabled = false;
    }
}

// ---------- Eliminar ----------

async function manejarEliminar(producto, boton) {
    const confirmado = window.confirm(
        `¿Deseas retirar "${producto.title}" del catálogo público?`
    );
    if (!confirmado) return;

    boton.disabled = true;

    try {
        await deleteProduct(producto.id);
        if (editingProductId === producto.id) salirModoEdicion();
        mostrarMensaje(`El producto "${producto.title}" fue retirado del catálogo.`, "aviso");
    } catch (err) {
        console.error("[TMV Admin] Error al eliminar producto:", err);
        mostrarMensaje(mensajeDeError(err), "error");
        manejarErrorSesion(err);
    } finally {
        await renderizarProductosAdmin().finally(() => { boton.disabled = false; });
    }
}

// ---------- Render ----------

function crearTarjeta(producto) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "product-card producto-catalogo";
    tarjeta.dataset.productId = String(producto.id);

    const marcoImagen = document.createElement("div");
    marcoImagen.className = "product-img-wrapper";

    const imagen = document.createElement("img");
    imagen.className = "product-card-img";
    imagen.src = producto.image;
    imagen.alt = producto.title;
    imagen.loading = "lazy";
    imagen.onerror = function () {
        this.onerror = null;
        this.src = PLACEHOLDER_IMAGE;
    };
    marcoImagen.appendChild(imagen);

    const categoriaTag = document.createElement("span");
    categoriaTag.className = "producto-categoria-tag";
    categoriaTag.textContent = producto.category;

    const titulo = document.createElement("h3");
    titulo.className = "product-card-title";
    titulo.textContent = producto.title;

    const descripcion = document.createElement("p");
    descripcion.className = "product-card-desc";
    descripcion.textContent = producto.description;

    const precio = document.createElement("p");
    precio.className = "product-card-price";
    precio.textContent = formatearPrecio(producto.price);

    const stock = document.createElement("p");
    stock.className = "stock-producto";
    stock.textContent = producto.stock === 0 ? "Sin stock" : `Stock disponible: ${producto.stock}`;

    const datosProducto = document.createElement("div");
    datosProducto.className = "datos-producto";
    datosProducto.append(categoriaTag, stock);

    const btnModificar = document.createElement("button");
    btnModificar.type = "button";
    btnModificar.className = "btn-tmv-outline";
    btnModificar.textContent = "Modificar";
    btnModificar.addEventListener("click", () => entrarModoEdicion(producto));

    const btnEliminar = document.createElement("button");
    btnEliminar.type = "button";
    btnEliminar.className = "btn-tmv-quiet btn-eliminar-producto";
    btnEliminar.setAttribute("aria-label", `Retirar ${producto.title} del catálogo`);
    btnEliminar.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
        <span>Retirar</span>
    `;
    btnEliminar.addEventListener("click", () => manejarEliminar(producto, btnEliminar));

    const acciones = document.createElement("div");
    acciones.className = "product-card-actions acciones-producto";
    acciones.append(btnModificar, btnEliminar);

    tarjeta.append(marcoImagen, titulo, descripcion, precio, datosProducto, acciones);
    return tarjeta;
}

/**
 * Consulta los productos activos en el backend y los pinta en el panel.
 */
export async function renderizarProductosAdmin() {
    if (!listaProductos) return;

    try {
        const { products } = await fetchProducts({ size: 100 });
        // Conserva la imagen tal como está en BD (sin el placeholder por defecto) para editarla
        productosCache = products.map((p) => ({ ...p, rawImage: p.image.endsWith("perfil-tmv.jpg") ? "" : p.image }));
    } catch (err) {
        console.error("[TMV Admin] No se pudo cargar el catálogo:", err);
        listaProductos.innerHTML = `
            <div class="admin-empty-state">
                <p><strong>No se pudo cargar el catálogo.</strong></p>
                <small>${err.message}</small>
            </div>`;
        return;
    }

    listaProductos.innerHTML = "";

    if (productosCache.length === 0) {
        listaProductos.innerHTML = `
            <div class="admin-empty-state">
                <p><strong>No hay productos activos en el catálogo.</strong></p>
                <small>Agrega uno desde el formulario superior y aparecerá aquí y en la tienda pública (productos.html).</small>
            </div>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    productosCache.forEach((p) => fragment.appendChild(crearTarjeta(p)));
    listaProductos.appendChild(fragment);
}

// ---------- Inicialización ----------

async function init() {
    // Guard de seguridad: antes de enlazar eventos o mostrar contenido
    if (!(await requerirAdmin())) return;
    document.body.style.visibility = "visible";

    formulario = document.getElementById("formAgregarProducto");
    vistaPrevia = document.getElementById("vistaPrevia");
    listaProductos = document.getElementById("listaProductos");
    mensaje = document.getElementById("mensajeProducto");
    inputTitulo = document.getElementById("tituloProducto");
    selectCategoria = document.getElementById("categoriaProducto");
    inputDescripcion = document.getElementById("descripcionProducto");
    inputPrecio = document.getElementById("precioProducto");
    inputStock = document.getElementById("stockProducto");
    inputImagen = document.getElementById("imagenUrlProducto");
    inputEditId = document.getElementById("editProductId");
    tituloFormulario = document.getElementById("tituloFormulario");
    subtituloFormulario = document.getElementById("subtituloFormulario");
    btnGuardar = document.getElementById("btnGuardarProducto");
    btnCancelar = document.getElementById("btnCancelarEdicion");

    if (!formulario) return;

    inputImagen.addEventListener("input", actualizarVistaPrevia);
    vistaPrevia.addEventListener("error", () => {
        if (vistaPrevia.src !== PLACEHOLDER_IMAGE) vistaPrevia.src = PLACEHOLDER_IMAGE;
    });
    formulario.addEventListener("submit", manejarEnvio);
    btnCancelar.addEventListener("click", () => {
        salirModoEdicion();
        mostrarMensaje("Edición cancelada.", "aviso");
    });

    renderizarProductosAdmin();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
