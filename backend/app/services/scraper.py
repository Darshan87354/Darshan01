import requests
import urllib.parse
import re
from bs4 import BeautifulSoup
from typing import Dict, Any, List
from .ssrf_validator import validate_url_for_ssrf

MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_REDIRECTS = 3
CONNECT_TIMEOUT = 5
READ_TIMEOUT = 8

# Realistic browser headers to prevent anti-bot blocking on e-commerce sites (e.g. Flipkart M429)
BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8",
    "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"Windows"',
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
}

class ScraperError(Exception):
    pass

def fetch_and_extract_webpage(url: str) -> Dict[str, Any]:
    """
    Safely fetches a webpage with strict SSRF defense, redirect re-validation,
    timeouts, and payload size bounds. Extracts sanitized DOM text and elements.
    """
    current_url = url
    redirect_count = 0
    session = requests.Session()
    final_response = None

    while redirect_count <= MAX_REDIRECTS:
        # 1. SSRF check before connection
        is_safe, reason, _ = validate_url_for_ssrf(current_url)
        if not is_safe:
            raise ScraperError(f"Security validation blocked destination: {reason}")

        try:
            resp = session.get(
                current_url,
                headers=BROWSER_HEADERS,
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT),
                stream=True,
                allow_redirects=False,
                verify=True
            )
        except requests.exceptions.SSLError as e:
            raise ScraperError(f"SSL/TLS validation failed for target: {str(e)}")
        except requests.exceptions.Timeout:
            raise ScraperError("Connection to target website timed out")
        except requests.exceptions.RequestException as e:
            raise ScraperError(f"Network request error: {str(e)}")

        # Check for HTTP redirect
        if resp.status_code in (301, 302, 303, 307, 308):
            redirect_count += 1
            if redirect_count > MAX_REDIRECTS:
                raise ScraperError(f"Too many redirects (exceeded limit of {MAX_REDIRECTS})")

            location = resp.headers.get("Location")
            if not location:
                raise ScraperError("Target returned redirect status without Location header")

            # Resolve relative redirect URLs safely
            current_url = urllib.parse.urljoin(current_url, location)
            continue

        final_response = resp
        break

    if not final_response:
        raise ScraperError("Failed to obtain a valid response from target website")

    content_type = final_response.headers.get("Content-Type", "").lower()
    if not any(t in content_type for t in ["text/html", "application/xhtml", "text/plain"]):
        raise ScraperError(f"Unsupported content type '{content_type}'. Only HTML pages can be scanned.")

    # Stream download with strict byte ceiling
    downloaded_chunks = []
    total_bytes = 0

    for chunk in final_response.iter_content(chunk_size=16384):
        total_bytes += len(chunk)
        if total_bytes > MAX_DOWNLOAD_BYTES:
            raise ScraperError(f"Target page size exceeds the security limit ({MAX_DOWNLOAD_BYTES // (1024 * 1024)} MB)")
        downloaded_chunks.append(chunk)

    raw_html = b"".join(downloaded_chunks).decode(final_response.encoding or "utf-8", errors="replace")

    return parse_page_content(raw_html, source_url=current_url)


