from typing import List, Dict, Any
from .detection_engine import FOUR_CORE_CATEGORIES, get_core_category

SEVERITY_POINTS = {
    "critical": 35.0,
    "high": 22.0,
    "medium": 12.0,
    "low": 6.0,
}

def calculate_risk_profile(
    detections: List[Dict[str, Any]],
    price_comparison: Dict[str, Any] | None = None,
    pricing_data: Dict[str, Any] | None = None
) -> Dict[str, Any]:
    """
    Computes a comprehensive 10-pillar shopping risk profile:
    - 0-100 Aggregate Shopping Risk Index
    - Individual pillar evaluations
    - Real-time warning notifications
    - Actionable consumer recommendations
    """
    category_counts: Dict[str, int] = {}
    four_category_breakdown: Dict[str, Dict[str, Any]] = {
        core_cat: {"count": 0, "status": "Safe", "subcategories": members}
        for core_cat, members in FOUR_CORE_CATEGORIES.items()
    }
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    raw_score = 0.0

    # 10 Pillars tracking
    pillar_status = {
        "fake_stock": {"status": "Safe", "count": 0, "label": "Fake Stock Alerts"},
        "countdown_timers": {"status": "Safe", "count": 0, "label": "Fake Countdown Timers"},
        "misleading_discounts": {"status": "Safe", "count": 0, "label": "Misleading Discounts"},
        "hidden_charges": {"status": "Safe", "count": 0, "label": "Hidden Charges & Drip Pricing"},
        "fake_reviews": {"status": "Safe", "count": 0, "label": "Customer Review Authenticity"},
        "suspicious_website": {"status": "Safe", "count": 0, "label": "Website & Domain Legitimacy"},
        "price_fairness": {"status": "Fair", "label": "Product Price Comparison"},
        "dark_patterns": {"status": "Clean", "count": 0, "label": "13 CCPA Dark Pattern Heuristics"},
    }

    real_time_warnings: List[Dict[str, Any]] = []

    for d in detections:
        cat = d.get("pattern_category") or "Unknown"
        sev = (d.get("severity") or "medium").lower()
        conf = float(d.get("confidence_score") if d.get("confidence_score") is not None else 0.85)
        weight = float(d.get("severity_weight") if d.get("severity_weight") is not None else 1.0)
        pillar = d.get("pillar") or ""
        explanation_str = d.get("explanation") or ""
        suspicious_str = d.get("suspicious_text") or ""

        category_counts[cat] = category_counts.get(cat, 0) + 1
        core_cat = d.get("core_category") or get_core_category(cat)
        if core_cat in four_category_breakdown:
            four_category_breakdown[core_cat]["count"] += 1
            four_category_breakdown[core_cat]["status"] = "Flagged"
        if sev in severity_counts:
            severity_counts[sev] += 1

        base_pts = SEVERITY_POINTS.get(sev, 12.0)
        raw_score += (base_pts * weight * conf)

        # Map to specific pillar
        if "Stock" in pillar or "Scarcity" in explanation_str:
            pillar_status["fake_stock"]["status"] = "Suspicious"
            pillar_status["fake_stock"]["count"] += 1
        if "Timer" in pillar or "Countdown" in explanation_str:
            pillar_status["countdown_timers"]["status"] = "Suspicious"
            pillar_status["countdown_timers"]["count"] += 1
        if "Discount" in pillar or "Bait and Switch" in cat:
            pillar_status["misleading_discounts"]["status"] = "Inflated MRP"
            pillar_status["misleading_discounts"]["count"] += 1
        if "Hidden" in pillar or "Drip Pricing" in cat or "Basket" in cat:
            pillar_status["hidden_charges"]["status"] = "Detected"
            pillar_status["hidden_charges"]["count"] += 1
        if "Review" in pillar:
            pillar_status["fake_reviews"]["status"] = "Unnatural"
            pillar_status["fake_reviews"]["count"] += 1
        if "Website" in pillar or "Insecure" in suspicious_str:
            pillar_status["suspicious_website"]["status"] = "High Risk"
            pillar_status["suspicious_website"]["count"] += 1

        pillar_status["dark_patterns"]["count"] += 1
        pillar_status["dark_patterns"]["status"] = "Patterns Found"


        # Generate Real-Time Warning Alert
        susp_txt = d.get("suspicious_text") or cat
        expl_txt = d.get("explanation") or f"Potential {cat} detected on webpage."
        real_time_warnings.append({
            "title": f"⚠️ {cat}: {susp_txt[:40]}",
            "message": expl_txt,
            "severity": sev,
            "page_location": d.get("page_location", "Webpage Element"),
            "action": d.get("mitigation_advice", "Review before confirming.")
        })


    # Evaluate Price Comparison in risk profile
    if price_comparison:
        verdict = price_comparison.get("verdict", "")
        if "Inflated" in verdict:
            pillar_status["price_fairness"]["status"] = "Inflated"
            raw_score += 15.0
            real_time_warnings.insert(0, {
                "title": "💸 Inflated Price Detected",
                "message": price_comparison.get("advice"),
                "severity": "medium",
                "page_location": "Product Price Box",
                "action": f"Lowest market price is ₹{price_comparison.get('lowest_market_price'):,.0f} on other platforms."
            })
        elif "Suspiciously Low" in verdict:
            pillar_status["price_fairness"]["status"] = "Counterfeit Risk"
            raw_score += 25.0
            real_time_warnings.insert(0, {
                "title": "🚨 Suspiciously Cheap Price",
                "message": price_comparison.get("advice"),
                "severity": "high",
                "page_location": "Product Price Box",
                "action": "Verify seller rating and authenticity guarantee."
            })
        elif "Competitive" in verdict:
            pillar_status["price_fairness"]["status"] = "Best Deal"

    # Multi-pattern compound penalty
    distinct_categories = len(category_counts)
    if distinct_categories >= 3:
        raw_score *= 1.2
    elif distinct_categories >= 2:
        raw_score *= 1.1

    final_score = min(100.0, max(0.0, round(raw_score, 1)))

    # Determine risk level
    if final_score <= 15.0:
        risk_level = "safe"
    elif final_score <= 35.0:
        risk_level = "low"
    elif final_score <= 65.0:
        risk_level = "medium"
    elif final_score <= 85.0:
        risk_level = "high"
    else:
        risk_level = "critical"

    # Recommendations
    recommendations = []
    if pillar_status["fake_stock"]["status"] != "Safe":
        recommendations.append("Ignore 'Only 1 left' claims; verify whether item is genuinely sold out across other tabs.")
    if pillar_status["countdown_timers"]["status"] != "Safe":
        recommendations.append("Do not be rushed by countdown clocks; deal timers frequently restart upon refresh.")
    if pillar_status["misleading_discounts"]["status"] != "Safe":
        recommendations.append("Check price tracking engines; strike-through MRP is often inflated to simulate high savings.")
    if pillar_status["hidden_charges"]["status"] != "Safe":
        recommendations.append("Check the final payment breakdown for pre-selected platform, delivery, or protection fees.")
    if pillar_status["fake_reviews"]["status"] != "Safe":
        recommendations.append("Review 2-star and 3-star buyer ratings to identify recurring quality issues.")
    if pillar_status["suspicious_website"]["status"] != "Safe":
        recommendations.append("Ensure the URL has a valid SSL certificate and matches verified official domain spelling.")

    if not recommendations:
        recommendations.append("No manipulative patterns detected. Proceed with standard online safety precautions.")

    summary = (
        f"Evaluated across the 10 Shopping Trust Pillars. Overall Deceptive Risk Index: "
        f"{final_score}/100 ({risk_level.upper()}) with {len(detections)} potential pattern(s) identified."
    )

    return {
        "risk_score": final_score,
        "risk_level": risk_level,
        "pillar_status": pillar_status,
        "four_category_breakdown": four_category_breakdown,
        "real_time_warnings": real_time_warnings[:8],
        "category_counts": category_counts,
        "severity_counts": severity_counts,
        "distinct_categories_count": distinct_categories,
        "total_detections": len(detections),
        "summary": summary,
        "recommendations": recommendations,
    }
