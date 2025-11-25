/**
 * Notifications System
 * Manages user subscriptions and product notifications
 */

// ==================== STORAGE KEYS ====================
const NOTIFICATIONS_STORAGE = {
    SUBSCRIPTIONS: 'nespresso_subscriptions',
    LAST_NOTIFIED: 'nespresso_last_notified'
};

// ==================== SUBSCRIPTION MANAGEMENT ====================
class NotificationManager {
    constructor() {
        this.subscriptions = this.loadSubscriptions();
    }

    /**
     * Load subscriptions from localStorage
     */
    loadSubscriptions() {
        try {
            const data = localStorage.getItem(NOTIFICATIONS_STORAGE.SUBSCRIPTIONS);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Failed to load subscriptions', error);
            return [];
        }
    }

    /**
     * Save subscriptions to localStorage
     */
    saveSubscriptions() {
        try {
            localStorage.setItem(NOTIFICATIONS_STORAGE.SUBSCRIPTIONS, JSON.stringify(this.subscriptions));
        } catch (error) {
            console.error('Failed to save subscriptions', error);
        }
    }

    /**
     * Add new subscription
     */
    addSubscription(name, email, filters) {
        const subscription = {
            id: Date.now().toString(),
            name: name,
            email: email,
            filters: filters,
            createdAt: Date.now(),
            enabled: true
        };
        
        this.subscriptions.push(subscription);
        this.saveSubscriptions();
        return subscription;
    }

    /**
     * Remove subscription
     */
    removeSubscription(id) {
        this.subscriptions = this.subscriptions.filter(sub => sub.id !== id);
        this.saveSubscriptions();
    }

    /**
     * Toggle subscription enabled/disabled
     */
    toggleSubscription(id) {
        const sub = this.subscriptions.find(s => s.id === id);
        if (sub) {
            sub.enabled = !sub.enabled;
            this.saveSubscriptions();
        }
    }

    /**
     * Update subscription
     */
    updateSubscription(id, updates) {
        const sub = this.subscriptions.find(s => s.id === id);
        if (sub) {
            Object.assign(sub, updates);
            this.saveSubscriptions();
        }
    }

    /**
     * Get all subscriptions
     */
    getAllSubscriptions() {
        return this.subscriptions;
    }

    /**
     * Check for new products matching subscriptions
     */
    checkNewProducts(products) {
        const notifications = [];
        
        this.subscriptions.forEach(sub => {
            if (!sub.enabled) return;
            
            const matchingProducts = this.filterProductsBySubscription(products, sub.filters);
            
            if (matchingProducts.length > 0) {
                notifications.push({
                    subscription: sub,
                    products: matchingProducts,
                    type: 'new'
                });
            }
        });
        
        return notifications;
    }
    
    /**
     * Check for products that went out of stock
     */
    checkStockChanges(products) {
        const notifications = [];
        
        // Get products that recently became unavailable
        const unavailableProducts = products.filter(p => p.recentlyUnavailable === true);
        
        if (unavailableProducts.length === 0) {
            return notifications;
        }
        
        this.subscriptions.forEach(sub => {
            if (!sub.enabled) return;
            
            const matchingProducts = this.filterProductsBySubscription(unavailableProducts, sub.filters, true);
            
            if (matchingProducts.length > 0) {
                notifications.push({
                    subscription: sub,
                    products: matchingProducts,
                    type: 'stock_change'
                });
            }
        });
        
        return notifications;
    }

    /**
     * Filter products by subscription filters
     */
    filterProductsBySubscription(products, filters, skipNewCheck = false) {
        return products.filter(product => {
            // Check if new (unless we're checking stock changes)
            if (!skipNewCheck && !product.isNew && !product.recentlyUnavailable) return false;
            
            // Check stock filter
            if (filters.stockFilter === 'in-stock' && !product.points_product_status) return false;
            if (filters.stockFilter === 'out-of-stock' && product.points_product_status) return false;
            
            // Check category
            if (filters.category && filters.category !== 'all' && product.categoryId !== filters.category) {
                return false;
            }
            
            // Check points range
            const points = parseInt(product.points_value) || 0;
            if (filters.pointsMin && points < filters.pointsMin) return false;
            if (filters.pointsMax && points > filters.pointsMax) return false;
            
            return true;
        });
    }