def parse_page_content(html_content: str, source_url: str = "") -> Dict[str, Any]:
    """
    Parses HTML content into rich structured e-commerce structures:
    - Product title, pricing, MRP, discounts
    - Stock scarcity notices
    - Countdown timers
    - Customer reviews
    - Fee breakdowns
    - Location metadata for each extracted item
    """
    soup = BeautifulSoup(html_content, "html.parser")

    # Extract title
    title = soup.title.string.strip() if soup.title and soup.title.string else "Untitled Page"

    # Clean script/style/iframe tags
    for tag in soup(["script", "style", "noscript", "iframe", "svg", "canvas"]):
        tag.decompose()

    # 1. Product Price Extraction & Misleading Discount Analysis
    pricing_data = {
        "selling_price": None,
        "mrp": None,
        "discount_percent": None,
        "currency": "₹",
        "price_text": "",
        "mrp_text": "",
        "raw_matches": []
    }

    # Find strike-through or original MRP elements (<del>, <s>, .strike, .mrp)
    mrp_elements = soup.find_all(["del", "s", "strike"]) + soup.select("[class*='mrp'], [class*='strike'], [class*='original-price'], [class*='was-price']")
    for el in mrp_elements:
        mrp_txt = el.get_text(strip=True)
        num_match = re.search(r"(?:₹|rs\.?|inr|\$)?\s*([\d,]+)", mrp_txt, re.IGNORECASE)
        if num_match:
            try:
                val = float(num_match.group(1).replace(",", ""))
                if val > 0:
                    pricing_data["mrp"] = val
                    pricing_data["mrp_text"] = mrp_txt
                    break
            except ValueError:
                pass

    # Find selling price
    price_elements = soup.select("[class*='price'], [class*='final-price'], [class*='selling-price'], [id*='price']")
    for el in price_elements:
        p_txt = el.get_text(strip=True)
        # Avoid picking the MRP again
        if el in mrp_elements:
            continue
        p_match = re.search(r"(?:₹|rs\.?|inr|\$)\s*([\d,]+)", p_txt, re.IGNORECASE)
        if p_match:
            try:
                val = float(p_match.group(1).replace(",", ""))
                if val > 0:
                    pricing_data["selling_price"] = val
                    pricing_data["price_text"] = p_txt
                    break
            except ValueError:
                pass

    # Fallback to regex across page if not found in specific classes
    full_raw_text = soup.get_text(separator=" ", strip=True)
    if not pricing_data["selling_price"]:
        price_matches = re.findall(r"(?:₹|rs\.?)\s*([\d,]+)", full_raw_text, re.IGNORECASE)
        if price_matches:
            try:
                nums = [float(p.replace(",", "")) for p in price_matches if float(p.replace(",", "")) > 10]
                if nums:
                    pricing_data["selling_price"] = nums[0]
                    pricing_data["price_text"] = f"₹{int(nums[0]):,}"
                    if len(nums) > 1 and nums[1] > nums[0]:
                        pricing_data["mrp"] = nums[1]
                        pricing_data["mrp_text"] = f"₹{int(nums[1]):,}"
            except Exception:
                pass

    # Compute discount %
    if pricing_data["mrp"] and pricing_data["selling_price"] and pricing_data["mrp"] > pricing_data["selling_price"]:
        computed_pct = int(round(((pricing_data["mrp"] - pricing_data["selling_price"]) / pricing_data["mrp"]) * 100))
        pricing_data["discount_percent"] = computed_pct
    else:
        # Check if discount text exists on page (e.g., "75% off")
        pct_match = re.search(r"(\d+)%\s*(?:off|discount|save)", full_raw_text, re.IGNORECASE)
        if pct_match:
            pricing_data["discount_percent"] = int(pct_match.group(1))

    # 2. Fake Stock & Scarcity Elements
    stock_elements = []
    stock_patterns = [
        r"only\s+\d+\s+(?:left|remaining|in\s+stock)",
        r"hurry[,\s]+(?:almost|running)\s+out",
        r"few\s+left\s+in\s+stock",
        r"selling\s+fast",
        r"almost\s+sold\s+out",
        r"\d+\s+(?:people|users|shoppers)\s+(?:viewing|looking|bought)",
    ]
    for seg in soup.find_all(["p", "span", "div", "h3", "h4", "b"]):
        txt = seg.get_text(strip=True)
        if any(re.search(pat, txt, re.IGNORECASE) for pat in stock_patterns) and len(txt) < 150:
            stock_elements.append({
                "text": txt,
                "location": "Product Buy Box / Stock Availability",
                "tag": seg.name
            })

    # 3. Countdown Timers
    timer_elements = []
    timer_nodes = soup.select("[class*='timer'], [id*='timer'], [class*='countdown'], [id*='countdown'], [class*='deal-end']")
    for node in timer_nodes:
        txt = node.get_text(strip=True)
        if txt and len(txt) < 100:
            timer_elements.append({
                "text": txt,
                "location": "Header / Urgency Deal Banner",
                "selector": f"{node.name}.{' '.join(node.get('class', []))}"
            })
    if not timer_elements:
        # Check text patterns for timer
        timer_text_match = re.search(r"(?:deal\s+expires|offer\s+ends|ends\s+in)\s*[:\s]*(\d+\s*(?:hrs?|mins?|secs?|\d{1,2}:\d{2}))", full_raw_text, re.IGNORECASE)
        if timer_text_match:
            timer_elements.append({
                "text": timer_text_match.group(0),
                "location": "Promotional Urgency Banner",
                "selector": "deal_countdown_text"
            })

    # 4. Customer Reviews Extraction
    review_snippets = []
    review_nodes = soup.select("[class*='review'], [class*='comment'], [class*='feedback'], [class*='testimonial']")
    for r_node in review_nodes[:15]:
        r_text = r_node.get_text(separator=" ", strip=True)
        if r_text and 15 <= len(r_text) <= 300:
            review_snippets.append(r_text)

    # 5. Interactive Elements & CTAs
    interactive_elements = []
    for btn in soup.find_all(["button", "a", "input"]):
        text = btn.get_text(separator=" ", strip=True)
        btn_type = btn.get("type", "")
        btn_val = btn.get("value", "")
        combined = f"{text} {btn_val}".strip()

        # Privacy guard
        if btn_type == "password" or "cc-" in btn.get("name", "").lower():
            continue

        if combined and len(combined) <= 250:
            interactive_elements.append({
                "tag": btn.name,
                "text": combined,
                "classes": " ".join(btn.get("class", [])) if isinstance(btn.get("class"), list) else btn.get("class", ""),
                "id": btn.get("id", ""),
                "location": "Interactive Checkout / Buttons"
            })

    # 6. Visible Text Segments with Location Classification
    text_segments = []
    for elem in soup.find_all(["h1", "h2", "h3", "h4", "p", "span", "div", "li", "label"]):
        txt = elem.get_text(separator=" ", strip=True)
        if txt and 10 <= len(txt) <= 450 and not any(s["text"] == txt for s in text_segments):
            # Classify general DOM location
            parent_classes = " ".join(elem.find_parent().get("class", [])) if elem.find_parent() and isinstance(elem.find_parent().get("class"), list) else ""
            location = "Main Webpage Content"
            if any(k in parent_classes.lower() for k in ["price", "cost", "offer", "discount"]):
                location = "Price & Offer Box"
            elif any(k in parent_classes.lower() for k in ["cart", "buy", "cta", "checkout", "action"]):
                location = "Cart / Buy Actions"
            elif any(k in parent_classes.lower() for k in ["review", "rating", "feedback"]):
                location = "Customer Reviews Section"
            elif any(k in parent_classes.lower() for k in ["header", "nav", "banner"]):
                location = "Navigation Header"
            elif any(k in parent_classes.lower() for k in ["footer", "bottom"]):
                location = "Page Footer"

            text_segments.append({
                "text": txt,
                "location": location,
                "tag": elem.name
            })

    return {
        "title": title,
        "full_text": full_raw_text,
        "pricing_data": pricing_data,
        "stock_elements": stock_elements[:10],
        "timer_elements": timer_elements[:5],
        "review_snippets": review_snippets[:12],
        "text_segments": [s["text"] for s in text_segments[:250]],
        "located_segments": text_segments[:250],
        "interactive_elements": interactive_elements[:150],
        "source_url": source_url,
    }
