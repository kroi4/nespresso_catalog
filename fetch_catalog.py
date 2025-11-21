"""
Nespresso Catalog Data Fetcher
Fetches catalog data from Nespresso API
"""
import requests
import json
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

def fetch_catalog():
    """
    Fetches the Nespresso catalog from the API
    Returns: dict with catalog data or None if failed
    """
    url = 'https://www.nespresso.com/il/he/customer/account/getPointsCatalog'
    
    headers = {
        'accept': 'application/json, text/plain, */*',
        'accept-language': 'he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7',
        'dnt': '1',
        'priority': 'u=1, i',
        'referer': 'https://www.nespresso.com/il/he/nespresso-and-you/points-catalog',
        'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
        'x-requested-with': 'XMLHttpRequest'
    }
    
    cookies = {
        'nesmem': 'Aa5bgzt1jdzQyt9%2FTCQIuyroOKcG9VcJubUjvvELa6yuHWupkD%2B2DDj0yxPgl1IF',
        'dcbh': '%22AYN_IL%22',
        'PHPSESSID': 'j4kmc2np2odv9gjjlsg7rlvbgg'
    }
    
    try:
        logger.info("Fetching catalog data from Nespresso API...")
        response = requests.get(url, headers=headers, cookies=cookies, timeout=30)
        response.raise_for_status()
        
        data = response.json()
        logger.info(f"Successfully fetched catalog data. Status code: {response.status_code}")
        
        # Save to file
        with open('catalog_data.json', 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        logger.info("Data saved to catalog_data.json")
        
        return data
        
    except requests.exceptions.RequestException as e:
        logger.error(f"Failed to fetch catalog data: {e}")
        return None
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse JSON response: {e}")
        return None
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        return None

if __name__ == "__main__":
    data = fetch_catalog()
    if data:
        logger.info("Catalog fetch completed successfully")
        # Print a summary
        if isinstance(data, dict):
            logger.info(f"Data keys: {list(data.keys())}")
    else:
        logger.error("Failed to fetch catalog")

