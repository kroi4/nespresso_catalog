/**
 * Nespresso Catalog - Main JavaScript
 * Handles data loading, filtering, sorting, and product display
 */

// ==================== STATE MANAGEMENT ====================
const AppState = {
    allProducts: [],
    categories: [],
    filteredProducts: [],
    currentCategory: 'all',
    currentSort: 'default',
    searchQuery: '',
    stockFilter: 'all', // 'all', 'in-stock', 'out-of-stock'
    newProductsFilter: false, // Show only new products
    pointsMin: 0,
    pointsMax: Infinity,
    lastUpdateTime: null,
    myPoints: 0, // User's available points
    filterByAffordable: false, // Filter by affordable products
    autoRefreshInterval: null, // Auto refresh interval ID
    previousProductStates: {} // Track stock changes
};

// ==================== LOCAL STORAGE ====================
const STORAGE_KEYS = {
    FILTERS: 'nespresso_filters',
    PRODUCTS: 'nespresso_products',
    LAST_UPDATE: 'nespresso_last_update',
    NEW_PRODUCTS: 'nespresso_new_products',
    SETTINGS: 'nespresso_settings',
    MY_POINTS: 'nespresso_my_points',
    PRODUCT_STATES: 'nespresso_product_states'
};

const NEW_PRODUCT_DAYS = 14; // Products are marked as "new" for 14 days

// ==================== LOGGER ====================
const Logger = {
    info: (message, data = null) => {
        console.log(`[INFO] ${message}`, data || '');
    },
    error: (message, error = null) => {
        console.error(`[ERROR] ${message}`, error || '');
    },
    warn: (message, data = null) => {
        console.warn(`[WARN] ${message}`, data || '');
    }
};

// ==================== DATA LOADING ====================
/**
 * Loads catalog data from JSON file
 * @returns {Promise<boolean>} Success status
 */
async function loadCatalogData() {
    try {
        Logger.info('Loading catalog data...');
        
        const response = await fetch('catalog_data.json');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const catalogData = await response.json();
        Logger.info('Catalog data loaded successfully', { categories: catalogData.length });
        
        // Validate data structure
        if (!Array.isArray(catalogData)) {
            throw new Error('Invalid data format: expected array of categories');
        }
        
        // Process and flatten products from all categories
        processCatalogData(catalogData);
        
        return true;
        
    } catch (error) {
        Logger.error('Failed to load catalog data', error);
        showError();
        return false;
    }
}

/**
 * Processes catalog data and extracts products
 * @param {Array} catalogData - Array of categories with products
 */
function processCatalogData(catalogData) {
    Logger.info('Processing catalog data...');
    
    AppState.categories = catalogData.map(cat => ({
        id: cat.catId,
        name: cat.catName
    }));
    
    // Load previous products to detect new ones and stock changes
    const previousProducts = loadFromStorage(STORAGE_KEYS.PRODUCTS) || [];
    const previousSkus = new Set(previousProducts.map(p => p.sku));
    const previousStates = loadFromStorage(STORAGE_KEYS.PRODUCT_STATES) || {};
    
    // Load existing new products list
    const newProductsData = loadFromStorage(STORAGE_KEYS.NEW_PRODUCTS) || {};
    const now = Date.now();
    
    // Track stock changes
    const stockChanges = {
        newlyUnavailable: [],
        newlyAvailable: []
    };
    
    // Flatten all products from all categories
    AppState.allProducts = [];
    
    catalogData.forEach(category => {
        if (category.products && Array.isArray(category.products)) {
            category.products.forEach(product => {
                const sku = product.sku;
                const currentStock = product.points_product_status === true;
                
                // Check if product is new
                let isNew = false;
                
                if (newProductsData[sku]) {
                    // Check if still within NEW_PRODUCT_DAYS
                    const addedTime = newProductsData[sku];
                    const daysPassed = (now - addedTime) / (1000 * 60 * 60 * 24);
                    isNew = daysPassed <= NEW_PRODUCT_DAYS;
                } else if (!previousSkus.has(sku) && previousProducts.length > 0) {
                    // New product detected!
                    isNew = true;
                    newProductsData[sku] = now;
                }
                
                // Check for stock changes
                let recentlyUnavailable = false;
                if (previousStates[sku]) {
                    const wasInStock = previousStates[sku].inStock;
                    const changeTime = previousStates[sku].changeTime || 0;
                    const daysSinceChange = (now - changeTime) / (1000 * 60 * 60 * 24);
                    
                    if (wasInStock && !currentStock) {
                        // Product went out of stock
                        stockChanges.newlyUnavailable.push(product);
                        previousStates[sku] = { inStock: false, changeTime: now };
                        recentlyUnavailable = daysSinceChange <= NEW_PRODUCT_DAYS;
                    } else if (!wasInStock && currentStock) {
                        // Product back in stock
                        stockChanges.newlyAvailable.push(product);
                        previousStates[sku] = { inStock: true, changeTime: now };
                    } else if (!currentStock && daysSinceChange <= NEW_PRODUCT_DAYS) {
                        recentlyUnavailable = true;
                    }
                } else {
                    // First time seeing this product
                    previousStates[sku] = { inStock: currentStock, changeTime: now };
                }
                
                // Add category information to each product
                AppState.allProducts.push({
                    ...product,
                    categoryId: category.catId,
                    categoryName: category.catName,
                    isNew: isNew,
                    recentlyUnavailable: recentlyUnavailable
                });
            });
        }
    });
    
    // Save current products and new products data
    saveToStorage(STORAGE_KEYS.PRODUCTS, AppState.allProducts);
    saveToStorage(STORAGE_KEYS.NEW_PRODUCTS, newProductsData);
    saveToStorage(STORAGE_KEYS.PRODUCT_STATES, previousStates);
    AppState.previousProductStates = previousStates;
    
    // Save last update time
    AppState.lastUpdateTime = now;
    saveToStorage(STORAGE_KEYS.LAST_UPDATE, now);
    
    Logger.info(`Processed ${AppState.allProducts.length} products from ${AppState.categories.length} categories`);
    Logger.info(`Stock changes: ${stockChanges.newlyUnavailable.length} newly unavailable, ${stockChanges.newlyAvailable.length} newly available`);
    
    // Initialize filtered products
    AppState.filteredProducts = [...AppState.allProducts];
    
    return stockChanges;
}

// ==================== UI RENDERING ====================
/**
 * Renders the products grid
 */
function renderProducts() {
    Logger.info('Rendering products...', { count: AppState.filteredProducts.length });
    
    const gridContainer = document.getElementById('products-grid');
    const noResultsElement = document.getElementById('no-results');
    const counterElement = document.getElementById('products-counter');
    const counterText = document.getElementById('counter-text');
    
    // Clear existing content
    gridContainer.innerHTML = '';
    
    // Update counter
    updateProductsCounter();
    
    // Show/hide no results message
    if (AppState.filteredProducts.length === 0) {
        noResultsElement.style.display = 'block';
        if (counterElement) counterElement.style.display = 'none';
        return;
    } else {
        noResultsElement.style.display = 'none';
        if (counterElement) counterElement.style.display = 'flex';
    }
    
    // Render each product
    AppState.filteredProducts.forEach(product => {
        const productCard = createProductCard(product);
        gridContainer.appendChild(productCard);
    });
    
    Logger.info('Products rendered successfully');
}

