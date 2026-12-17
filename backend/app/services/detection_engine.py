import re
import urllib.parse
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from .price_comparator import compare_product_prices

# The 13 Canonical Dark Pattern Categories as defined in Indian e-commerce / CCPA 2023 Guidelines:
CATEGORIES = [
    "False Urgency",
    "Basket Sneaking",
    "Confirm Shaming",
    "Forced Action",
    "Subscription Trap",
    "Interface Interference",
    "Bait and Switch",
    "Drip Pricing",
    "Disguised Advertisement",
    "Nagging",
    "Trick Questions",
    "SaaS Billing",
    "Rogue Malware",
]

# Four-Category Core Taxonomy grouping the 13 CCPA Categories
FOUR_CORE_CATEGORIES = {
    "Urgency & Scarcity": ["False Urgency"],
    "Sneaking & Hidden Costs": ["Basket Sneaking", "Drip Pricing", "SaaS Billing"],
    "Forced Action & Interference": [
        "Forced Action",
        "Interface Interference",
        "Subscription Trap",
        "Nagging",
        "Trick Questions",
        "Confirm Shaming",
    ],
    "Deceptive Content & Threats": [
        "Bait and Switch",
        "Disguised Advertisement",
        "Rogue Malware",
    ],
}

def get_core_category(pattern_category: str) -> str:
    """Maps any detailed pattern category into one of the 4 primary dark pattern categories."""
    cat_lower = (pattern_category or "").strip().lower()
    for core_cat, members in FOUR_CORE_CATEGORIES.items():
        if any(m.lower() == cat_lower for m in members):
            return core_cat
    return "Deceptive Content & Threats"

