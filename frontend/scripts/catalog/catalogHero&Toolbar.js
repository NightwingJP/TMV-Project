// ==========================================================================
// TMV - Barra de Búsqueda y Ordenamiento del Catálogo (catalogHero&Toolbar.js)
// ==========================================================================

const toolbarState = {
    searchTerm: "",
    sortOption: "default"
};

export function initToolbar() {
    const searchInput = document.getElementById("search-input");
    const sortSelect = document.getElementById("sort-select");

    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            toolbarState.searchTerm = e.target.value.trim().toLowerCase();
            emitToolbarFilters();
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener("change", (e) => {
            toolbarState.sortOption = e.target.value;
            emitToolbarFilters();
        });
    }

    document.getElementById("clear-filters")?.addEventListener("click", () => {
        toolbarState.searchTerm = "";
        toolbarState.sortOption = "default";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "default";
        emitToolbarFilters();
    });
}

function emitToolbarFilters() {
    document.dispatchEvent(new CustomEvent("catalog:filters-changed", {
        bubbles: true,
        detail: {
            searchTerm: toolbarState.searchTerm,
            sortOption: toolbarState.sortOption
        }
    }));
}