    /**
     * Generate notification HTML for new products and stock changes
     */
    generateNotificationHTML(notifications) {
        if (notifications.length === 0) return null;
        
        const hasNew = notifications.some(n => n.type === 'new');
        const hasStockChanges = notifications.some(n => n.type === 'stock_change');
        
        const title = hasNew && hasStockChanges ? 'עדכונים בקטלוג נספרסו' : 
                     hasStockChanges ? 'שינויים במלאי - קטלוג נספרסו' :
                     'מוצרים חדשים - קטלוג נספרסו';
        
        let html = `
            <!DOCTYPE html>
            <html dir="rtl" lang="he">
            <head>
                <meta charset="UTF-8">
                <title>${title}</title>
                <style>
                    body { font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; direction: rtl; }
                    .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; }
                    h1 { color: #8b6f47; border-bottom: 3px solid #b8986e; padding-bottom: 10px; }
                    h2 { color: #2c2c2c; margin-top: 30px; }
                    .product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
                    .product-card { border: 1px solid #e5e5e5; border-radius: 8px; padding: 15px; text-align: center; background: #fafafa; }
                    .product-card img { width: 100%; height: 150px; object-fit: contain; margin-bottom: 10px; }
                    .product-name { font-weight: bold; color: #2c2c2c; margin-bottom: 5px; font-size: 14px; }
                    .product-points { color: #8b6f47; font-size: 18px; font-weight: bold; }
                    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; margin: 5px 2px; }
                    .badge-new { background: #ff9800; color: white; }
                    .badge-stock { background: #4caf50; color: white; }
                    .badge-out { background: #f44336; color: white; }
                    .badge-unavailable { background: #ff9800; color: white; }
                    .summary { background: #f0f0f0; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
                    .footer { margin-top: 30px; text-align: center; color: #666; font-size: 12px; border-top: 1px solid #ddd; padding-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>${title}</h1>
                    <div class="summary">
                        <strong>תאריך עדכון:</strong> ${new Date().toLocaleDateString('he-IL')} בשעה ${new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                    </div>
        `;
        
        notifications.forEach(notif => {
            const sub = notif.subscription;
            const products = notif.products;
            const isStockChange = notif.type === 'stock_change';
            
            const emoji = isStockChange ? '⚠️' : '📬';
            const message = isStockChange ? 'מוצרים שירדו מהמלאי' : 'מוצרים חדשים שנמצאו';
            
            html += `
                <h2>${emoji} התראה עבור: ${sub.name}</h2>
                <p><strong>סה"כ ${message}:</strong> ${products.length}</p>
                <div class="product-grid">
            `;
            
            products.forEach(product => {
                const imageUrl = product.image.startsWith('http') 
                    ? product.image 
                    : `https://www.nespresso.com/il/he/media/catalog/product${product.image}`;
                
                const inStock = product.points_product_status === true;
                const points = parseInt(product.points_value) || 0;
                
                html += `
                    <div class="product-card">
                        <img src="${imageUrl}" alt="${product.display_name || 'מוצר'}">
                        <div class="product-name">${product.display_name || 'מוצר ללא שם'}</div>
                        <div>
                            ${product.isNew ? '<span class="badge badge-new">חדש</span>' : ''}
                            ${product.recentlyUnavailable ? '<span class="badge badge-unavailable">ירד מהמלאי</span>' : ''}
                            <span class="badge ${inStock ? 'badge-stock' : 'badge-out'}">${inStock ? 'במלאי' : 'אזל'}</span>
                        </div>
                        <div class="product-points">${points.toLocaleString('he-IL')} נקודות</div>
                    </div>
                `;
            });
            
            html += `</div>`;
        });
        
        html += `
                    <div class="footer">
                        <p>דוח זה נוצר אוטומטית מקטלוג נקודות נספרסו</p>
                        <p>לצפייה בקטלוג המלא: <a href="http://localhost:8000">http://localhost:8000</a></p>
                    </div>
                </div>
            </body>
            </html>
        `;
        
        return html;
    }
}

// ==================== GLOBAL INSTANCE ====================
const notificationManager = new NotificationManager();