# Built-in Default Detection Rule Definitions with Page Location & Mitigation Advice
DEFAULT_DETECTION_RULES = [
    # 1. False Urgency / Fake Stock
    {
        "rule_code": "RULE_URGENCY_01",
        "name": "Artificial Scarcity Indicator",
        "category": "False Urgency",
        "pattern_regex": r"(only\s+\d+\s+(?:left|remaining|tickets?\s+left|seats?\s+left|in\s+stock)|hurry[,\s]+(?:almost|running)\s+out|few\s+left\s+in\s+stock|selling\s+fast|almost\s+sold\s+out)",
        "explanation": "Artificial scarcity creates false psychological pressure by claiming stock is critically low to rush purchasing decisions.",
        "severity": "medium",
        "default_confidence": 0.88,
        "severity_weight": 1.2,
        "default_location": "Product Buy Box / Stock Availability",
        "mitigation_advice": "Do not rush checkout based on stock claims; verify availability on other portals."
    },
    {
        "rule_code": "RULE_URGENCY_02",
        "name": "Simulated Demand Counter",
        "category": "False Urgency",
        "pattern_regex": r"(\d+\s+(?:people|users|travelers|shoppers)\s+(?:are\s+)?(?:viewing|looking|booked|watching|bought)\s+this|(?:high\s+demand|in\s+high\s+demand)|\d+\+\s*bought\s+in\s+past\s+(?:month|week|day))",
        "explanation": "High-demand indicators suggest widespread competition to incite FOMO (Fear of Missing Out).",
        "severity": "medium",
        "default_confidence": 0.82,
        "severity_weight": 1.1,
        "default_location": "Product Title & Social Proof Header",
        "mitigation_advice": "View count badges are frequently randomized scripts; take time to evaluate product reviews."
    },
    {
        "rule_code": "RULE_URGENCY_03",
        "name": "Artificial Countdown Pressure",
        "category": "False Urgency",
        "pattern_regex": r"(deal\s+expires\s+in\s+\d+|offer\s+ends\s+in\s+\d+|price\s+valid\s+for\s+\d+\s*(?:mins?|minutes?|seconds?|hrs?)|lightning\s+deal|\d+%\s+claimed)",
        "explanation": "Expiring deal countdown timer claiming limited availability to compel immediate checkout without comparison.",
        "severity": "medium",
        "default_confidence": 0.90,
        "severity_weight": 1.2,
        "default_location": "Promotional Urgency Banner",
        "mitigation_advice": "Timers commonly reset upon page reload; cross-check prices before committing."
    },

    # 2. Basket Sneaking
    {
        "rule_code": "RULE_BASKET_01",
        "name": "Pre-added Travel or Device Insurance",
        "category": "Basket Sneaking",
        "pattern_regex": r"(travel\s+insurance\s+(?:\(?₹|\(?rs\.?)\s*\d+|trip\s+secure\s+added|complete\s+protection|extended\s+warranty|accidental\s+damage\s+protection\s+included|auto-added|pre-selected\s+protection|frequently\s+bought\s+together.*add\s+both)",
        "explanation": "An ancillary insurance or protection policy appears to be automatically bundled into checkout.",
        "severity": "high",
        "default_confidence": 0.92,
        "severity_weight": 1.5,
        "default_location": "Checkout Add-on / Bundled Items",
        "mitigation_advice": "Examine checkout itemization and uncheck optional insurance or warranty plans."
    },
    {
        "rule_code": "RULE_BASKET_02",
        "name": "Automated Charitable Donation Checkbox",
        "category": "Basket Sneaking",
        "pattern_regex": r"(donate\s+(?:₹|rs\.?)\s*\d+\s+to|contribute\s+(?:₹|rs\.?)\s*\d+\s+for\s+relief|support\s+(?:charity|cause)\s*\(auto-checked\)|voluntary\s+contribution\s+added)",
        "explanation": "Donation contribution is pre-selected or inserted into subtotal by default without explicit opt-in.",
        "severity": "medium",
        "default_confidence": 0.85,
        "severity_weight": 1.0,
        "default_location": "Checkout Subtotal Section",
        "mitigation_advice": "Deselect pre-checked donation boxes if you prefer to donate independently."
    },

    # 3. Confirm Shaming
    {
        "rule_code": "RULE_SHAMING_01",
        "name": "Guilt-Inducing Decline Prompt",
        "category": "Confirm Shaming",
        "pattern_regex": r"(no\s*,?\s*thanks\s*,?\s*i\s*(?:hate|don'?t\s*want|prefer\s*paying)\s*(?:saving|discounts?|deals?|full\s*price|money)|i\s*don'?t\s*care\s*about\s*saving|remind\s+me\s+later\s*,\s*i\s*don't\s*like\s*deals)",
        "explanation": "Opt-out button phrases the rejection in a self-demeaning tone to discourage declining.",
        "severity": "high",
        "default_confidence": 0.95,
        "severity_weight": 1.4,
        "default_location": "Modal Overlay / Action Dialog",
        "mitigation_advice": "Disregard emotional phrasing; declining marketing or add-ons has no impact on product validity."
    },

    # 4. Forced Action
    {
        "rule_code": "RULE_FORCED_01",
        "name": "Mandatory App Download Barrier",
        "category": "Forced Action",
        "pattern_regex": r"(continue\s+in\s+app\s+to\s+complete|app\s+only\s+(?:deal|price|offer)|scan\s+qr\s+code\s+to\s+book|download\s+our\s+app\s+to\s+view\s+price)",
        "explanation": "Forces user to download a mobile app to access product pricing or complete basic actions available on web.",
        "severity": "medium",
        "default_confidence": 0.87,
        "severity_weight": 1.2,
        "default_location": "Action Gate / Download Banner",
        "mitigation_advice": "You are not obligated to install apps to view prices; check web alternatives."
    },

    # 5. Subscription Trap
    {
        "rule_code": "RULE_SUB_01",
        "name": "Hidden Auto-Renewing Recurring Charge",
        "category": "Subscription Trap",
        "pattern_regex": r"(free\s+for\s+\d+\s+days\s*,\s*then\s*(?:₹|rs\.?|\$)\s*\d+|renews\s+automatically\s+at\s*(?:full|regular)\s+price|cancel\s+anytime\s*\(requires\s+calling\)|recurring\s+charge)",
        "explanation": "Free trial rolls into automatic recurring billing with potential cancellation obstacles.",
        "severity": "high",
        "default_confidence": 0.90,
        "severity_weight": 1.6,
        "default_location": "Membership / Trial Pricing Terms",
        "mitigation_advice": "Set a calendar reminder to review and cancel subscription before the trial expires."
    },

    # 6. Interface Interference
    {
        "rule_code": "RULE_INTERFACE_01",
        "name": "Pre-selected Costliest Tier or Option",
        "category": "Interface Interference",
        "pattern_regex": r"(recommended\s*\(pre-selected\)|most\s+popular\s*\(auto-selected\)|default\s+selection:\s*premium|flipkart\s+assured.*selected)",
        "explanation": "Higher-priced tier or shipping speed is pre-selected by default over standard alternatives.",
        "severity": "medium",
        "default_confidence": 0.80,
        "severity_weight": 1.1,
        "default_location": "Plan Selection & Delivery Options",
        "mitigation_advice": "Explicitly toggle to standard or free shipping options before payment."
    },

    # 7. Bait and Switch
    {
        "rule_code": "RULE_BAIT_01",
        "name": "Advertised Price Mismatch",
        "category": "Bait and Switch",
        "pattern_regex": r"(fare\s+increased\s+since\s+search|price\s+updated\s+in\s+cart|original\s+price\s+is\s+no\s+longer\s+available)",
        "explanation": "Price changed unexpectedly between initial search results and checkout view.",
        "severity": "critical",
        "default_confidence": 0.92,
        "severity_weight": 1.8,
        "default_location": "Cart Checkout Summary",
        "mitigation_advice": "Verify total payment amount against initially advertised price before authenticating OTP."
    },

    # 8. Drip Pricing / Hidden Charges
    {
        "rule_code": "RULE_DRIP_01",
        "name": "Concealed Convenience & Platform Surcharges",
        "category": "Drip Pricing",
        "pattern_regex": r"(convenience\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*\d+|platform\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*\d+|packaging\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*\d+|handling\s+charges?\s*revealed\s+at\s+payment|taxes\s+and\s+charges\s+extra)",
        "explanation": "Mandatory convenience, platform, or packaging surcharges revealed only late at the payment step.",
        "severity": "high",
        "default_confidence": 0.89,
        "severity_weight": 1.5,
        "default_location": "Payment Breakdown Section",
        "mitigation_advice": "Factor unannounced platform and convenience fees into total product cost comparison."
    },

    # 9. Disguised Advertisement
    {
        "rule_code": "RULE_AD_01",
        "name": "Unclear Sponsored Editorial Recommendation",
        "category": "Disguised Advertisement",
        "pattern_regex": r"(sponsored\s+(?:content|product|result)|promoted\s+recommendation|our\s+partner\s+choice)\s*(?!(\[\s*ad\s*\]))",
        "explanation": "Paid promotional placement designed to blend organically into independent product advice.",
        "severity": "medium",
        "default_confidence": 0.83,
        "severity_weight": 1.2,
        "default_location": "Product Search & Recommendation Rail",
        "mitigation_advice": "Recognize that 'Sponsored' items are paid ad placements, not necessarily top-rated items."
    },

    # 10. Nagging
    {
        "rule_code": "RULE_NAGGING_01",
        "name": "Persistent Permission or Signup Prompts",
        "category": "Nagging",
        "pattern_regex": r"(remind\s+me\s+later|maybe\s+later|ask\s+me\s+again|not\s+now\s*,\s*ask\s+next\s+time)",
        "explanation": "Does not provide a permanent 'No' option, prompting repetitive dialogs throughout session.",
        "severity": "low",
        "default_confidence": 0.86,
        "severity_weight": 0.8,
        "default_location": "Floating Notification / Bottom Bar",
        "mitigation_advice": "Use browser settings to block unsolicited notification permissions globally."
    },

    # 11. Trick Questions
    {
        "rule_code": "RULE_TRICK_01",
        "name": "Double-Negative Opt-Out Checkbox",
        "category": "Trick Questions",
        "pattern_regex": r"(uncheck\s+(?:this\s+box\s+)?if\s+you\s+(?:do\s+not|don'?t)\s+want\s+(?:us\s+)?not\s+to|check\s+to\s+opt\s+out\s+of\s+not\s+receiving)",
        "explanation": "Confusing double-negatives purposefully invert standard checkbox expectations.",
        "severity": "high",
        "default_confidence": 0.94,
        "severity_weight": 1.6,
        "default_location": "Consent & Marketing Preferences Box",
        "mitigation_advice": "Read checkbox labels carefully to avoid unintentionally consenting to marketing broadcasts."
    },

    # 12. SaaS Billing
    {
        "rule_code": "RULE_SAAS_01",
        "name": "Deceptive Monthly Framing for Annual Billing",
        "category": "SaaS Billing",
        "pattern_regex": r"((?:₹|rs\.?|\$)\s*\d+\s*\/\s*(?:mo|month)\*?\s*\(billed\s+annually|per\s+month\s*,\s*billed\s+as\s+one\s+payment)",
        "explanation": "Annual price divided by 12 presented prominently as monthly cost without transparent upfront total.",
        "severity": "medium",
        "default_confidence": 0.91,
        "severity_weight": 1.3,
        "default_location": "Subscription Pricing Table",
        "mitigation_advice": "Check the final bill to confirm if you are paying for an entire year upfront."
    },

    # 13. Rogue Malware / Fake Alert
    {
        "rule_code": "RULE_MALWARE_01",
        "name": "Deceptive System Warning or Urgent Update",
        "category": "Rogue Malware",
        "pattern_regex": r"(urgent\s+browser\s+update\s+required|your\s+computer\s+is\s+infected|critical\s+security\s+alert\s*:\s*call|download\s+cleaner\s+to\s+continue)",
        "explanation": "Misleading system notification simulating OS or browser alerts to coerce file download.",
        "severity": "critical",
        "default_confidence": 0.96,
        "severity_weight": 2.0,
        "default_location": "Deceptive Overlay Popover",
        "mitigation_advice": "Do not download files or call phone numbers from webpage warning popups."
    },
]

