import pytest
from app.services.detection_engine import detect_dark_patterns
from app.services.risk_calculator import calculate_risk_profile

def test_detect_false_urgency():
    sample = {
        "full_text": "Flight Delhi to Mumbai. Only 1 ticket left at this price! Hurry, running out fast.",
        "text_segments": ["Only 1 ticket left at this price!", "Hurry, running out fast."],
        "source_url": "https://booking.example.com"
    }
    detections = detect_dark_patterns(sample)
    assert len(detections) >= 1
    categories = [d["pattern_category"] for d in detections]
    assert "False Urgency" in categories
    assert detections[0]["confidence_score"] >= 0.8
    assert "potential" in detections[0]["explanation"].lower() or "pressure" in detections[0]["explanation"].lower()

def test_detect_basket_sneaking():
    sample = {
        "full_text": "Cart Subtotal: ₹4,500. Travel insurance ₹199 pre-added to your ticket.",
        "text_segments": ["Travel insurance ₹199 pre-added to your ticket."],
        "source_url": "https://travel.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Basket Sneaking" in categories

def test_detect_confirm_shaming():
    sample = {
        "full_text": "Subscribe to our VIP club. Button: No thanks, I hate saving money.",
        "text_segments": ["No thanks, I hate saving money"],
        "source_url": "https://shop.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Confirm Shaming" in categories

def test_detect_forced_action():
    sample = {
        "full_text": "This exclusive discount requires app download. Scan QR code to book in app.",
        "text_segments": ["Scan QR code to book"],
        "source_url": "https://deals.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Forced Action" in categories

def test_detect_subscription_trap():
    sample = {
        "full_text": "Try premium membership! Free for 7 days, then ₹999 renews automatically.",
        "text_segments": ["Free for 7 days, then ₹999 renews automatically"],
        "source_url": "https://service.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Subscription Trap" in categories

def test_detect_drip_pricing():
    sample = {
        "full_text": "Final Payment: Platform fees ₹45 added at checkout step.",
        "text_segments": ["Platform fees ₹45"],
        "source_url": "https://tickets.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Drip Pricing" in categories

def test_detect_trick_questions():
    sample = {
        "full_text": "Preferences: Uncheck this box if you do not want us not to send promotional mailers.",
        "text_segments": ["Uncheck this box if you do not want us not to send promotional mailers."],
        "source_url": "https://portal.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Trick Questions" in categories

def test_detect_saas_billing():
    sample = {
        "full_text": "Pro Plan: ₹499/mo (billed annually as single charge).",
        "text_segments": ["₹499/mo (billed annually"],
        "source_url": "https://cloud.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "SaaS Billing" in categories

def test_detect_rogue_malware():
    sample = {
        "full_text": "Warning! Urgent browser update required before proceeding to checkout.",
        "text_segments": ["Urgent browser update required"],
        "source_url": "https://fakealert.example.com"
    }
    detections = detect_dark_patterns(sample)
    categories = [d["pattern_category"] for d in detections]
    assert "Rogue Malware" in categories

def test_risk_score_calculation():
    """Verify weighted risk score accurately categorizes clean vs high-risk content."""
    clean_sample = []
    clean_profile = calculate_risk_profile(clean_sample)
    assert clean_profile["risk_score"] == 0.0
    assert clean_profile["risk_level"] == "safe"

    high_risk_sample = [
        {
            "pattern_category": "False Urgency",
            "severity": "medium",
            "confidence_score": 0.9,
            "severity_weight": 1.2
        },
        {
            "pattern_category": "Basket Sneaking",
            "severity": "high",
            "confidence_score": 0.95,
            "severity_weight": 1.5
        },
        {
            "pattern_category": "Bait and Switch",
            "severity": "critical",
            "confidence_score": 0.92,
            "severity_weight": 1.8
        }
    ]
    high_profile = calculate_risk_profile(high_risk_sample)
    assert high_profile["risk_score"] >= 65.0
    assert high_profile["risk_level"] in ("high", "critical")
    assert len(high_profile["recommendations"]) >= 1


def test_price_comparison():
    """Verify market benchmark price comparison against Indian retail portals."""
    from app.services.price_comparator import compare_product_prices
    comp = compare_product_prices(
        title="Wireless Noise Cancelling Headphones",
        selling_price=1999.0,
        source_url="https://example-store.in/products/headphones"
    )
    assert comp["current_price"] == 1999.0
    assert "market_average" in comp
    assert len(comp["competitor_comparisons"]) >= 3
    assert comp["verdict"] in ["Fair Market Price", "Competitive Best Offer", "Inflated Price", "Suspiciously Low (Counterfeit Risk)"]


def test_ten_pillars_and_real_time_warnings():
    """Verify that all 10 trust pillars and real-time warning alerts are generated."""
    sample_detections = [
        {
            "pattern_category": "False Urgency",
            "pillar": "Fake Stock Alert",
            "suspicious_text": "Only 2 items left in stock",
            "evidence": "...Only 2 items left in stock. Hurry!...",
            "explanation": "Artificial scarcity creates false psychological pressure.",
            "severity": "medium",
            "confidence_score": 0.9,
            "severity_weight": 1.2,
            "page_location": "Product Buy Box",
            "mitigation_advice": "Do not rush checkout based on stock claims."
        },
        {
            "pattern_category": "Drip Pricing",
            "pillar": "Hidden Charges",
            "suspicious_text": "Convenience fee ₹199",
            "evidence": "...Subtotal + Convenience fee ₹199...",
            "explanation": "Hidden fees added at checkout.",
            "severity": "high",
            "confidence_score": 0.95,
            "severity_weight": 1.5,
            "page_location": "Checkout Surcharges",
            "mitigation_advice": "Inspect final invoice for drip pricing."
        }
    ]

    profile = calculate_risk_profile(sample_detections)
    assert "pillar_status" in profile
    assert profile["pillar_status"]["fake_stock"]["status"] == "Suspicious"
    assert profile["pillar_status"]["hidden_charges"]["status"] == "Detected"
    assert len(profile["real_time_warnings"]) >= 2
    assert profile["real_time_warnings"][0]["page_location"] in ["Product Buy Box", "Checkout Surcharges"]
    assert profile["risk_score"] > 0


