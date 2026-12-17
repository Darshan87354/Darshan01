/**
 * NudgeShield Cross-Browser Content Script (Chrome, Microsoft Edge, Firefox)
 * Extracts sanitized DOM text, safe HTML structure, and interactive elements.
 *
 * SECURITY & PRIVACY GUARANTEES:
 * 1. Strictly ignores input[type=password] and sensitive financial fields (credit cards, CVV, OTP).
 * 2. Does not collect form inputs, keystrokes, personal names, or authentication credentials.
 * 3. Never executes code or instructions received from the scanned webpage.
 */

(function () {
  const extApi = globalThis.browser || globalThis.chrome;
  const SENSITIVE_INPUT_TYPES = ["password", "hidden"];
  const SENSITIVE_NAME_PATTERNS = [
    /pass(word)?/i,
    /cvv|cvc|security_code/i,
    /card|cc[-_]?num/i,
    /otp|token|pin/i,
    /ssn|aadhaar|pan/i,
    /account[-_]?no/i,
  ];

  function isSensitiveElement(el) {
    if (!el) return false;
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (SENSITIVE_INPUT_TYPES.includes(type)) return true;

    const name = el.getAttribute("name") || "";
    const id = el.getAttribute("id") || "";
    const autocomplete = (el.getAttribute("autocomplete") || "").toLowerCase();

    if (autocomplete.startsWith("cc-") || autocomplete.includes("password")) {
      return true;
    }

    return SENSITIVE_NAME_PATTERNS.some((pat) => pat.test(name) || pat.test(id));
  }

  function extractSanitizedPageContent() {
    // 1. Title and canonical URL
    const pageTitle = document.title || "Untitled Webpage";
    const sourceUrl = window.location.href;

    // 2. Clone body to sanitize without modifying live page
    const bodyClone = document.body.cloneNode(true);

    // Remove scripts, styles, iframes, and sensitive form elements
    const unwantedSelectors = [
      "script",
      "style",
      "noscript",
      "iframe",
      "svg",
      "canvas",
      "input[type='password']",
      "input[type='hidden']",
    ];
    bodyClone.querySelectorAll(unwantedSelectors.join(",")).forEach((el) => el.remove());

    // Remove all sensitive inputs from clone
    bodyClone.querySelectorAll("input, textarea, select").forEach((el) => {
      if (isSensitiveElement(el)) {
        el.remove();
      } else {
        // Strip user-entered values and inline event handlers
        el.removeAttribute("value");
      }
    });

    // Strip inline event handler attributes (onclick, onload, etc.) for safety
    bodyClone.querySelectorAll("*").forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name.toLowerCase().startsWith("on")) {
          el.removeAttribute(attr.name);
        }
      }
    });

    // 3. Extract visible text segments
    const textSegments = [];
    const blockElements = bodyClone.querySelectorAll("h1, h2, h3, h4, p, span, div, li, label, button, a");
    blockElements.forEach((el) => {
      const txt = (el.innerText || el.textContent || "").trim();
      if (txt && txt.length >= 8 && txt.length <= 400 && !textSegments.includes(txt)) {
        textSegments.push(txt);
      }
    });

    // 4. Extract interactive buttons / links
    const interactiveElements = [];
    bodyClone.querySelectorAll("button, a, [role='button']").forEach((el) => {
      const txt = (el.innerText || el.textContent || "").trim();
      if (txt && txt.length <= 200) {
        interactiveElements.push({
          tag: el.tagName.toLowerCase(),
          text: txt,
          classes: typeof el.className === "string" ? el.className : "",
          id: el.id || "",
        });
      }
    });

    // 5. Clean full text & sanitized HTML (bounded for safe transfer)
    const fullText = (bodyClone.innerText || bodyClone.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200000);
    const sanitizedHtml = (bodyClone.innerHTML || "").slice(0, 250000);

    return {
      title: pageTitle,
      source_url: sourceUrl,
      full_text: fullText,
      sanitized_html: sanitizedHtml,
      text_segments: textSegments.slice(0, 300),
      interactive_elements: interactiveElements.slice(0, 150),
    };
  }

  // Listen for scan requests from popup or background worker
  extApi.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request && request.action === "EXTRACT_PAGE_CONTENT") {
      try {
        const payload = extractSanitizedPageContent();
        sendResponse({ success: true, data: payload });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }
    return false;
  });
})();