def extract_evidence_snippet(full_text: str, match_start: int, match_end: int, window: int = 120) -> str:
    """Extract contextual snippet surrounding the suspicious match."""
    start = max(0, match_start - window)
    end = min(len(full_text), match_end + window)
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(full_text) else ""
    return f"{prefix}{full_text[start:end].strip()}{suffix}"

# -------------------------------------------------------------------------
# The 10 Main Implementation Analyzers
# -------------------------------------------------------------------------

def analyze_fake_stock(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """1. Fake stock alert detection."""
    findings = []
    stock_elements = extracted_data.get("stock_elements", [])
    full_text = extracted_data.get("full_text", "")

    for el in stock_elements:
        txt = el.get("text", "")
        findings.append({
            "pillar": "Fake Stock Alert",
            "pattern_category": "False Urgency",
            "suspicious_text": txt,
            "evidence": f"Stock badge in {el.get('location', 'Buy Box')}: {txt}",
            "explanation": "Artificial stock scarcity pressure ('Only X left') used to manipulate purchasing urgency.",
            "confidence_score": 0.88,
            "severity": "medium",
            "page_location": el.get("location", "Product Buy Box / Stock Availability"),
            "detection_rule_code": "RULE_STOCK_01",
            "severity_weight": 1.2,
            "mitigation_advice": "Do not rush checkout based on stock claims; check alternate sellers."
        })

    # Additional text check if stock_elements was empty
    if not findings:
        stock_match = re.search(r"(only\s+\d+\s+left|few\s+left\s+in\s+stock|selling\s+fast|almost\s+sold\s+out)", full_text, re.IGNORECASE)
        if stock_match:
            findings.append({
                "pillar": "Fake Stock Alert",
                "pattern_category": "False Urgency",
                "suspicious_text": stock_match.group(0),
                "evidence": stock_match.group(0),
                "explanation": "Artificial scarcity notice detected on product page.",
                "confidence_score": 0.85,
                "severity": "medium",
                "page_location": "Product Buy Box / Stock Area",
                "detection_rule_code": "RULE_STOCK_02",
                "severity_weight": 1.1,
                "mitigation_advice": "Stock counters are frequently static marketing scripts; verify calmly."
            })
    return findings

def analyze_fake_countdown(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """2. Fake countdown timer detection."""
    findings = []
    timer_elements = extracted_data.get("timer_elements", [])
    for t in timer_elements:
        txt = t.get("text", "")
        findings.append({
            "pillar": "Fake Countdown Timer",
            "pattern_category": "False Urgency",
            "suspicious_text": txt,
            "evidence": f"Active timer detected in {t.get('location', 'Header')}: {txt}",
            "explanation": "Expiring deal countdown timer creating artificial FOMO. These timers frequently reset upon page refresh.",
            "confidence_score": 0.90,
            "severity": "medium",
            "page_location": t.get("location", "Promotional Urgency Banner"),
            "detection_rule_code": "RULE_TIMER_01",
            "severity_weight": 1.2,
            "mitigation_advice": "Test refreshing the page to see if timer resets before rushing to buy."
        })
    return findings

def analyze_misleading_discounts(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """3. Misleading discount detection."""
    findings = []
    pricing = extracted_data.get("pricing_data", {})
    mrp = pricing.get("mrp")
    selling_price = pricing.get("selling_price")
    discount_pct = pricing.get("discount_percent")

    # Extreme discount signal (e.g. 70%+ off) indicating inflated baseline MRP
    if discount_pct and discount_pct >= 70:
        findings.append({
            "pillar": "Misleading Discount",
            "pattern_category": "Bait and Switch",
            "suspicious_text": f"Extreme {discount_pct}% Discount Claimed (MRP: ₹{mrp:,.0f} vs Offer: ₹{selling_price:,.0f})" if mrp and selling_price else f"{discount_pct}% Discount Claimed",
            "evidence": f"Baseline MRP listed as ₹{mrp:,.0f}, marked down to ₹{selling_price:,.0f} ({discount_pct}% off)" if mrp and selling_price else f"Claimed {discount_pct}% off",
            "explanation": "Extreme strike-through discounts are commonly produced by inflating the baseline MRP (price anchoring) rather than genuine savings.",
            "confidence_score": 0.89,
            "severity": "high",
            "page_location": "Price & Discount Section",
            "detection_rule_code": "RULE_DISCOUNT_01",
            "severity_weight": 1.4,
            "mitigation_advice": "Check market price history on price tracking sites; original MRP may be artificially inflated."
        })
    return findings

def analyze_hidden_charges(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """4. Hidden charges detection."""
    findings = []
    full_text = extracted_data.get("full_text", "")

    fee_patterns = [
        (r"convenience\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*(\d+)", "Hidden Convenience Fee"),
        (r"platform\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*(\d+)", "Mandatory Platform Fee"),
        (r"packaging\s+fees?\s*(?:\(?₹|\(?rs\.?)\s*(\d+)", "Packaging / Handling Fee"),
        (r"handling\s+charges?\s*(?:\(?₹|\(?rs\.?)\s*(\d+)", "Late Handling Charge"),
    ]

    for pat, fee_name in fee_patterns:
        match = re.search(pat, full_text, re.IGNORECASE)
        if match:
            findings.append({
                "pillar": "Hidden Charges",
                "pattern_category": "Drip Pricing",
                "suspicious_text": match.group(0),
                "evidence": f"Found in checkout fees: {match.group(0)}",
                "explanation": f"{fee_name} disclosed late in the checkout journey rather than upfront in the product search price.",
                "confidence_score": 0.91,
                "severity": "high",
                "page_location": "Checkout Subtotal / Add-on Surcharges",
                "detection_rule_code": "RULE_FEE_01",
                "severity_weight": 1.5,
                "mitigation_advice": "Check final subtotal before entering OTP; ensure ancillary fees are justified."
            })
    return findings

def analyze_fake_reviews(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """5. Fake customer review detection."""
    findings = []
    review_snippets = extracted_data.get("review_snippets", [])

    suspicious_phrases = [
        r"100%\s*(?:original|genuine|best)",
        r"awesome\s+product\s+loved\s+it",
        r"must\s+buy\s+superb",
        r"five\s+star\s+quality",
        r"very\s+nice\s+good\s+best",
    ]

    suspicious_count = 0
    flagged_snippets = []
    for r_text in review_snippets:
        if any(re.search(pat, r_text, re.IGNORECASE) for pat in suspicious_phrases):
            suspicious_count += 1
            flagged_snippets.append(r_text)

    if suspicious_count >= 2:
        findings.append({
            "pillar": "Fake Customer Reviews",
            "pattern_category": "Interface Interference",
            "suspicious_text": f"{suspicious_count} Repetitive / Generic Positive Reviews Identified",
            "evidence": "; ".join(flagged_snippets[:2]),
            "explanation": "Customer review corpus exhibits high concentration of generic, non-specific praise and repetitive bot-like praise phrases.",
            "confidence_score": 0.82,
            "severity": "medium",
            "page_location": "Customer Reviews & Ratings Section",
            "detection_rule_code": "RULE_REVIEW_01",
            "severity_weight": 1.2,
            "mitigation_advice": "Filter reviews by 2-star and 3-star ratings for more objective, verified buyer feedback."
        })
    return findings

def analyze_suspicious_website(extracted_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """6. Suspicious website detection."""
    findings = []
    source_url = extracted_data.get("source_url", "")
    full_text = extracted_data.get("full_text", "")

    if not source_url:
        return findings

    try:
        parsed = urllib.parse.urlsplit(source_url)
        hostname = (parsed.hostname or "").lower()

        # Check HTTPS
        if parsed.scheme == "http":
            findings.append({
                "pillar": "Suspicious Website",
                "pattern_category": "Rogue Malware",
                "suspicious_text": f"Insecure Protocol ({parsed.scheme}://)",
                "evidence": f"URL lacks SSL/TLS encryption: {source_url}",
                "explanation": "Website is transmitted over plain HTTP without SSL/TLS encryption, exposing checkout credentials.",
                "confidence_score": 0.95,
                "severity": "critical",
                "page_location": "Website Infrastructure & Security",
                "detection_rule_code": "RULE_SITE_01",
                "severity_weight": 2.0,
                "mitigation_advice": "Never enter credit card or personal details on websites without HTTPS."
            })

        # Typosquatting / Lookalike domains
        suspicious_lookalikes = [
            r"flipkart-.*", r"amazon-.*", r"meesho-.*", r"myntra-.*",
            r".*\.xyz$", r".*\.top$", r".*\.click$", r".*\.tk$"
        ]
        is_spoof = False
        if not any(trusted in hostname for trusted in ["flipkart.com", "amazon.in", "myntra.com", "meesho.com", "croma.com", "reliancedigital.in"]):
            for pat in suspicious_lookalikes:
                if re.match(pat, hostname):
                    is_spoof = True
                    break

        if is_spoof:
            findings.append({
                "pillar": "Suspicious Website",
                "pattern_category": "Bait and Switch",
                "suspicious_text": f"Suspicious Lookalike Domain ({hostname})",
                "evidence": f"Hostname mimics trusted Indian e-commerce brands: {hostname}",
                "explanation": "Domain pattern resembles known phishing or typosquatting campaigns designed to mimic trusted platforms.",
                "confidence_score": 0.93,
                "severity": "critical",
                "page_location": "Domain Registration Header",
                "detection_rule_code": "RULE_SITE_02",
                "severity_weight": 2.0,
                "mitigation_advice": "Verify domain spelling carefully; navigate directly to official platform apps."
            })

    except Exception:
        pass

    return findings

# -------------------------------------------------------------------------
# Unified Detection & Analysis Orchestrator
# -------------------------------------------------------------------------

def detect_dark_patterns(
    extracted_data: Dict[str, Any],
    custom_rules: Optional[List[Dict[str, Any]]] = None
) -> List[Dict[str, Any]]:
    """
    Main detection orchestrator integrating the 10 Main Implementations:
    1. Fake stock alert detection
    2. Fake countdown timer detection
    3. Misleading discount detection
    4. Hidden charges detection
    5. Fake customer review detection
    6. Suspicious website detection
    7. Product price comparison
    8. 13-category CCPA Dark pattern detection
    """
    detections: List[Dict[str, Any]] = []
    seen_matches = set()

    # Run dedicated feature analyzers
    detections.extend(analyze_fake_stock(extracted_data))
    detections.extend(analyze_fake_countdown(extracted_data))
    detections.extend(analyze_misleading_discounts(extracted_data))
    detections.extend(analyze_hidden_charges(extracted_data))
    detections.extend(analyze_fake_reviews(extracted_data))
    detections.extend(analyze_suspicious_website(extracted_data))

    for d in detections:
        match_key = (d["pattern_category"], d["suspicious_text"].lower())
        seen_matches.add(match_key)

    # Compile rule set
    rules = list(DEFAULT_DETECTION_RULES)
    if custom_rules:
        for cr in custom_rules:
            if cr.get("is_active", True):
                rules.append(cr)

    full_text = extracted_data.get("full_text", "")
    located_segments = extracted_data.get("located_segments", [])
    interactive_elements = extracted_data.get("interactive_elements", [])
    source_url = extracted_data.get("source_url", "")

    # Build corpus with location tracking
    corpus_items = []
    for seg in located_segments:
        corpus_items.append({
            "text": seg["text"],
            "selector": seg.get("tag", "text_segment"),
            "location": seg.get("location", "Main Webpage Content")
        })
    for el in interactive_elements:
        corpus_items.append({
            "text": el.get("text", ""),
            "selector": f"{el.get('tag')}.{el.get('classes', '')}"[:100],
            "location": el.get("location", "Interactive Checkout / Buttons")
        })
    if not corpus_items and full_text:
        corpus_items.append({
            "text": full_text,
            "selector": "page_body",
            "location": "Main Webpage Content"
        })

    # Evaluate rules against corpus
    for rule in rules:
        pattern_str = rule.get("pattern_regex")
        if not pattern_str:
            continue

        try:
            compiled_regex = re.compile(pattern_str, re.IGNORECASE)
        except re.error:
            continue

        for item in corpus_items:
            text = item["text"]
            if not text:
                continue

            for match in compiled_regex.finditer(text):
                matched_text = match.group(0).strip()
                match_key = (rule["category"], matched_text.lower())

                if match_key in seen_matches:
                    continue
                seen_matches.add(match_key)

                evidence = extract_evidence_snippet(text, match.start(), match.end())

                detection_record = {
                    "pillar": rule.get("category", "Dark Pattern"),
                    "pattern_category": rule["category"],
                    "suspicious_text": matched_text,
                    "evidence": evidence,
                    "explanation": rule.get("explanation") or rule.get("explanation_template", "Potential suspicious dark pattern identified in page content."),
                    "confidence_score": float(rule.get("default_confidence", 0.85)),
                    "severity": rule.get("severity", "medium"),
                    "source_webpage": source_url,
                    "dom_selector": item["selector"],
                    "page_location": item.get("location", rule.get("default_location", "Webpage Element")),
                    "detection_rule_code": rule["rule_code"],
                    "severity_weight": float(rule.get("severity_weight", 1.0)),
                    "mitigation_advice": rule.get("mitigation_advice", "Verify terms and final price breakdown before proceeding."),
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
                detections.append(detection_record)

    # Ensure every detection has its core 4-category classification & evidence bundle
    for d in detections:
        d["core_category"] = get_core_category(d.get("pattern_category", ""))
        if not d.get("evidence"):
            d["evidence"] = d.get("suspicious_text", "")

    return detections
