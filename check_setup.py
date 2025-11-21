"""
Setup Validation Script
Checks if all required files exist and are valid
"""
import os
import json
import sys

def check_file(filename, required=True):
    """Check if a file exists"""
    exists = os.path.exists(filename)
    status = "✓" if exists else "✗"
    
    if exists:
        size = os.path.getsize(filename)
        size_str = f"{size:,} bytes"
        print(f"{status} {filename} ({size_str})")
    else:
        print(f"{status} {filename} - NOT FOUND")
        if required:
            return False
    
    return True

def validate_catalog_data():
    """Validate catalog data JSON"""
    try:
        with open('catalog_data.json', 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        if not isinstance(data, list):
            print("✗ catalog_data.json - Invalid format (not a list)")
            return False
        
        categories = len(data)
        products = sum(len(cat.get('products', [])) for cat in data)
        
        print(f"✓ catalog_data.json - Valid ({categories} categories, {products} products)")
        return True
        
    except json.JSONDecodeError as e:
        print(f"✗ catalog_data.json - Invalid JSON: {e}")
        return False
    except Exception as e:
        print(f"✗ catalog_data.json - Error: {e}")
        return False

def main():
    """Main validation function"""
    print("=" * 60)
    print("🔍 Nespresso Catalog - Setup Validation")
    print("=" * 60)
    print()
    
    all_valid = True
    
    # Required files
    print("📄 Checking required files:")
    print("-" * 40)
    
    required_files = [
        'index.html',
        'product.html',
        'styles.css',
        'product-styles.css',
        'script.js',
        'product-script.js',
        'catalog_data.json'
    ]
    
    for file in required_files:
        if not check_file(file, required=True):
            all_valid = False
    
    print()
    
    # Optional files
    print("📋 Checking optional files:")
    print("-" * 40)
    
    optional_files = [
        'README.md',
        'QUICK_START.md',
        'requirements.txt',
        'fetch_catalog.py',
        '.gitignore'
    ]
    
    for file in optional_files:
        check_file(file, required=False)
    
    print()
    
    # Validate catalog data
    print("🔬 Validating catalog data:")
    print("-" * 40)
    
    if os.path.exists('catalog_data.json'):
        if not validate_catalog_data():
            all_valid = False
    else:
        print("⚠️  catalog_data.json not found!")
        print("   Run: python fetch_catalog.py")
        all_valid = False
    
    print()
    print("=" * 60)
    
    if all_valid:
        print("✅ All checks passed! You're ready to go!")
        print()
        print("To start the website, run:")
        print("   python -m http.server 8000")
        print()
        print("Then open: http://localhost:8000")
        return 0
    else:
        print("❌ Some checks failed. Please fix the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())

