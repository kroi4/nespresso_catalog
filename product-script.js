/**
 * Product Page JavaScript
 * Handles displaying individual product details
 */

// ==================== LOGGER ====================
const Logger = {
    info: (message, data = null) => {
        console.log(`[PRODUCT PAGE - INFO] ${message}`, data || '');
    },
    error: (message, error = null) => {
        console.error(`[PRODUCT PAGE - ERROR] ${message}`, error || '');
    },
    warn: (message, data = null) => {
        console.warn(`[PRODUCT PAGE - WARN] ${message}`, data || '');
    }
};

// ==================== STATE ====================
let currentProduct = null;

// ==================== DATA LOADING ====================
/**
 * Gets product data from sessionStorage or loads from catalog
 * @returns {Promise<Object|null>} Product data or null if not found
 */
async function getProductData() {
    try {
        Logger.info('Getting product data...');
        
        // First, try to get from sessionStorage
        const storedProduct = sessionStorage.getItem('selectedProduct');
        if (storedProduct) {
            Logger.info('Product found in sessionStorage');
            return JSON.parse(storedProduct);
        }
        
        // If not in sessionStorage, try to get SKU from URL and load from catalog
        const urlParams = new URLSearchParams(window.location.search);
        const sku = urlParams.get('sku');
        
        if (!sku) {
            Logger.warn('No SKU provided in URL');
            return null;
        }
        
        Logger.info('Loading catalog to find product by SKU', { sku });
        
        // Load catalog data
        const response = await fetch('catalog_data.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const catalogData = await response.json();
        
        // Search for product in all categories
        for (const category of catalogData) {
            if (category.products && Array.isArray(category.products)) {
                const product = category.products.find(p => p.sku === sku);
                if (product) {
                    Logger.info('Product found in catalog', { sku, category: category.catName });
                    // Add category information
                    return {
                        ...product,
                        categoryId: category.catId,
                        categoryName: category.catName
                    };
                }
            }
        }
        
        Logger.warn('Product not found in catalog', { sku });
        return null;
        
    } catch (error) {
        Logger.error('Failed to get product data', error);
        return null;
    }
}

// ==================== UI RENDERING ====================
/**
 * Renders the product details on the page
 * @param {Object} product - Product data
 */
function renderProduct(product) {
    Logger.info('Rendering product', { sku: product.sku, name: product.display_name });
    
    try {
        // Update page title
        document.title = `${product.display_name || 'מוצר'} | Nespresso Points Catalog`;
        
        // Render breadcrumbs
        renderBreadcrumbs(product);
        
        // Render product image
        renderProductImage(product);
        
        // Render product info
        renderProductInfo(product);
        
        // Render tabs content
        renderTabsContent(product);
        
        // Show product details section
        document.getElementById('product-details').style.display = 'block';
        
        Logger.info('Product rendered successfully');
        
    } catch (error) {
        Logger.error('Failed to render product', error);
        showError();
    }
}

/**
 * Renders breadcrumbs navigation
 * @param {Object} product - Product data
 */
function renderBreadcrumbs(product) {
    const categoryElement = document.getElementById('breadcrumb-category');
    const productElement = document.getElementById('breadcrumb-product');
    
    if (categoryElement) {
        categoryElement.textContent = product.categoryName || 'קטגוריה';
    }
    
    if (productElement) {
        productElement.textContent = product.display_name || 'מוצר';
    }
}

/**
 * Renders product image and labels
 * @param {Object} product - Product data
 */
function renderProductImage(product) {
    const mainImage = document.getElementById('main-image');
    const imageLabels = document.getElementById('image-labels');
    
    // Set main image
    if (mainImage) {
        const imageUrl = product.image.startsWith('http') 
            ? product.image 
            : `https://www.nespresso.com/il/he/media/catalog/product${product.image}`;
        
        mainImage.src = imageUrl;
        mainImage.alt = product.display_name || 'מוצר';
        
        // Handle image load error
        mainImage.onerror = function() {
            this.src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22600%22%3E%3Crect width=%22600%22 height=%22600%22 fill=%22%23f0f0f0%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22 font-size=%2224%22 fill=%22%23999%22%3Eאין תמונה זמינה%3C/text%3E%3C/svg%3E';
        };
    }
    
    // Render stock label - check both is_in_stock and points_max_order_qty
    if (imageLabels) {
        const maxOrderQty = product.points_max_order_qty;
        const inStock = product.is_in_stock && (maxOrderQty === null || maxOrderQty === undefined || maxOrderQty !== "0");
        const stockLabel = inStock ? 'במלאי' : 'אזל מהמלאי';
        const stockClass = inStock ? 'in-stock' : 'out-of-stock';
        
        imageLabels.innerHTML = `<span class="image-label ${stockClass}">${stockLabel}</span>`;
    }
}

/**
 * Renders product information section
 * @param {Object} product - Product data
 */
function renderProductInfo(product) {
    // Category badge
    const categoryBadge = document.getElementById('product-category-badge');
    if (categoryBadge) {
        categoryBadge.textContent = product.categoryName || 'מוצר';
    }
    
    // Product title
    const title = document.getElementById('product-title');
    if (title) {
        title.textContent = product.display_name || 'מוצר ללא שם';
    }
    
    // Stock status - check both is_in_stock and points_max_order_qty
    const stockStatus = document.getElementById('stock-status');
    if (stockStatus) {
        const maxOrderQty = product.points_max_order_qty;
        const inStock = product.is_in_stock && (maxOrderQty === null || maxOrderQty === undefined || maxOrderQty !== "0");
        stockStatus.className = `stock-status ${inStock ? 'in-stock' : 'out-of-stock'}`;
        stockStatus.innerHTML = `
            <span>${inStock ? '✓' : '✗'}</span>
            <span>${inStock ? 'במלאי' : 'אזל מהמלאי'}</span>
        `;
    }
    
    // Points value
    const points = product.points_value ? parseInt(product.points_value) : 0;
    const pointsElement = document.getElementById('product-points');
    if (pointsElement) {
        pointsElement.textContent = points > 0 ? points.toLocaleString('he-IL') : 'לא זמין';
    }
    
    // Redeem button - check both is_in_stock and points_max_order_qty
    const redeemBtn = document.getElementById('redeem-btn');
    if (redeemBtn) {
        const maxOrderQty = product.points_max_order_qty;
        const inStock = product.is_in_stock && (maxOrderQty === null || maxOrderQty === undefined || maxOrderQty !== "0");
        
        if (!inStock) {
            redeemBtn.disabled = true;
            redeemBtn.textContent = 'אזל מהמלאי';
        } else {
            redeemBtn.addEventListener('click', () => {
                handleRedeem(product);
            });
        }
    }
    
    // Description
    const descriptionElement = document.getElementById('product-description');
    if (descriptionElement) {
        const description = product.description || product.short_description || 'אין תיאור זמין';
        descriptionElement.innerHTML = sanitizeHtml(description);
    }
    
    // Lobby description (features)
    if (product.lobby_description && product.lobby_description.trim() !== '') {
        const lobbySection = document.getElementById('lobby-description');
        const lobbyContent = document.getElementById('lobby-description-content');
        
        if (lobbySection && lobbyContent) {
            lobbySection.style.display = 'block';
            lobbyContent.innerHTML = sanitizeHtml(product.lobby_description);
        }
    }
    
    // Product meta
    const skuElement = document.getElementById('product-sku');
    if (skuElement) {
        skuElement.textContent = product.sku || 'N/A';
    }
    
    const categoryElement = document.getElementById('product-category');
    if (categoryElement) {
        categoryElement.textContent = product.categoryName || 'N/A';
    }
    
    // External link button
    if (product.url) {
        const externalLinkBtn = document.getElementById('external-link-btn');
        if (externalLinkBtn) {
            externalLinkBtn.style.display = 'block';
            externalLinkBtn.addEventListener('click', () => {
                window.open(product.url, '_blank');
            });
        }
    }
}

/**
 * Renders tabs content
 * @param {Object} product - Product data
 */
function renderTabsContent(product) {
    // Full description in details tab
    const fullDescription = document.getElementById('full-description');
    if (fullDescription) {
        const description = product.description || product.short_description || 'אין תיאור מפורט זמין';
        fullDescription.innerHTML = sanitizeHtml(description);
    }
    
    // Specs table
    const specsTableBody = document.getElementById('specs-table-body');
    if (specsTableBody) {
        const specs = buildSpecsData(product);
        
        specsTableBody.innerHTML = specs.map(spec => `
            <tr>
                <td>${escapeHtml(spec.label)}</td>
                <td>${escapeHtml(spec.value)}</td>
            </tr>
        `).join('');
    }
}

/**
 * Builds specifications data from product
 * @param {Object} product - Product data
 * @returns {Array} Array of spec objects
 */
function buildSpecsData(product) {
    const specs = [];
    
    // SKU
    specs.push({ label: 'קוד מוצר', value: product.sku || 'N/A' });
    
    // Category
    specs.push({ label: 'קטגוריה', value: product.categoryName || 'N/A' });
    
    // Points value
    const points = product.points_value ? parseInt(product.points_value) : 0;
    specs.push({ label: 'נקודות נדרשות', value: points > 0 ? points.toLocaleString('he-IL') : 'N/A' });
    
    // Stock status - check both is_in_stock and points_max_order_qty
    const maxOrderQty = product.points_max_order_qty;
    const inStock = product.is_in_stock && (maxOrderQty === null || maxOrderQty === undefined || maxOrderQty !== "0");
    specs.push({ label: 'זמינות', value: inStock ? 'במלאי' : 'אזל מהמלאי' });
    
    // Price (if available)
    if (product.price && parseFloat(product.price) > 0) {
        specs.push({ label: 'מחיר', value: `₪${parseFloat(product.price).toFixed(2)}` });
    }
    
    // Brand (if available)
    if (product.gtm_brand) {
        specs.push({ label: 'מותג', value: product.gtm_brand });
    }
    
    // Max order quantity (if available)
    if (product.points_max_order_qty) {
        specs.push({ label: 'כמות מקסימלית להזמנה', value: product.points_max_order_qty });
    }
    
    return specs;
}

// ==================== EVENT HANDLERS ====================
/**
 * Handles redeem button click
 * @param {Object} product - Product data
 */
function handleRedeem(product) {
    Logger.info('Redeem button clicked', { sku: product.sku });
    
    // In a real application, this would navigate to a checkout or redemption page
    // For now, we'll show an alert
    alert(`להמרת המוצר "${product.display_name}" עם ${product.points_value} נקודות, יש להתחבר לחשבון נספרסו שלכם באתר הרשמי.`);
    
    // Optionally, open the product URL
    if (product.url) {
        const openExternal = confirm('האם תרצה לפתוח את עמוד המוצר באתר נספרסו?');
        if (openExternal) {
            window.open(product.url, '_blank');
        }
    }
}

/**
 * Sets up tabs functionality
 */
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabName = button.getAttribute('data-tab');
            
            // Remove active class from all buttons and panes
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabPanes.forEach(pane => pane.classList.remove('active'));
            
            // Add active class to clicked button and corresponding pane
            button.classList.add('active');
            const targetPane = document.getElementById(`tab-${tabName}`);
            if (targetPane) {
                targetPane.classList.add('active');
            }
            
            Logger.info('Tab switched', { tab: tabName });
        });
    });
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
    
    // Hide product details
    const detailsElement = document.getElementById('product-details');
    if (detailsElement) {
        detailsElement.style.display = 'none';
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
 * Initializes the product page
 */
async function initProductPage() {
    Logger.info('Initializing Product Page...');
    
    try {
        // Get product data
        const product = await getProductData();
        
        if (!product) {
            Logger.error('Product not found');
            showError();
            return;
        }
        
        // Store current product
        currentProduct = product;
        
        // Render product
        renderProduct(product);
        
        // Set up tabs
        setupTabs();
        
        // Hide loading
        hideLoading();
        
        Logger.info('Product page initialized successfully');
        
    } catch (error) {
        Logger.error('Failed to initialize product page', error);
        showError();
    }
}

// ==================== APP START ====================
// Initialize page when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProductPage);
} else {
    initProductPage();
}

// Log page info
Logger.info('Product Page Script Loaded', {
    version: '1.0.0',
    timestamp: new Date().toISOString()
});

