const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "A",
  "UL",
  "OL",
  "LI",
  "SPAN",
  "CODE",
]);

/**
 * Validates that a redirect target is either a safe relative path
 * (starts with "/" but not "//") or an http(s) URL.
 */
export function isSafeRedirectUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * DOM-based allowlist HTML sanitizer for email template previews.
 * Uses DOMParser (inert, never executes scripts) and keeps only safe tags
 * and http(s) href attributes on <a>.
 */
export function sanitizeEmailHtml(html) {
  if (!html) return "";
  if (typeof DOMParser === "undefined") {
    return escapeHtml(html);
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(String(html), "text/html");

  const sanitizeNode = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) {
        continue;
      }

      if (!ALLOWED_TAGS.has(child.tagName)) {
        // Drop script/style/iframe/etc. completely; unwrap harmless wrappers
        const dropWithContent = [
          "SCRIPT",
          "STYLE",
          "IFRAME",
          "OBJECT",
          "EMBED",
          "SVG",
          "MATH",
          "FORM",
          "NOSCRIPT",
          "TEMPLATE",
        ];
        if (dropWithContent.includes(child.tagName)) {
          child.remove();
        } else {
          sanitizeNode(child);
          child.replaceWith(...Array.from(child.childNodes));
        }
        continue;
      }

      // Strip all attributes except safe http(s) href on <a>
      const attrs = Array.from(child.attributes);
      for (const attr of attrs) {
        const isSafeAnchorHref =
          child.tagName === "A" && attr.name.toLowerCase() === "href";
        if (!isSafeAnchorHref) {
          child.removeAttribute(attr.name);
          continue;
        }
        try {
          const parsed = new URL(attr.value.trim(), window.location.origin);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            child.removeAttribute(attr.name);
          } else {
            child.setAttribute("href", parsed.toString());
            child.setAttribute("rel", "noopener noreferrer");
            child.setAttribute("target", "_blank");
          }
        } catch {
          child.removeAttribute(attr.name);
        }
      }

      sanitizeNode(child);
    }
  };

  sanitizeNode(doc.body);
  return doc.body.innerHTML;
}
