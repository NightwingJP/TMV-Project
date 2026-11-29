import { obtenerToken, obtenerPerfil } from "../auth/sessionStorage.js";
import { requerirSesion } from "../auth/authGuard.js";
import { fetchProducts } from "../services/product-service.js";
import { formatPrice } from "../catalog/productsData.js";
import { createCartItem } from "../components/cartItem.js";

// Prefijo en localStorage donde se guarda el carrito aislado por usuario.
// Estructura de cada item: { id, title, description, price, image, category, quantity }
export const CART_STORAGE_KEY = "tmvCarrito";
const REDIRECT_STORAGE_KEY = "tmvRedirectAfterLogin";

export function getCartStorageKey() {
    const token = obtenerToken();
    const perfil = obtenerPerfil();
    if (!token || !perfil?.id) return null;
    return `${CART_STORAGE_KEY}_${perfil.id}`;
}

// Obtiene los productos actuales del carrito del usuario autenticado
export function getCart() {
    const key = getCartStorageKey();
    if (!key) return [];
    try {
        const stored = localStorage.getItem(key);
        if (!stored) return [];
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.warn("Error al leer el carrito:", error);
        return [];
    }
}

// Guarda el carrito del usuario en localStorage y avisa a los demás componentes
export function saveCart(cartItems) {
    const key = getCartStorageKey();
    if (!key) return;
    try {
        localStorage.setItem(key, JSON.stringify(cartItems));
        notifyCartUpdated();
    } catch (error) {
        console.error("No se pudo guardar el carrito:", error);
    }
}

// Agrega un producto al carrito o incrementa su cantidad (+1) si ya existe
export function addToCart(product) {
    if (!getCartStorageKey()) return [];
    if (!product || product.id === undefined || product.id === null) return getCart();

    const cart = getCart();
    const productIdStr = String(product.id);
    const existingIndex = cart.findIndex((item) => String(item.id) === productIdStr);

    if (existingIndex !== -1) {
        cart[existingIndex].quantity = (Number(cart[existingIndex].quantity) || 1) + 1;
    } else {
        cart.push({
            id: product.id,
            title: product.title || "Producto TMV",
            description: product.description || "",
            price: Number(product.price) || 0,
            image: product.image || "https://placehold.co/300x240?text=TMV",
            category: product.category || "General",
            quantity: 1
        });
    }

    saveCart(cart);
    return cart;
}

// Devuelve cuántas unidades de un producto específico hay en el carrito
export function getProductQuantity(productId) {
    const cart = getCart();
    const found = cart.find((item) => String(item.id) === String(productId));
    return found ? Number(found.quantity) || 0 : 0;
}

// Suma el total de unidades en el carrito para el contador del navbar
export function getTotalCartCount() {
    const cart = getCart();
    return cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
}

// Emite el evento 'cart:updated' para actualizar el navbar y las tarjetas
export function notifyCartUpdated() {
    const cart = getCart();
    const totalCount = getTotalCartCount();
    const event = new CustomEvent("cart:updated", {
        bubbles: true,
        detail: {
            cart,
            totalCount
        }
    });
    document.dispatchEvent(event);
    window.dispatchEvent(event);
}

if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
        const key = getCartStorageKey();
        if (key && event.key === key) {
            notifyCartUpdated();
        }
    });
}

async function syncCartWithDatabase() {
    const cart = getCart();
    if (cart.length === 0) return;

    try {
        const { products } = await fetchProducts({ size: 100 });
        const activeById = new Map(products.map((p) => [String(p.id), p]));

        let changed = false;
        const synced = [];

        for (const item of cart) {
            const active = activeById.get(String(item.id));
            if (!active || active.stock <= 0) {
                changed = true;
                continue;
            }
            const clampedQty = Math.min(Number(item.quantity) || 1, active.stock);
            if (clampedQty !== item.quantity || active.price !== item.price || active.title !== item.title) {
                changed = true;
            }
            synced.push({
                ...item,
                title: active.title,
                description: active.description,
                price: active.price,
                image: active.image,
                category: active.category,
                quantity: clampedQty
            });
        }

        if (changed) {
            saveCart(synced);
        }
    } catch (error) {
        console.warn("[TMV Cart] No se pudo sincronizar el carrito con el catálogo:", error);
    }
}

async function initCartPage() {
    const cartProducts = document.getElementById("cart-items-container");
    const cartItemsCount = document.getElementById("summary-count");
    const cartSubtotal = document.getElementById("summary-subtotal");
    const cartTotal = document.getElementById("summary-total");
    const checkoutButton = document.getElementById("summary-checkout-btn") || document.getElementById("checkout-button");

    if (!cartProducts) return;

    try {
        sessionStorage.setItem(REDIRECT_STORAGE_KEY, window.location.href);
    } catch {
        // Ignorar si sessionStorage no está disponible
    }

    const sesionValida = await requerirSesion({
        destinoLogin: "login.html",
        destinoSinPermiso: "productos.html"
    });
    if (!sesionValida) return;

    try {
        sessionStorage.removeItem(REDIRECT_STORAGE_KEY);
    } catch {
        // Ignorar si sessionStorage no está disponible
    }

    await syncCartWithDatabase();

    function renderCart() {
        const cart = getCart();

        cartProducts.innerHTML = "";

        let totalPrice = 0;

        if (cart.length === 0) {
            cartProducts.innerHTML = `
                <p class="cart-empty">
                    Tu carrito está vacío.
                </p>
            `;
            if (checkoutButton) checkoutButton.disabled = true;
        } else {
            if (checkoutButton) checkoutButton.disabled = false;
        }

        const fragment = document.createDocumentFragment();

        cart.forEach((product) => {
            const quantity = Number(product.quantity) || 1;
            const price = Number(product.price) || 0;
            const subtotal = price * quantity;

            totalPrice += subtotal;

            const itemElement = createCartItem(product, {
                onQuantityChange: (productId, newQuantity) => {
                    changeQuantity(productId, newQuantity);
                },
                onRemove: (productId) => {
                    const updatedCart = getCart().filter(
                        (item) => String(item.id) !== String(productId)
                    );
                    saveCart(updatedCart);
                    renderCart();
                }
            });

            fragment.appendChild(itemElement);
        });

        cartProducts.appendChild(fragment);

        if (cartItemsCount) {
            cartItemsCount.textContent = `${cart.length} ${cart.length === 1 ? "artículo" : "artículos"}`;
        }
        if (cartSubtotal) {
            cartSubtotal.textContent = formatPrice(totalPrice);
        }
        if (cartTotal) {
            cartTotal.textContent = formatPrice(totalPrice);
        }
    }

    function changeQuantity(productId, newQuantity) {
        const cart = getCart();
        const product = cart.find((item) => String(item.id) === String(productId));

        if (product) {
            product.quantity = newQuantity;
            saveCart(cart);
            renderCart();
        }
    }

    renderCart();
    document.addEventListener("cart:updated", renderCart);

    if (checkoutButton) {
        checkoutButton.addEventListener("click", () => {
            const cart = getCart();

            if (cart.length === 0) {
                alert("Tu carrito está vacío.");
                return;
            }

            alert("Próximamente: confirmación de pedido y pago.");
        });
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCartPage);
} else {
    initCartPage();
}
