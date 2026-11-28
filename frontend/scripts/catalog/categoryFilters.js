// ==========================================================================
// TMV - Filtros por Categoría del Catálogo (categoryFilters.js)
// ==========================================================================

const categoryState = {
    products: [],
    selectedCategory: "all"
};

function emitCategoryChange() {
    document.dispatchEvent(new CustomEvent("catalog:filters-changed", {
        bubbles: true,
        detail: { selectedCategory: categoryState.selectedCategory }
    }));
}

function renderCategoryOptions() {
    const container = document.getElementById("category-filters");
    if (!container) return;

    const categories = [...new Set(categoryState.products
        .map((product) => product.category?.trim())
        .filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

    const options = [
        { value: "all", label: "Todas las categorías" },
        ...categories.map((category) => ({ value: category, label: category }))
    ];

    const fragment = document.createDocumentFragment();

    options.forEach(({ value, label }) => {
        const option = document.createElement("label");
        option.className = "category-filter";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "catalog-category";
        radio.value = value;
        radio.checked = value === categoryState.selectedCategory;

        radio.addEventListener("change", () => {
            if (!radio.checked) return;
            categoryState.selectedCategory = value;
            emitCategoryChange();
        });

        const text = document.createElement("span");
        text.textContent = label;
        option.append(radio, text);
        fragment.appendChild(option);
    });

    container.replaceChildren(fragment);
}

function initCategoryFilters() {
    const container = document.getElementById("category-filters");
    if (!container) return;

    document.addEventListener("catalog:products-loaded", (event) => {
        const products = Array.isArray(event.detail?.products) ? event.detail.products : [];
        categoryState.products = products;

        if (categoryState.selectedCategory !== "all" &&
            !products.some((p) => p.category === categoryState.selectedCategory)) {
            categoryState.selectedCategory = "all";
        }

        renderCategoryOptions();
    });

    document.getElementById("clear-filters")?.addEventListener("click", () => {
        categoryState.selectedCategory = "all";
        renderCategoryOptions();
        emitCategoryChange();
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCategoryFilters, { once: true });
} else {
    initCategoryFilters();
}
