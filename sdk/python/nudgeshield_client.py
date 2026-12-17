"""
NudgeShield Official Python SDK Client
Programmatic interface to NudgeShield Developer API v1.
"""
import hmac
import hashlib
from typing import Dict, Any, List, Optional
import requests


class NudgeShieldClient:
    def __init__(self, api_key: str, base_url: str = "http://localhost:5000"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()
        self.session.headers.update({
            "X-API-Key": self.api_key,
            "Content-Type": "application/json",
        })

    def info(self) -> Dict[str, Any]:
        resp = self.session.get(f"{self.base_url}/api/v1/developer/info", timeout=10)
        resp.raise_for_status()
        return resp.json()

    def analyze_url(self, url: str, persist: bool = True) -> Dict[str, Any]:
        resp = self.session.post(
            f"{self.base_url}/api/v1/analyze/url",
            json={"url": url, "persist": persist},
            timeout=20,
        )
        resp.raise_for_status()
        return resp.json()

    def analyze_html(self, html_content: str, page_title: str = "SDK Audit", source_url: str = "https://sdk.local", persist: bool = False) -> Dict[str, Any]:
        resp = self.session.post(
            f"{self.base_url}/api/v1/analyze/html",
            json={
                "html_content": html_content,
                "page_title": page_title,
                "source_url": source_url,
                "persist": persist,
            },
            timeout=20,
        )
        resp.raise_for_status()
        return resp.json()

    def analyze_batch(self, urls: List[str]) -> Dict[str, Any]:
        resp = self.session.post(
            f"{self.base_url}/api/v1/analyze/batch",
            json={"urls": urls[:5]},
            timeout=45,
        )
        resp.raise_for_status()
        return resp.json()

    @staticmethod
    def verify_webhook_signature(raw_body: bytes, secret: str, signature_header: str) -> bool:
        expected = "sha256=" + hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, (signature_header or "").strip())
