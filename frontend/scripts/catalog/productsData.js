// ==========================================================================
// TMV - Caché en Memoria y Utilidades del Catálogo (productsData.js)
// ==========================================================================

let cachedProducts = [];

/**
 * Actualiza la caché en memoria con los productos cargados desde el backend.
 * @param {Array} products
 */
export function setProductsCache(products) {
    cachedProducts = Array.isArray(products) ? [...products] : [];
}

/**
 * Devuelve una copia de los productos cargados actualmente desde el backend.
 * @returns {Array}
 */
export function getProducts() {
    return [...cachedProducts];
}

// Compatibilidad temporal mientras homePageAdmin.js migra en Fase 4
export function getCustomProducts() {
    return [];
}

export function saveProduct() {
    return null;
}

export function deleteProduct() {
    return false;
}

/**
 * Formatea un valor numérico a moneda colombiana (COP).
 * @param {number} price
 * @returns {string} Formato tipo "$ 32.500"
 */
export function formatPrice(price) {
    if (typeof price !== "number" || isNaN(price)) {
        return "$ 0";
    }
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    }).format(price);
}
