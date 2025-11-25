"""
Nespresso Catalog - Email Notification Sender
Optional script to send email notifications about new products and stock changes

Setup:
1. Install: pip install python-dotenv
2. Create .env file with your Gmail App Password (see .env.example)
3. Run manually or schedule with Task Scheduler (Windows) / cron (Linux)

Usage:
    python send_email_notifications.py
    
Gmail App Password Setup:
1. Enable 2-Step Verification on your Google Account
2. Go to: https://myaccount.google.com/apppasswords
3. Generate an App Password for "Mail"
4. Copy the 16-character password and add to .env file
"""

import smtplib
import json
import logging
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# ==================== CONFIGURATION ====================
EMAIL_CONFIG = {
    'smtp_server': os.getenv('SMTP_SERVER', 'smtp.gmail.com'),
    'smtp_port': int(os.getenv('SMTP_PORT', '587')),
    'sender_email': os.getenv('SENDER_EMAIL', ''),
    'sender_password': os.getenv('SENDER_PASSWORD', ''),
    'sender_name': os.getenv('SENDER_NAME', 'קטלוג נספרסו')
}

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# ==================== HELPER FUNCTIONS ====================
def load_json(filename):
    """Load JSON file"""
    try:
        with open(filename, 'r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        logging.error(f"File not found: {filename}")
        return None
    except json.JSONDecodeError as e:
        logging.error(f"Error decoding JSON: {e}")
        return None

def get_new_products():
    """Get list of new products from catalog"""
    catalog_data = load_json('catalog_data.json')
    if not catalog_data:
        return []
    
    # Flatten products
    all_products = []
    for category in catalog_data:
        if 'products' in category and isinstance(category['products'], list):
            for product in category['products']:
                product['categoryName'] = category.get('catName', 'אביזרים')
                all_products.append(product)
    
    # Load previous products to detect new ones
    previous_products = load_json('previous_products.json') or []
    previous_skus = {p['sku'] for p in previous_products}
    
    # Find new products
    new_products = [p for p in all_products if p['sku'] not in previous_skus]
    
    # Save current products for next run
    with open('previous_products.json', 'w', encoding='utf-8') as f:
        json.dump(all_products, f, ensure_ascii=False, indent=2)
    
    return new_products

def filter_products_by_subscription(products, filters):
    """Filter products by subscription filters"""
    filtered = []
    
    for product in products:
        # Check stock
        stock_filter = filters.get('stockFilter', 'all')
        if stock_filter == 'in-stock' and not product.get('points_product_status'):
            continue
        if stock_filter == 'out-of-stock' and product.get('points_product_status'):
            continue
        
        # Check points range
        points = int(product.get('points_value', 0))
        points_min = filters.get('pointsMin', 0)
        points_max = filters.get('pointsMax')
        
        if points_min and points < points_min:
            continue
        if points_max and points > points_max:
            continue
        
        filtered.append(product)
    
    return filtered

def generate_email_html(subscription, products, notification_type='new'):
    """Generate HTML email content for new products or stock changes"""
    is_stock_change = notification_type == 'stock_change'
    emoji = '⚠️' if is_stock_change else '🆕'
    title = 'שינויים במלאי' if is_stock_change else 'מוצרים חדשים'
    message = 'מוצרים שירדו מהמלאי' if is_stock_change else 'מוצרים חדשים שמתאימים להעדפות שלך'
    
    html = f"""
    <!DOCTYPE html>
    <html dir="rtl" lang="he">
    <head>
        <meta charset="UTF-8">
        <style>
            body {{ font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; direction: rtl; }}
            .container {{ max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; }}
            h1 {{ color: #8b6f47; border-bottom: 3px solid #b8986e; padding-bottom: 10px; }}
            .product-card {{ border: 1px solid #e5e5e5; border-radius: 8px; padding: 15px; margin: 15px 0; }}
            .product-name {{ font-weight: bold; color: #2c2c2c; margin-bottom: 5px; }}
            .product-points {{ color: #8b6f47; font-size: 18px; font-weight: bold; }}
            .badge {{ display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; margin: 5px 2px; }}
            .badge-new {{ background: #ff9800; color: white; }}
            .badge-stock {{ background: #4caf50; color: white; }}
            .badge-unavailable {{ background: #ff9800; color: white; }}
            .footer {{ margin-top: 30px; text-align: center; color: #666; font-size: 12px; }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>{emoji} {title} בקטלוג נספרסו</h1>
            <p><strong>שלום {subscription['name']},</strong></p>
            <p>נמצאו <strong>{len(products)}</strong> {message}!</p>
    """
    
    for product in products:
        in_stock = product.get('points_product_status', False)
        points = int(product.get('points_value', 0))
        name = product.get('display_name', 'מוצר')
        is_new = product.get('isNew', False)
        recently_unavailable = product.get('recentlyUnavailable', False)
        
        html += f"""
            <div class="product-card">
                <div class="product-name">{name}</div>
                <div>
                    {f'<span class="badge badge-new">חדש</span>' if is_new else ''}
                    {f'<span class="badge badge-unavailable">ירד מהמלאי</span>' if recently_unavailable else ''}
                    <span class="badge {'badge-stock' if in_stock else ''}" style="background: {'#4caf50' if in_stock else '#f44336'};">
                        {'במלאי' if in_stock else 'אזל מהמלאי'}
                    </span>
                </div>
                <div class="product-points">{points:,} נקודות</div>
            </div>
        """
    
    html += f"""
            <div class="footer">
                <p>דוח זה נשלח אוטומטית מקטלוג נקודות נספרסו</p>
                <p>תאריך: {datetime.now().strftime('%d/%m/%Y %H:%M')}</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    return html

def send_email(to_email, subject, html_content):
    """Send email via SMTP"""
    try:
        msg = MIMEMultipart('alternative')
        msg['From'] = f"{EMAIL_CONFIG['sender_name']} <{EMAIL_CONFIG['sender_email']}>"
        msg['To'] = to_email
        msg['Subject'] = subject
        
        html_part = MIMEText(html_content, 'html', 'utf-8')
        msg.attach(html_part)
        
        with smtplib.SMTP(EMAIL_CONFIG['smtp_server'], EMAIL_CONFIG['smtp_port']) as server:
            server.starttls()
            server.login(EMAIL_CONFIG['sender_email'], EMAIL_CONFIG['sender_password'])
            server.send_message(msg)
        
        logging.info(f"Email sent successfully to {to_email}")
        return True
        
    except Exception as e:
        logging.error(f"Failed to send email to {to_email}: {e}")
        return False

# ==================== MAIN ====================
def main():
    logging.info("Starting email notification check...")
    
    # Check if configured
    if not EMAIL_CONFIG['sender_email'] or not EMAIL_CONFIG['sender_password']:
        logging.error("Email not configured!")
        logging.info("Please create a .env file with your Gmail App Password")
        logging.info("See .env.example for the required format")
        return
    
    # Get new products
    new_products = get_new_products()
    
    if not new_products:
        logging.info("No new products found")
        return
    
    logging.info(f"Found {len(new_products)} new products")
    
    # Load subscriptions from browser localStorage (you'll need to export this)
    # For now, use a manual JSON file
    subscriptions_file = Path('email_subscriptions.json')
    
    if not subscriptions_file.exists():
        logging.warning("No subscriptions file found. Create email_subscriptions.json")
        logging.info("Example format:")
        example = [
            {
                "name": "John Doe",
                "email": "john@example.com",
                "filters": {
                    "stockFilter": "in-stock",
                    "pointsMin": 100,
                    "pointsMax": 1000
                }
            }
        ]
        print(json.dumps(example, indent=2, ensure_ascii=False))
        return
    
    subscriptions = load_json('email_subscriptions.json')
    if not subscriptions:
        logging.error("Failed to load subscriptions")
        return
    
    # Process each subscription
    for sub in subscriptions:
        if not sub.get('email'):
            continue
        
        # Filter products by subscription
        filtered_products = filter_products_by_subscription(new_products, sub.get('filters', {}))
        
        if not filtered_products:
            logging.info(f"No matching products for {sub['name']}")
            continue
        
        # Generate and send email
        html = generate_email_html(sub, filtered_products, 'new')
        subject = f"🆕 {len(filtered_products)} מוצרים חדשים בקטלוג נספרסו"
        
        send_email(sub['email'], subject, html)
    
    # Check for stock changes
    logging.info("Checking for stock changes...")
    unavailable_products = [p for p in new_products if p.get('recentlyUnavailable', False)]
    
    if unavailable_products:
        logging.info(f"Found {len(unavailable_products)} products that went out of stock")
        
        for sub in subscriptions:
            if not sub.get('email'):
                continue
            
            filtered_products = filter_products_by_subscription(unavailable_products, sub.get('filters', {}))
            
            if not filtered_products:
                continue
            
            html = generate_email_html(sub, filtered_products, 'stock_change')
            subject = f"⚠️ {len(filtered_products)} מוצרים ירדו מהמלאי - נספרסו"
            
            send_email(sub['email'], subject, html)
    
    logging.info("Email notification check completed")

if __name__ == "__main__":
    main()