/**
 * Update products counter display
 */
function updateProductsCounter() {
    const counterText = document.getElementById('counter-text');
    if (!counterText) return;
    
    const displayedCount = AppState.filteredProducts.length;
    const totalCount = AppState.allProducts.length;
    
    if (displayedCount === totalCount) {
        counterText.textContent = `מציג ${totalCount.toLocaleString('he-IL')} מוצרים`;
    } else {
        counterText.textContent = `מציג ${displayedCount.toLocaleString('he-IL')} מתוך ${totalCount.toLocaleString('he-IL')} מוצרים`;
    }
}

/**
 * Creates a product card element
 * @param {Object} product - Product data
 * @returns {HTMLElement} Product card element
 */
function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card fade-in';
    card.setAttribute('data-product-id', product.sku);
    
    // Prepare image URL (handle relative paths)
    const imageUrl = product.image.startsWith('http') 
        ? product.image 
        : `https://www.nespresso.com/il/he/media/catalog/product${product.image}`;
    
    // FIXED: Check stock status using points_product_status field
    const inStock = product.points_product_status === true;
    const stockLabel = inStock ? 'במלאי' : 'אזל מהמלאי';
    const stockClass = inStock ? 'in-stock' : 'out-of-stock';
    
    // Get quantity information
    const maxOrderQty = product.points_max_order_qty;
    const quantityText = maxOrderQty && maxOrderQty !== "0" && maxOrderQty !== null 
        ? `${maxOrderQty} יחידות זמינות` 
        : '';
    
    // Get points value (handle both string and number)
    const points = product.points_value ? parseInt(product.points_value) : 0;
    
    // Check if product is new
    const isNew = product.isNew === true;
    const recentlyUnavailable = product.recentlyUnavailable === true;
    
    // Check if affordable with user's points
    const isAffordable = AppState.myPoints > 0 && points > 0 && points <= AppState.myPoints;
    
    // Add affordable class to card
    if (isAffordable) {
        card.classList.add('affordable');
    }
    
    // Sanitize content for security
    const displayName = escapeHtml(product.display_name || 'מוצר ללא שם');
    const categoryName = escapeHtml(product.categoryName || '');
    // Use sanitizeHtml for descriptions to allow HTML formatting while removing dangerous content
    const description = sanitizeHtml(product.short_description || product.description || '');
    
    card.innerHTML = `
        <div class="product-image-container">
            <img 
                src="${imageUrl}" 
                alt="${displayName}" 
                class="product-image"
                loading="lazy"
                onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect width=%22200%22 height=%22200%22 fill=%22%23f0f0f0%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22 font-size=%2214%22 fill=%22%23999%22%3Eאין תמונה%3C/text%3E%3C/svg%3E'"
            >
            <div class="product-labels">
                ${isNew ? '<span class="product-label new-label">חדש</span>' : ''}
                ${recentlyUnavailable ? '<span class="product-label recently-unavailable">ירד מהמלאי</span>' : ''}
                ${isAffordable ? '<span class="product-label affordable-label">ניתן לבחור</span>' : ''}
                <span class="product-label ${stockClass}">${stockLabel}</span>
                ${quantityText ? `<span class="product-label quantity-label">${quantityText}</span>` : ''}
            </div>
        </div>
        
        <div class="product-content">
            <div class="product-category">${categoryName}</div>
            <h3 class="product-name">${displayName}</h3>
            
            <div class="product-footer">
                <div class="product-points">
                    ${points > 0 ? points.toLocaleString('he-IL') : 'N/A'}
                    <span class="product-points-label">נקודות</span>
                </div>
                <button class="product-cta" ${!inStock ? 'disabled' : ''}>
                    ${inStock ? 'צפה במוצר' : 'אזל'}
                </button>
            </div>
        </div>
    `;
    
    // Add click event to open product modal
    card.addEventListener('click', () => {
        openProductModal(product);
    });
    
    return card;
}

/**
 * Renders category filters
 */
function renderCategoryFilters() {
    const categorySelect = document.getElementById('category-select');
    
    // Clear existing options (keep "all" option)
    categorySelect.innerHTML = '<option value="all">כל הקטגוריות</option>';
    
    // Add category options
    AppState.categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        categorySelect.appendChild(option);
    });
    
    Logger.info('Category filters rendered');
}

// ==================== FILTERING & SORTING ====================
/**
 * Filters products based on current state
 */
function filterProducts() {
    Logger.info('Filtering products...', {
        category: AppState.currentCategory,
        search: AppState.searchQuery,
        stock: AppState.stockFilter,
        newProducts: AppState.newProductsFilter,
        points: `${AppState.pointsMin}-${AppState.pointsMax}`
    });
    
    let filtered = [...AppState.allProducts];
    
    // Filter by category
    if (AppState.currentCategory !== 'all') {
        filtered = filtered.filter(p => p.categoryId === AppState.currentCategory);
    }
    
    // Filter by stock status
    if (AppState.stockFilter === 'in-stock') {
        filtered = filtered.filter(p => p.points_product_status === true);
    } else if (AppState.stockFilter === 'out-of-stock') {
        filtered = filtered.filter(p => p.points_product_status !== true);
    }
    
    // Filter by new products
    if (AppState.newProductsFilter) {
        filtered = filtered.filter(p => p.isNew === true);
    }
    
    // Filter by points range
    if (AppState.pointsMin > 0 || AppState.pointsMax < Infinity) {
        filtered = filtered.filter(product => {
            const points = parseInt(product.points_value) || 0;
            return points >= AppState.pointsMin && points <= AppState.pointsMax;
        });
    }
    
    // Filter by search query
    if (AppState.searchQuery.trim() !== '') {
        const query = AppState.searchQuery.toLowerCase().trim();
        filtered = filtered.filter(product => {
            const name = (product.display_name || '').toLowerCase();
            const description = (product.description || '').toLowerCase();
            const shortDesc = (product.short_description || '').toLowerCase();
            
            return name.includes(query) || 
                   description.includes(query) || 
                   shortDesc.includes(query);
        });
    }
    
    AppState.filteredProducts = filtered;
    
    // Save current filters
    saveFilters();
    
    // Apply sorting
    sortProducts();
    
    // Update redemption recommendations if points are set
    if (AppState.myPoints > 0) {
        updateRedemptionRecommendations();
    }
}

/**
 * Sorts products based on current sort option
 */
function sortProducts() {
    Logger.info('Sorting products...', { sortBy: AppState.currentSort });
    
    switch (AppState.currentSort) {
        case 'points-asc':
            AppState.filteredProducts.sort((a, b) => {
                const pointsA = parseInt(a.points_value) || 0;
                const pointsB = parseInt(b.points_value) || 0;
                return pointsA - pointsB;
            });
            break;
            
        case 'points-desc':
            AppState.filteredProducts.sort((a, b) => {
                const pointsA = parseInt(a.points_value) || 0;
                const pointsB = parseInt(b.points_value) || 0;
                return pointsB - pointsA;
            });
            break;
            
        case 'name-asc':
            AppState.filteredProducts.sort((a, b) => {
                const nameA = (a.display_name || '').toLowerCase();
                const nameB = (b.display_name || '').toLowerCase();
                return nameA.localeCompare(nameB, 'he');
            });
            break;
            
        case 'name-desc':
            AppState.filteredProducts.sort((a, b) => {
                const nameA = (a.display_name || '').toLowerCase();
                const nameB = (b.display_name || '').toLowerCase();
                return nameB.localeCompare(nameA, 'he');
            });
            break;
            
        default:
            // Default order (as received from API)
            break;
    }
    
    // Save filters after sorting
    saveFilters();
    
    renderProducts();
}

