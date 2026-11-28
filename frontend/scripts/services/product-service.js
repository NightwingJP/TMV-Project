// ==========================================================================
// TMV - Servicio de Productos (product-service.js)
// ==========================================================================

import { apiFetch } from "./api.js";

const DEFAULT_PRODUCT_IMAGE = "../assets/images/products/perfil-tmv.jpg";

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
        image: dto.imagenProducto || DEFAULT_PRODUCT_IMAGE,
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
        imagenProducto: product.image || "",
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
