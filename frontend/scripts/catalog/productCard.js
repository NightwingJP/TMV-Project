import { formatPrice } from "./productsData.js";
import { addToCart, getProductQuantity } from "../pages/carrito.js";
import { obtenerToken } from "../auth/sessionStorage.js";

// Crea la tarjeta de producto para el catálogo o favoritos
export function createProductCard(product, options = {}) {
  const { isFavorite = false } = options;

  const article = document.createElement("article");
  article.className = "product-card card-tmv-soft";
  article.setAttribute("data-product-id", String(product.id));

  if (product.category) {
    article.setAttribute("data-category", product.category);
  }

  // Imagen del producto
  const imgWrapper = document.createElement("div");
  imgWrapper.className = "product-img-wrapper";

  const img = document.createElement("img");
  img.className = "product-card-img";
  img.src = product.image || "https://placehold.co/300x240?text=TMV";
  img.alt = product.title || "Producto TMV";
  img.loading = "lazy";

  img.onerror = function () {
    this.onerror = null;
    this.src = "https://placehold.co/300x240?text=TMV+Producto";
  };

  imgWrapper.appendChild(img);

  // Información del producto
  const title = document.createElement("h3");
  title.className = "product-card-title";
  title.textContent = product.title || "Producto sin nombre";

  const desc = document.createElement("p");
  desc.className = "product-card-desc";
  desc.textContent = product.description || "Sin descripción disponible.";

  const price = document.createElement("p");
  price.className = "product-card-price";

  const priceStrong = document.createElement("strong");
  priceStrong.textContent = formatPrice(product.price);

  price.appendChild(priceStrong);

  const sinStock = typeof product.stock === "number" && product.stock <= 0;
  let stockBadge = null;
  if (sinStock) {
    stockBadge = document.createElement("p");
    stockBadge.className = "product-card-stock";
    stockBadge.style.color = "#dc3545";
    stockBadge.style.fontWeight = "700";
    stockBadge.textContent = "Sin stock";
  }

  // Fila de botones
  const actionsRow = document.createElement("div");
  actionsRow.className = "product-card-actions";

  // Botón agregar al carrito
  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn-tmv btn-card-action btn-add-cart";
  addBtn.setAttribute("data-action", "add-to-cart");
  addBtn.setAttribute("data-id", String(product.id));

  // Sincronizar cantidad del carrito
  function syncCardCartState() {
    if (sinStock) {
      addBtn.disabled = true;
      addBtn.textContent = "Sin stock";
      addBtn.classList.remove("in-cart");
      return;
    }

    const currentQty = getProductQuantity(product.id);

    if (currentQty > 0) {
      addBtn.textContent = `Agregar al carrito (${currentQty})`;
      addBtn.classList.add("in-cart");
    } else {
      addBtn.textContent = "Agregar al carrito";
      addBtn.classList.remove("in-cart");
    }
  }

  addBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!obtenerToken()) {
      try {
        sessionStorage.setItem("tmvRedirectAfterLogin", window.location.href);
      } catch {
        // Ignorar si sessionStorage no está disponible
      }
      window.location.href = "login.html";
      return;
    }
    addToCart(product);
    syncCardCartState();
  });

  document.addEventListener("cart:updated", () => {
    if (article.isConnected) {
      syncCardCartState();
    }
  });

  syncCardCartState();

  // Botón de favoritos o eliminar favoritos
  if (isFavorite) {
    // Botón para eliminar de favoritos
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-remove-favorite";
    removeBtn.setAttribute("data-action", "remove-favorite");
    removeBtn.setAttribute("data-id", String(product.id));
    removeBtn.setAttribute("aria-label", "Quitar de favoritos");
    removeBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        <path d="M10 11v6m4-6v6"></path>
      </svg>
    `;

    removeBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      document.dispatchEvent(
        new CustomEvent("favorites:remove", {
          detail: { id: product.id },
        }),
      );
    });

    actionsRow.append(addBtn, removeBtn);
  } else {
    // Botón de corazón para agregar a favoritos
    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "btn-favorite-heart";
    favBtn.setAttribute("data-action", "favorite");
    favBtn.setAttribute("data-id", String(product.id));
    favBtn.setAttribute("aria-label", `Agregar ${product.title} a favoritos`);
    favBtn.setAttribute("aria-pressed", "false");

    favBtn.innerHTML = `
            <svg class="heart-icon" viewBox="0 0 24 24"
                width="20" height="20" fill="none"
                stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round"
                aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
        `;

    favBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      document.dispatchEvent(
        new CustomEvent("favorites:add", {
          detail: product,
        }),
      );
    });

    actionsRow.append(addBtn, favBtn);
  }

  // Texto Ver detalle
  const detailText = document.createElement("span");
  detailText.className = "product-card-detail-link";
  detailText.setAttribute("role", "button");
  detailText.setAttribute("tabindex", "0");
  detailText.textContent = "Ver detalle";

  if (stockBadge) {
    article.append(imgWrapper, title, desc, price, stockBadge, actionsRow, detailText);
  } else {
    article.append(imgWrapper, title, desc, price, actionsRow, detailText);
  }

  return article;
}