// ==================== PRODUCT MODAL ====================
/**
 * Opens product detail modal
 * @param {Object} product - Product data
 */
function openProductModal(product) {
    Logger.info('Opening product modal', { sku: product.sku, name: product.display_name });
    
    const modal = document.getElementById('product-modal');
    const modalContent = document.getElementById('modal-product-content');
    
    // Build modal content
    const imageUrl = product.image.startsWith('http') 
        ? product.image 
        : `https://www.nespresso.com/il/he/media/catalog/product${product.image}`;
    
    const inStock = product.points_product_status === true;
    const stockLabel = inStock ? 'במלאי' : 'אזל מהמלאי';
    const stockClass = inStock ? 'in-stock' : 'out-of-stock';
    
    const maxOrderQty = product.points_max_order_qty;
    const quantityText = maxOrderQty && maxOrderQty !== "0" && maxOrderQty !== null 
        ? `${maxOrderQty} יחידות זמינות` 
        : 'כמות לא מוגבלת';
    
    const points = product.points_value ? parseInt(product.points_value) : 0;
    const displayName = escapeHtml(product.display_name || 'מוצר ללא שם');
    const categoryName = escapeHtml(product.categoryName || '');
    const description = sanitizeHtml(product.description || product.short_description || 'אין תיאור זמין');
    
    modalContent.innerHTML = `
        <div class="modal-product-grid">
            <div class="modal-product-image">
                <img 
                    src="${imageUrl}" 
                    alt="${displayName}"
                    onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22600%22%3E%3Crect width=%22600%22 height=%22600%22 fill=%22%23f0f0f0%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22 font-size=%2224%22 fill=%22%23999%22%3Eאין תמונה זמינה%3C/text%3E%3C/svg%3E'"
                >
                <span class="modal-label ${stockClass}">${stockLabel}</span>
            </div>
            
            <div class="modal-product-info">
                <div class="modal-category">${categoryName}</div>
                <h2 class="modal-product-title">${displayName}</h2>
                
                <div class="modal-product-description">
                    ${description}
                </div>
                
                <div class="modal-product-details">
                    <div class="modal-detail-item">
                        <span class="modal-detail-label">נקודות:</span>
                        <span class="modal-detail-value">${points > 0 ? points.toLocaleString('he-IL') : 'לא זמין'}</span>
                    </div>
                    <div class="modal-detail-item">
                        <span class="modal-detail-label">כמות זמינה:</span>
                        <span class="modal-detail-value">${quantityText}</span>
                    </div>
                    <div class="modal-detail-item">
                        <span class="modal-detail-label">סטטוס:</span>
                        <span class="modal-detail-value ${stockClass}">${stockLabel}</span>
                    </div>
                    ${product.sku ? `
                    <div class="modal-detail-item">
                        <span class="modal-detail-label">קוד מוצר:</span>
                        <span class="modal-detail-value">${escapeHtml(product.sku)}</span>
                    </div>
                    ` : ''}
                </div>
                
                <div class="modal-product-actions">
                    ${product.url ? `
                    <a href="${escapeHtml(product.url)}" target="_blank" rel="noopener noreferrer" class="modal-btn modal-btn-primary">
                        צפה באתר נספרסו
                    </a>
                    ` : ''}
                    <button class="modal-btn modal-btn-secondary" onclick="closeProductModal()">
                        סגור
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Show modal with fade-in effect
    modal.style.display = 'flex';
    setTimeout(() => {
        modal.classList.add('active');
    }, 10);
    
    // Prevent body scroll when modal is open
    document.body.style.overflow = 'hidden';
}

/**
 * Closes product detail modal
 */
function closeProductModal() {
    Logger.info('Closing product modal');
    
    const modal = document.getElementById('product-modal');
    
    // Fade out
    modal.classList.remove('active');
    
    // Remove modal after transition
    setTimeout(() => {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }, 300);
}

// ==================== EVENT HANDLERS ====================
/**
 * Sets up event listeners
 */
function setupEventListeners() {
    Logger.info('Setting up event listeners...');
    
    // Category filter
    const categorySelect = document.getElementById('category-select');
    categorySelect.addEventListener('change', (e) => {
        AppState.currentCategory = e.target.value;
        filterProducts();
        Logger.info('Category filter changed', { category: AppState.currentCategory });
    });
    
    // Stock filter
    const stockSelect = document.getElementById('stock-select');
    if (stockSelect) {
        stockSelect.addEventListener('change', (e) => {
            AppState.stockFilter = e.target.value;
            filterProducts();
            Logger.info('Stock filter changed', { stock: AppState.stockFilter });
        });
    }
    
    // New products filter
    const newProductsCheckbox = document.getElementById('new-products-checkbox');
    if (newProductsCheckbox) {
        newProductsCheckbox.addEventListener('change', (e) => {
            AppState.newProductsFilter = e.target.checked;
            filterProducts();
            Logger.info('New products filter changed', { newProducts: AppState.newProductsFilter });
        });
    }
    
    // Sort filter
    const sortSelect = document.getElementById('sort-select');
    sortSelect.addEventListener('change', (e) => {
        AppState.currentSort = e.target.value;
        sortProducts();
        Logger.info('Sort option changed', { sort: AppState.currentSort });
    });
    
    // Search input with debouncing
    const searchInput = document.getElementById('search-input');
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            AppState.searchQuery = e.target.value;
            filterProducts();
            Logger.info('Search query changed', { query: AppState.searchQuery });
        }, 300); // 300ms debounce
    });
    
    // Points range filter
    const pointsMinInput = document.getElementById('points-min');
    const pointsMaxInput = document.getElementById('points-max');
    let pointsTimeout;
    
    const handlePointsFilter = () => {
        clearTimeout(pointsTimeout);
        pointsTimeout = setTimeout(() => {
            const min = parseInt(pointsMinInput.value) || 0;
            const max = parseInt(pointsMaxInput.value) || Infinity;
            
            AppState.pointsMin = min;
            AppState.pointsMax = max;
            
            filterProducts();
            Logger.info('Points range changed', { min, max });
        }, 300);
    };
    
    if (pointsMinInput) {
        pointsMinInput.addEventListener('input', handlePointsFilter);
    }
    
    if (pointsMaxInput) {
        pointsMaxInput.addEventListener('input', handlePointsFilter);
    }
    
    // Modal close handlers
    const modal = document.getElementById('product-modal');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalClose = document.getElementById('modal-close');
    
    if (modalOverlay) {
        modalOverlay.addEventListener('click', closeProductModal);
    }
    
    if (modalClose) {
        modalClose.addEventListener('click', closeProductModal);
    }
    
    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.style.display === 'flex') {
            closeProductModal();
        }
    });
    
    // Reset filters button
    const resetBtn = document.getElementById('reset-filters-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetFilters);
    }
    
    // Refresh catalog button
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', refreshCatalog);
    }
    
    // Notifications button
    const notificationsBtn = document.getElementById('notifications-btn');
    if (notificationsBtn) {
        notificationsBtn.addEventListener('click', openNotificationsModal);
    }
    
    // Settings button
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', openSettingsModal);
    }
    
    // Settings form handlers
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
        themeSelect.addEventListener('change', (e) => {
            const settings = loadSettings();
            settings.theme = e.target.value;
            saveSettings(settings);
            applyTheme(settings.theme);
        });
    }
    
    const fontSizeSelect = document.getElementById('font-size-select');
    if (fontSizeSelect) {
        fontSizeSelect.addEventListener('change', (e) => {
            const settings = loadSettings();
            settings.fontSize = e.target.value;
            saveSettings(settings);
            applyFontSize(settings.fontSize);
        });
    }
    
    const cardSizeSelect = document.getElementById('card-size-select');
    if (cardSizeSelect) {
        cardSizeSelect.addEventListener('change', (e) => {
            const settings = loadSettings();
            settings.cardSize = e.target.value;
            saveSettings(settings);
            applyCardSize(settings.cardSize);
        });
    }
    
    const autoRefreshCheckbox = document.getElementById('auto-refresh-enabled');
    if (autoRefreshCheckbox) {
        autoRefreshCheckbox.addEventListener('change', (e) => {
            const settings = loadSettings();
            settings.autoRefresh = e.target.checked;
            saveSettings(settings);
            
            if (settings.autoRefresh) {
                setupAutoRefresh(settings.refreshInterval);
            } else {
                clearAutoRefresh();
            }
        });
    }
    
    const refreshIntervalSelect = document.getElementById('refresh-interval');
    if (refreshIntervalSelect) {
        refreshIntervalSelect.addEventListener('change', (e) => {
            const settings = loadSettings();
            settings.refreshInterval = parseInt(e.target.value);
            saveSettings(settings);
            
            if (settings.autoRefresh) {
                setupAutoRefresh(settings.refreshInterval);
            }
        });
    }
    
    const settingsMyPointsInput = document.getElementById('settings-my-points');
    if (settingsMyPointsInput) {
        settingsMyPointsInput.addEventListener('input', (e) => {
            const points = parseInt(e.target.value) || 0;
            AppState.myPoints = points;
            saveToStorage(STORAGE_KEYS.MY_POINTS, points);
            
            // Update main filter input
            const mainPointsInput = document.getElementById('my-points');
            if (mainPointsInput) {
                mainPointsInput.value = points > 0 ? points : '';
            }
            
            // Re-render products with new highlighting
            renderProducts();
            updateRedemptionRecommendations();
        });
    }
    
    const resetSettingsBtn = document.getElementById('reset-settings-btn');
    if (resetSettingsBtn) {
        resetSettingsBtn.addEventListener('click', resetAllSettings);
    }
    
    // My points filter
    const myPointsInput = document.getElementById('my-points');
    if (myPointsInput) {
        myPointsInput.addEventListener('input', (e) => {
            const points = parseInt(e.target.value) || 0;
            AppState.myPoints = points;
            saveToStorage(STORAGE_KEYS.MY_POINTS, points);
            
            // Re-render to show highlighting
            renderProducts();
            updateRedemptionRecommendations();
        });
    }
    
    // Redemption toggle
    const redemptionHeader = document.querySelector('.redemption-header');
    if (redemptionHeader) {
        redemptionHeader.addEventListener('click', toggleRedemptionSection);
    }
    
    // Notifications modal tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    
    // Subscription form
    const subForm = document.getElementById('subscription-form');
    if (subForm) {
        subForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const name = document.getElementById('sub-name').value;
            const email = document.getElementById('sub-email').value;
            const category = document.getElementById('sub-category').value;
            const stock = document.getElementById('sub-stock').value;
            const pointsMin = parseInt(document.getElementById('sub-points-min').value) || 0;
            const pointsMax = parseInt(document.getElementById('sub-points-max').value) || null;
            
            const filters = {
                category: category,
                stockFilter: stock,
                pointsMin: pointsMin,
                pointsMax: pointsMax
            };
            
            // Check if editing existing subscription
            const editingId = subForm.dataset.editingId;
            if (editingId) {
                notificationManager.updateSubscription(editingId, { name, email, filters });
                delete subForm.dataset.editingId;
                subForm.querySelector('button[type="submit"]').textContent = 'שמור התראה';
                Logger.info('Subscription updated', { name, filters });
            } else {
                notificationManager.addSubscription(name, email, filters);
                Logger.info('Subscription added', { name, filters });
            }
            
            // Reset form
            subForm.reset();
            
            // Switch to active tab
            switchTab('active');
            
            // Re-render
            renderSubscriptions();
            checkAndShowNewProducts();
        });
    }
    
    Logger.info('Event listeners set up successfully');
}

// ==================== STORAGE HELPERS ====================
/**
 * Save data to localStorage
 */
function saveToStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
        Logger.error('Failed to save to localStorage', error);
    }
}

/**
 * Load data from localStorage
 */
function loadFromStorage(key) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        Logger.error('Failed to load from localStorage', error);
        return null;
    }
}

/**
 * Save current filters to localStorage
 */
function saveFilters() {
    const filters = {
        category: AppState.currentCategory,
        stock: AppState.stockFilter,
        newProducts: AppState.newProductsFilter,
        sort: AppState.currentSort,
        search: AppState.searchQuery,
        pointsMin: AppState.pointsMin,
        pointsMax: AppState.pointsMax === Infinity ? null : AppState.pointsMax
    };
    saveToStorage(STORAGE_KEYS.FILTERS, filters);
    Logger.info('Filters saved to localStorage', filters);
}

/**
 * Load filters from localStorage
 */
function loadFilters() {
    const filters = loadFromStorage(STORAGE_KEYS.FILTERS);
    if (filters) {
        AppState.currentCategory = filters.category || 'all';
        AppState.stockFilter = filters.stock || 'all';
        AppState.newProductsFilter = filters.newProducts || false;
        AppState.currentSort = filters.sort || 'default';
        AppState.searchQuery = filters.search || '';
        AppState.pointsMin = filters.pointsMin || 0;
        AppState.pointsMax = filters.pointsMax === null ? Infinity : (filters.pointsMax || Infinity);
        
        // Update UI elements
        document.getElementById('category-select').value = AppState.currentCategory;
        document.getElementById('stock-select').value = AppState.stockFilter;
        document.getElementById('sort-select').value = AppState.currentSort;
        document.getElementById('search-input').value = AppState.searchQuery;
        
        const newProductsCheckbox = document.getElementById('new-products-checkbox');
        if (newProductsCheckbox) {
            newProductsCheckbox.checked = AppState.newProductsFilter;
        }
        
        const pointsMinInput = document.getElementById('points-min');
        const pointsMaxInput = document.getElementById('points-max');
        if (pointsMinInput && AppState.pointsMin > 0) {
            pointsMinInput.value = AppState.pointsMin;
        }
        if (pointsMaxInput && AppState.pointsMax !== Infinity) {
            pointsMaxInput.value = AppState.pointsMax;
        }
        
        Logger.info('Filters loaded from localStorage', filters);
    }
}

/**
 * Reset all filters to default
 */
function resetFilters() {
    Logger.info('Resetting all filters...');
    
    AppState.currentCategory = 'all';
    AppState.stockFilter = 'all';
    AppState.newProductsFilter = false;
    AppState.currentSort = 'default';
    AppState.pointsMin = 0;
    AppState.pointsMax = Infinity;
    AppState.searchQuery = '';
    
    // Update UI
    document.getElementById('category-select').value = 'all';
    document.getElementById('stock-select').value = 'all';
    document.getElementById('sort-select').value = 'default';
    document.getElementById('search-input').value = '';
    document.getElementById('points-min').value = '';
    document.getElementById('points-max').value = '';
    
    const newProductsCheckbox = document.getElementById('new-products-checkbox');
    if (newProductsCheckbox) {
        newProductsCheckbox.checked = false;
    }
    
    filterProducts();
}

/**
 * Refresh catalog data
 */
async function refreshCatalog() {
    Logger.info('Refreshing catalog data...');
    
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'מעדכן...';
    }
    
    // Show loading
    const gridContainer = document.getElementById('products-grid');
    gridContainer.innerHTML = '<div class="loading"><div class="spinner"></div><p>מעדכן מוצרים...</p></div>';
    
    try {
        const success = await loadCatalogData();
        if (success) {
            renderCategoryFilters();
            filterProducts();
            updateLastUpdateDisplay();
        }
    } finally {
        if (refreshBtn) {
            refreshBtn.disabled = false;
            refreshBtn.textContent = '🔄 רענן';
        }
    }
}

/**
 * Update last update time display
 */
function updateLastUpdateDisplay() {
    const updateTimeElement = document.getElementById('last-update-time');
    if (updateTimeElement && AppState.lastUpdateTime) {
        const date = new Date(AppState.lastUpdateTime);
        const dateStr = date.toLocaleDateString('he-IL');
        const timeStr = date.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
        updateTimeElement.textContent = `עודכן לאחרונה: ${dateStr} בשעה ${timeStr}`;
    }
    
    // Update footer time
    const footerUpdateTime = document.getElementById('footer-update-time');
    if (footerUpdateTime && AppState.lastUpdateTime) {
        const date = new Date(AppState.lastUpdateTime);
        footerUpdateTime.textContent = date.toLocaleDateString('he-IL');
    }
}

// ==================== UI HELPERS ====================
/**
 * Hides loading indicator
 */
function hideLoading() {
    const loadingElement = document.getElementById('loading');
    if (loadingElement) {
        loadingElement.style.display = 'none';
    }
}

/**
 * Shows error message
 */
function showError() {
    hideLoading();
    const errorElement = document.getElementById('error');
    if (errorElement) {
        errorElement.style.display = 'block';
    }
}

/**
 * Escapes HTML to prevent XSS attacks
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Sanitizes HTML content (allows some safe tags)
 * @param {string} html - HTML content to sanitize
 * @returns {string} Sanitized HTML
 */
function sanitizeHtml(html) {
    if (!html) return '';
    
    // Create a temporary div to parse HTML
    const div = document.createElement('div');
    div.innerHTML = html;
    
    // Remove potentially dangerous elements and attributes
    const dangerousTags = ['script', 'iframe', 'object', 'embed', 'link'];
    dangerousTags.forEach(tag => {
        const elements = div.querySelectorAll(tag);
        elements.forEach(el => el.remove());
    });
    
    // Remove dangerous attributes
    const allElements = div.querySelectorAll('*');
    allElements.forEach(el => {
        // Remove event handlers
        Array.from(el.attributes).forEach(attr => {
            if (attr.name.startsWith('on')) {
                el.removeAttribute(attr.name);
            }
        });
        
        // Remove javascript: URLs
        ['href', 'src'].forEach(attrName => {
            const attrValue = el.getAttribute(attrName);
            if (attrValue && attrValue.toLowerCase().includes('javascript:')) {
                el.removeAttribute(attrName);
            }
        });
    });
    
    return div.innerHTML;
}

// ==================== INITIALIZATION ====================
/**
 * Initializes the application
 */
async function initApp() {
    Logger.info('Initializing Nespresso Catalog...');
    
    try {
        // Load and apply settings
        const settings = loadSettings();
        applyAllSettings(settings);
        
        // Load my points
        const myPoints = loadFromStorage(STORAGE_KEYS.MY_POINTS) || 0;
        AppState.myPoints = myPoints;
        if (myPoints > 0) {
            const myPointsInput = document.getElementById('my-points');
            if (myPointsInput) {
                myPointsInput.value = myPoints;
            }
        }
        
        // Load last update time from storage
        const lastUpdate = loadFromStorage(STORAGE_KEYS.LAST_UPDATE);
        if (lastUpdate) {
            AppState.lastUpdateTime = lastUpdate;
            updateLastUpdateDisplay();
        }
        
        // Load catalog data
        const success = await loadCatalogData();
        
        if (!success) {
            throw new Error('Failed to load catalog data');
        }
        
        // Set up UI
        renderCategoryFilters();
        
        // Load saved filters
        loadFilters();
        
        // Apply filters and render
        filterProducts();
        
        setupEventListeners();
        
        // Update last update display
        updateLastUpdateDisplay();
        
        // Update redemption recommendations if points are set
        if (AppState.myPoints > 0) {
            updateRedemptionRecommendations();
        }
        
        // Hide loading indicator
        hideLoading();
        
        Logger.info('Application initialized successfully');
        
    } catch (error) {
        Logger.error('Failed to initialize application', error);
        showError();
    }
}

// ==================== APP START ====================
// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// ==================== NOTIFICATIONS ====================
/**
 * Open notifications modal
 */
function openNotificationsModal() {
    Logger.info('Opening notifications modal');
    
    const modal = document.getElementById('notifications-modal');
    modal.style.display = 'flex';
    
    // Load categories for subscription form
    const categorySelect = document.getElementById('sub-category');
    categorySelect.innerHTML = '<option value="all">כל הקטגוריות</option>';
    AppState.categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.id;
        option.textContent = cat.name;
        categorySelect.appendChild(option);
    });
    
    // Render subscriptions
    renderSubscriptions();
    
    // Check for new products
    checkAndShowNewProducts();
    
    setTimeout(() => modal.classList.add('active'), 10);
    document.body.style.overflow = 'hidden';
}

/**
 * Close notifications modal
 */
function closeNotificationsModal() {
    Logger.info('Closing notifications modal');
    
    const modal = document.getElementById('notifications-modal');
    modal.classList.remove('active');
    
    setTimeout(() => {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }, 300);
}

/**
 * Switch between tabs
 */
function switchTab(tabName) {
    const tabs = document.querySelectorAll('.tab-btn');
    const contents = document.querySelectorAll('.tab-content');
    
    tabs.forEach(tab => {
        if (tab.dataset.tab === tabName) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });
    
    contents.forEach(content => {
        if (content.id === tabName + '-tab') {
            content.classList.add('active');
        } else {
            content.classList.remove('active');
        }
    });
}

/**
 * Render subscriptions list
 */
function renderSubscriptions() {
    const listContainer = document.getElementById('subscriptions-list');
    const noSubsMessage = document.getElementById('no-subscriptions');
    const subscriptions = notificationManager.getAllSubscriptions();
    
    if (subscriptions.length === 0) {
        listContainer.innerHTML = '';
        noSubsMessage.style.display = 'block';
        return;
    }
    
    noSubsMessage.style.display = 'none';
    
    listContainer.innerHTML = subscriptions.map(sub => {
        const createdDate = new Date(sub.createdAt).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' });
        const filters = sub.filters;
        const filterTexts = [];
        
        if (filters.category && filters.category !== 'all') {
            const cat = AppState.categories.find(c => c.id === filters.category);
            if (cat) filterTexts.push(cat.name);
        }
        if (filters.stockFilter && filters.stockFilter !== 'all') {
            filterTexts.push(filters.stockFilter === 'in-stock' ? 'במלאי' : 'אזל');
        }
        if (filters.pointsMin) filterTexts.push(`מ-${filters.pointsMin}`);
        if (filters.pointsMax) filterTexts.push(`עד ${filters.pointsMax}`);
        
        const filterDisplay = filterTexts.length > 0 ? filterTexts.join(' • ') : 'כל המוצרים';
        
        return `
            <div class="subscription-card ${sub.enabled ? '' : 'disabled'}">
                <div class="subscription-info-content">
                    <div class="subscription-name">${escapeHtml(sub.name)}</div>
                    ${sub.email ? `<div class="subscription-email">${escapeHtml(sub.email)}</div>` : ''}
                    <div class="subscription-email">${filterDisplay} • ${createdDate}</div>
                </div>
                <div class="subscription-actions">
                    ${sub.email ? `<button onclick="sendEmailToSubscription('${sub.id}')" class="btn-icon btn-email" title="שלח מייל בדיקה">✉</button>` : ''}
                    <button onclick="testSubscription('${sub.id}')" class="btn-icon" title="בדיקה">✓</button>
                    <button onclick="editSubscriptionFilters('${sub.id}')" class="btn-icon" title="עריכת הגדרות">⚙</button>
                    <button onclick="toggleSubscription('${sub.id}')" class="btn-icon" title="${sub.enabled ? 'השבת' : 'הפעל'}">${sub.enabled ? '✓' : '○'}</button>
                    <button onclick="deleteSubscription('${sub.id}')" class="btn-icon btn-danger" title="מחק">×</button>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Toggle subscription enabled/disabled
 */
function toggleSubscription(id) {
    notificationManager.toggleSubscription(id);
    renderSubscriptions();
}

/**
 * Delete subscription
 */
function deleteSubscription(id) {
    if (confirm('האם אתה בטוח שברצונך למחוק את ההתראה?')) {
        notificationManager.removeSubscription(id);
        renderSubscriptions();
    }
}

/**
 * Check and show new products and stock changes
 */
function checkAndShowNewProducts() {
    const newProducts = AppState.allProducts.filter(p => p.isNew);
    const unavailableProducts = AppState.allProducts.filter(p => p.recentlyUnavailable);
    
    const newNotifications = notificationManager.checkNewProducts(newProducts);
    const stockChangeNotifications = notificationManager.checkStockChanges(unavailableProducts);
    const allNotifications = [...newNotifications, ...stockChangeNotifications];
    
    const alertDiv = document.getElementById('new-products-alert');
    const summaryDiv = document.getElementById('alert-summary');
    const badge = document.getElementById('notification-badge');
    
    if (allNotifications.length > 0) {
        let totalProducts = 0;
        const summary = allNotifications.map(notif => {
            totalProducts += notif.products.length;
            const emoji = notif.type === 'stock_change' ? '⚠️' : '📬';
            const text = notif.type === 'stock_change' ? 'ירדו מהמלאי' : 'מוצרים חדשים';
            return `<p>${emoji} <strong>${escapeHtml(notif.subscription.name)}</strong>: ${notif.products.length} ${text}</p>`;
        }).join('');
        
        summaryDiv.innerHTML = summary;
        alertDiv.style.display = 'block';
        
        // Update badge
        badge.textContent = totalProducts;
        badge.style.display = 'inline';
        
        // Store for download
        window.currentNotifications = allNotifications;
    } else {
        alertDiv.style.display = 'none';
        badge.style.display = 'none';
    }
}

/**
 * Download notification report
 */
function downloadNotificationReport() {
    if (!window.currentNotifications || window.currentNotifications.length === 0) {
        alert('אין מוצרים חדשים להורדה');
        return;
    }
    
    const html = notificationManager.generateNotificationHTML(window.currentNotifications);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nespresso-new-products-${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    Logger.info('Notification report downloaded');
}

/**
 * Send email to specific subscription
 */
function sendEmailToSubscription(subscriptionId) {
    const sub = notificationManager.subscriptions.find(s => s.id === subscriptionId);
    if (!sub || !sub.email) {
        alert('לא מוגדר מייל עבור התראה זו');
        return;
    }
    
    const matchingProducts = notificationManager.filterProductsBySubscription(AppState.allProducts, sub.filters, true);
    
    if (matchingProducts.length === 0) {
        alert('אין מוצרים חדשים לשליחה עבור התראה זו');
        return;
    }
    
    alert(`שליחת מייל ל-${sub.email} דורשת הרצת הסקריפט Python:\n\npython send_email_notifications.py\n\nוודא שהגדרת את קובץ .env עם פרטי Gmail App Password.\n\nהמייל יכלול ${matchingProducts.length} מוצרים.`);
}

/**
 * Send email to all subscriptions
 */
function sendEmailToAll() {
    if (!window.currentNotifications || window.currentNotifications.length === 0) {
        alert('אין התראות לשליחה');
        return;
    }
    
    const emailCount = window.currentNotifications.filter(n => n.subscription.email).length;
    
    if (emailCount === 0) {
        alert('אין מיילים מוגדרים בהתראות');
        return;
    }
    
    alert(`שליחת ${emailCount} מיילים דורשת הרצת הסקריפט Python:\n\npython send_email_notifications.py\n\nוודא שהגדרת את קובץ .env עם פרטי Gmail App Password שלך.\n\nלפרטים נוספים, ראה את קובץ EMAIL_SETUP.md`);
}

/**
 * Test subscription - show matching products
 */
function testSubscription(id) {
    const sub = notificationManager.subscriptions.find(s => s.id === id);
    if (!sub) return;
    
    const matchingProducts = notificationManager.filterProductsBySubscription(AppState.allProducts, sub.filters, true);
    
    if (matchingProducts.length === 0) {
        alert(`אין מוצרים שמתאימים למסננים של "${sub.name}"`);
        return;
    }
    
    const productNames = matchingProducts.slice(0, 5).map(p => `• ${p.display_name}`).join('\n');
    const moreText = matchingProducts.length > 5 ? `\n...ועוד ${matchingProducts.length - 5} מוצרים` : '';
    
    alert(`נמצאו ${matchingProducts.length} מוצרים עבור "${sub.name}":\n\n${productNames}${moreText}`);
}

/**
 * Edit subscription filters
 */
function editSubscriptionFilters(id) {
    const sub = notificationManager.subscriptions.find(s => s.id === id);
    if (!sub) return;
    
    // Switch to new subscription tab and populate form
    switchTab('new');
    
    const form = document.getElementById('subscription-form');
    document.getElementById('sub-name').value = sub.name;
    document.getElementById('sub-email').value = sub.email || '';
    document.getElementById('sub-category').value = sub.filters.category || 'all';
    document.getElementById('sub-stock').value = sub.filters.stockFilter || 'all';
    document.getElementById('sub-points-min').value = sub.filters.pointsMin || '';
    document.getElementById('sub-points-max').value = sub.filters.pointsMax || '';
    
    // Change form behavior to update instead of create
    form.dataset.editingId = id;
    form.querySelector('button[type="submit"]').textContent = 'עדכן התראה';
}

// ==================== SETTINGS MANAGEMENT ====================
/**
 * Load settings from localStorage
 */
function loadSettings() {
    const settings = loadFromStorage(STORAGE_KEYS.SETTINGS);
    
    // Default settings - auto refresh is OFF by default
    if (!settings) {
        return {
            theme: 'light',
            fontSize: 'medium',
            cardSize: 'medium',
            autoRefresh: false,
            refreshInterval: 15
        };
    }
    
    const myPoints = loadFromStorage(STORAGE_KEYS.MY_POINTS) || 0;
    AppState.myPoints = myPoints;
    
    return settings;
}

/**
 * Save settings to localStorage
 */
function saveSettings(settings) {
    saveToStorage(STORAGE_KEYS.SETTINGS, settings);
}

/**
 * Apply theme
 */
function applyTheme(theme) {
    const root = document.documentElement;
    
    if (theme === 'auto') {
        // Use system preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
        root.setAttribute('data-theme', theme);
    }
}

/**
 * Apply font size
 */
function applyFontSize(size) {
    document.body.classList.remove('font-small', 'font-large', 'font-xlarge');
    
    if (size !== 'medium') {
        document.body.classList.add(`font-${size}`);
    }
}

/**
 * Apply card size
 */
function applyCardSize(size) {
    document.body.classList.remove('card-small', 'card-large');
    
    if (size !== 'medium') {
        document.body.classList.add(`card-${size}`);
    }
}

/**
 * Open settings modal
 */
function openSettingsModal() {
    Logger.info('Opening settings modal');
    
    const modal = document.getElementById('settings-modal');
    const settings = loadSettings();
    
    // Populate settings form
    document.getElementById('theme-select').value = settings.theme;
    document.getElementById('font-size-select').value = settings.fontSize;
    document.getElementById('card-size-select').value = settings.cardSize;
    document.getElementById('auto-refresh-enabled').checked = settings.autoRefresh;
    document.getElementById('refresh-interval').value = settings.refreshInterval;
    document.getElementById('settings-my-points').value = AppState.myPoints || '';
    
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('active'), 10);
    document.body.style.overflow = 'hidden';
}

/**
 * Close settings modal
 */
function closeSettingsModal() {
    Logger.info('Closing settings modal');
    
    const modal = document.getElementById('settings-modal');
    modal.classList.remove('active');
    
    setTimeout(() => {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }, 300);
}

/**
 * Apply all settings
 */
function applyAllSettings(settings) {
    applyTheme(settings.theme);
    applyFontSize(settings.fontSize);
    applyCardSize(settings.cardSize);
    
    // Setup auto refresh
    if (settings.autoRefresh) {
        setupAutoRefresh(settings.refreshInterval);
    } else {
        clearAutoRefresh();
    }
}

/**
 * Setup auto refresh
 */
function setupAutoRefresh(intervalMinutes) {
    clearAutoRefresh();
    
    const intervalMs = intervalMinutes * 60 * 1000;
    AppState.autoRefreshInterval = setInterval(() => {
        Logger.info('Auto-refreshing catalog...');
        refreshCatalog();
    }, intervalMs);
    
    Logger.info(`Auto refresh enabled: every ${intervalMinutes} minutes`);
}

/**
 * Clear auto refresh
 */
function clearAutoRefresh() {
    if (AppState.autoRefreshInterval) {
        clearInterval(AppState.autoRefreshInterval);
        AppState.autoRefreshInterval = null;
        Logger.info('Auto refresh disabled');
    }
}

/**
 * Reset all settings
 */
function resetAllSettings() {
    if (!confirm('האם אתה בטוח שברצונך לאפס את כל ההגדרות?')) {
        return;
    }
    
    const defaultSettings = {
        theme: 'light',
        fontSize: 'medium',
        cardSize: 'medium',
        autoRefresh: false,
        refreshInterval: 15
    };
    
    saveSettings(defaultSettings);
    applyAllSettings(defaultSettings);
    
    // Reset points
    AppState.myPoints = 0;
    saveToStorage(STORAGE_KEYS.MY_POINTS, 0);
    
    // Update UI
    document.getElementById('my-points').value = '';
    document.getElementById('settings-my-points').value = '';
    
    // Refresh display
    renderProducts();
    
    alert('ההגדרות אופסו בהצלחה');
}

// ==================== REDEMPTION RECOMMENDATIONS ====================
/**
 * Calculate optimal redemption combinations - Advanced Algorithm
 */
function calculateRedemptionOptions() {
    if (AppState.myPoints <= 0) {
        return [];
    }
    
    // Get available products
    const availableProducts = AppState.allProducts.filter(p => {
        const points = parseInt(p.points_value) || 0;
        return p.points_product_status === true && points > 0 && points <= AppState.myPoints;
    }).sort((a, b) => {
        const pointsA = parseInt(a.points_value) || 0;
        const pointsB = parseInt(b.points_value) || 0;
        return pointsB - pointsA; // Sort descending
    });
    
    if (availableProducts.length === 0) {
        return [];
    }
    
    const options = [];
    const maxOptions = 10; // Maximum number of options to display
    
    // Strategy 1: Dynamic Programming - Find all combinations with minimal waste
    const dpOptions = findAllOptimalCombinations(availableProducts, AppState.myPoints, 5);
    dpOptions.forEach((opt, index) => {
        if (opt.items.length > 0 && !isDuplicateOption(options, opt)) {
            options.push({
                title: opt.remainingPoints === 0 ? 
                    `מימוש מלא ${index + 1}` : 
                    `מימוש אופטימלי ${index + 1} (${opt.remainingPoints} נקודות נותרות)`,
                ...opt
            });
        }
    });
    
    // Strategy 2: Greedy with backtracking
    const greedyOptions = greedyWithVariations(availableProducts, AppState.myPoints, 3);
    greedyOptions.forEach((opt, index) => {
        if (opt.items.length > 0 && !isDuplicateOption(options, opt)) {
            options.push({
                title: `שילוב ${options.length + 1}`,
                ...opt
            });
        }
    });
    
    // Sort by remaining points (ascending) and take best options
    options.sort((a, b) => {
        if (a.remainingPoints !== b.remainingPoints) {
            return a.remainingPoints - b.remainingPoints;
        }
        return b.totalPoints - a.totalPoints;
    });
    
    return options.slice(0, maxOptions);
}

/**
 * Find all optimal combinations using dynamic approach
 */
function findAllOptimalCombinations(products, targetPoints, maxResults) {
    const results = [];
    const memo = new Map();
    
    function findCombinations(index, currentPoints, currentItems, depth) {
        if (depth > 20) return; // Prevent infinite recursion
        
        const key = `${index}-${currentPoints}-${currentItems.map(i => i.product.sku + ':' + i.quantity).join(',')}`;
        if (memo.has(key)) return;
        memo.set(key, true);
        
        const remaining = targetPoints - currentPoints;
        
        // If we used almost all points, save this combination
        if (remaining <= 100 && currentItems.length > 0) {
            results.push({
                items: [...currentItems],
                totalPoints: currentPoints,
                remainingPoints: remaining
            });
            if (results.length >= maxResults * 3) return;
        }
        
        // Try adding each product
        for (let i = index; i < products.length && i < 50; i++) {
            const product = products[i];
            const productPoints = parseInt(product.points_value) || 0;
            
            if (currentPoints + productPoints <= targetPoints) {
                // Try adding 1 to 3 of this product
                const maxQty = Math.min(3, Math.floor((targetPoints - currentPoints) / productPoints));
                
                for (let qty = 1; qty <= maxQty; qty++) {
                    const newPoints = currentPoints + (productPoints * qty);
                    const existingItem = currentItems.find(item => item.product.sku === product.sku);
                    
                    let newItems;
                    if (existingItem) {
                        newItems = currentItems.map(item => 
                            item.product.sku === product.sku 
                                ? { ...item, quantity: item.quantity + qty }
                                : item
                        );
                    } else {
                        newItems = [...currentItems, { product, quantity: qty }];
                    }
                    
                    findCombinations(i + 1, newPoints, newItems, depth + 1);
                }
            }
        }
    }
    
    findCombinations(0, 0, [], 0);
    
    // Sort and return best results
    results.sort((a, b) => {
        if (a.remainingPoints !== b.remainingPoints) {
            return a.remainingPoints - b.remainingPoints;
        }
        return b.totalPoints - a.totalPoints;
    });
    
    return results.slice(0, maxResults);
}

/**
 * Greedy algorithm with variations
 */
function greedyWithVariations(products, targetPoints, variations) {
    const results = [];
    
    for (let startIndex = 0; startIndex < Math.min(variations, products.length); startIndex++) {
        const items = [];
        let remaining = targetPoints;
        const usedProducts = new Set();
        
        let productsList = [...products];
        // Rotate starting point
        if (startIndex > 0) {
            productsList = [...products.slice(startIndex), ...products.slice(0, startIndex)];
        }
        
        for (const product of productsList) {
            if (usedProducts.has(product.sku)) continue;
            
            const productPoints = parseInt(product.points_value) || 0;
            if (productPoints <= remaining) {
                const quantity = Math.floor(remaining / productPoints);
                if (quantity > 0) {
                    items.push({ product, quantity: Math.min(quantity, 3) });
                    remaining -= productPoints * Math.min(quantity, 3);
                    usedProducts.add(product.sku);
                    
                    if (remaining < 50) break;
                }
            }
        }
        
        if (items.length > 0) {
            results.push({
                items,
                totalPoints: targetPoints - remaining,
                remainingPoints: remaining
            });
        }
    }
    
    return results;
}


function isDuplicateOption(existingOptions, newOption) {
    return existingOptions.some(opt => {
        if (opt.items.length !== newOption.items.length) return false;
        
        const skus1 = opt.items.map(i => `${i.product.sku}:${i.quantity}`).sort().join(',');
        const skus2 = newOption.items.map(i => `${i.product.sku}:${i.quantity}`).sort().join(',');
        
        return skus1 === skus2;
    });
}

/**
 * Update redemption recommendations display
 */
function updateRedemptionRecommendations() {
    const redemptionSection = document.getElementById('redemption-recommendations');
    const redemptionOptions = document.getElementById('redemption-options');
    
    if (AppState.myPoints <= 0) {
        redemptionSection.style.display = 'none';
        return;
    }
    
    const options = calculateRedemptionOptions();
    
    if (options.length === 0) {
        redemptionSection.style.display = 'none';
        return;
    }
    
    redemptionSection.style.display = 'block';
    
    redemptionOptions.innerHTML = options.map((option, index) => {
        const itemsHtml = option.items.map(({ product, quantity }) => {
            const imageUrl = product.image.startsWith('http') 
                ? product.image 
                : `https://www.nespresso.com/il/he/media/catalog/product${product.image}`;
            const points = parseInt(product.points_value) || 0;
            
            return `
                <div class="redemption-product-card">
                    <div class="redemption-product-image-container">
                        <img src="${imageUrl}" alt="${escapeHtml(product.display_name)}" class="redemption-product-image">
                        <div class="redemption-quantity-badge">x${quantity}</div>
                    </div>
                    <div class="redemption-product-content">
                        <div class="redemption-product-name">${escapeHtml(product.display_name)}</div>
                        <div class="redemption-product-points">
                            ${(points * quantity).toLocaleString('he-IL')}
                            <span class="points-label">נקודות</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        const remainingClass = option.remainingPoints === 0 ? 'zero' : 
                              option.remainingPoints <= 50 ? 'excellent' : '';
        const badgeEmoji = option.remainingPoints === 0 ? '🎯' : 
                          option.remainingPoints <= 50 ? '⭐' : '✓';
        
        return `
            <div class="redemption-option">
                <div class="redemption-option-header">
                    <div class="redemption-header-content">
                        <div class="redemption-option-title">${badgeEmoji} ${option.title}</div>
                        <div class="redemption-stats">
                            <span class="stat-item">
                                <span class="stat-label">מוצרים:</span>
                                <span class="stat-value">${option.items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                            </span>
                            <span class="stat-divider">•</span>
                            <span class="stat-item">
                                <span class="stat-label">נקודות:</span>
                                <span class="stat-value used">${option.totalPoints.toLocaleString('he-IL')}</span>
                            </span>
                            <span class="stat-divider">•</span>
                            <span class="stat-item">
                                <span class="stat-label">נותר:</span>
                                <span class="stat-value remaining ${remainingClass}">${option.remainingPoints.toLocaleString('he-IL')}</span>
                            </span>
                        </div>
                    </div>
                </div>
                <div class="redemption-products-grid">
                    ${itemsHtml}
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Toggle redemption section
 */
function toggleRedemptionSection() {
    const content = document.getElementById('redemption-content');
    const toggleBtn = document.getElementById('toggle-redemption');
    
    if (content.classList.contains('hidden')) {
        content.classList.remove('hidden');
        toggleBtn.textContent = '▼';
        toggleBtn.classList.remove('collapsed');
    } else {
        content.classList.add('hidden');
        toggleBtn.textContent = '◀';
        toggleBtn.classList.add('collapsed');
    }
}

// ==================== INITIALIZATION ====================
// Log application info
Logger.info('Nespresso Catalog Script Loaded', {
    version: '1.0.0',
    timestamp: new Date().toISOString()
});

