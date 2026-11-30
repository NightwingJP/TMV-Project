// ==========================================================================
// TMV - Servicio de Productos (product-service.js)
// ==========================================================================

import { apiFetch } from "./api.js";

const DEFAULT_PRODUCT_IMAGE = "../assets/images/products/perfil-tmv.jpg";

/**
 * Convierte enlaces de visor de Google Drive a URL directa de imagen.
 * @param {string} url
 * @returns {string}
 */
export function normalizarUrlImagen(url) {
    const limpia = typeof url === "string" ? url.trim() : "";
    if (!limpia) return "";

    const matchFile = limpia.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (matchFile) {
        return `https://lh3.googleusercontent.com/d/${matchFile[1]}`;
    }

    const matchOpen = limpia.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*[?&]id=([a-zA-Z0-9_-]+)/);
    if (matchOpen) {
        return `https://lh3.googleusercontent.com/d/${matchOpen[1]}`;
    }

    return limpia;
}

/**
 * Convierte un ProductoDTO del backend al formato esperado por el catálogo del frontend.
 * @param {object} dto
 * @returns {object}
 */
export function mapDtoToProduct(dto) {
    return {
        id: dto.id,
        title: dto.nombreProducto || "Producto sin nombre",
        price: Number(dto.precio) || 0,
        description: dto.descripcion || "Sin descripción disponible.",
        image: normalizarUrlImagen(dto.imagenProducto) || DEFAULT_PRODUCT_IMAGE,
        category: dto.categoria || "General",
        stock: Number(dto.stock ?? 0),
        fechaIngreso: dto.fechaIngreso || null
    };
}

/**
 * Convierte un objeto de producto del frontend al formato ProductoDTO del backend.
 * @param {object} product
 * @returns {object}
 */
export function mapProductToDto(product) {
    return {
        nombreProducto: product.title,
        precio: Number(product.price),
        descripcion: product.description || "",
        imagenProducto: normalizarUrlImagen(product.image),
        categoria: product.category,
        stock: product.stock !== undefined && product.stock !== null ? Number(product.stock) : 0
    };
}

/**
 * Obtiene productos activos paginados desde el backend.
 * @param {{ page?: number, size?: number, sort?: string }} [params]
 * @returns {Promise<{ products: Array, totalPages: number, totalElements: number, number: number }>}
 */
export async function fetchProducts({ page = 0, size = 100, sort = "id,asc" } = {}) {
    const query = new URLSearchParams({
        page: String(page),
        size: String(size),
        sort
    });

    const data = await apiFetch(`/api/productos?${query.toString()}`, { skipAuth: true });
    const content = Array.isArray(data?.content) ? data.content : [];

    return {
        products: content.map(mapDtoToProduct),
        totalPages: Number(data?.totalPages ?? 1),
        totalElements: Number(data?.totalElements ?? content.length),
        number: Number(data?.number ?? page)
    };
}

/**
 * Obtiene un producto activo por su ID.
 * @param {number|string} id
 * @returns {Promise<object>}
 */
export async function fetchProductById(id) {
    const dto = await apiFetch(`/api/productos/${encodeURIComponent(id)}`, { skipAuth: true });
    return mapDtoToProduct(dto);
}

/**
 * Obtiene productos activos filtrados por categoría.
 * @param {string} categoria
 * @param {{ page?: number, size?: number }} [params]
 * @returns {Promise<{ products: Array, totalPages: number, totalElements: number, number: number }>}
 */
export async function fetchProductsByCategory(categoria, { page = 0, size = 100 } = {}) {
    const query = new URLSearchParams({
        page: String(page),
        size: String(size)
    });

    const data = await apiFetch(
        `/api/productos/categoria/${encodeURIComponent(categoria)}?${query.toString()}`,
        { skipAuth: true }
    );
    const content = Array.isArray(data?.content) ? data.content : [];

    return {
        products: content.map(mapDtoToProduct),
        totalPages: Number(data?.totalPages ?? 1),
        totalElements: Number(data?.totalElements ?? content.length),
        number: Number(data?.number ?? page)
    };
}

/**
 * Crea un producto (POST /api/productos). Requiere JWT con rol ADMIN.
 * @param {object} product - Producto en formato frontend { title, price, description, image, category, stock }
 * @returns {Promise<object>}
 */
export async function createProduct(product) {
    const dto = await apiFetch("/api/productos", {
        method: "POST",
        body: JSON.stringify(mapProductToDto(product))
    });
    return mapDtoToProduct(dto);
}

/**
 * Actualiza parcialmente un producto (PATCH /api/productos/{id}). Requiere JWT con rol ADMIN.
 * Solo se envían los campos presentes en `changes` (formato frontend).
 * @param {number|string} id
 * @param {object} changes
 * @returns {Promise<object>}
 */
export async function updateProduct(id, changes) {
    const body = {};
    if (changes.title !== undefined) body.nombreProducto = changes.title;
    if (changes.price !== undefined) body.precio = Number(changes.price);
    if (changes.description !== undefined) body.descripcion = changes.description;
    if (changes.image !== undefined) body.imagenProducto = changes.image;
    if (changes.category !== undefined) body.categoria = changes.category;
    if (changes.stock !== undefined) body.stock = Number(changes.stock);

    const dto = await apiFetch(`/api/productos/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(body)
    });
    return mapDtoToProduct(dto);
}

/**
 * Retira un producto del catálogo (DELETE /api/productos/{id}). El backend marca fechaSalida.
 * @param {number|string} id
 * @returns {Promise<null>}
 */
export async function deleteProduct(id) {
    return apiFetch(`/api/productos/${encodeURIComponent(id)}`, { method: "DELETE" });
}
