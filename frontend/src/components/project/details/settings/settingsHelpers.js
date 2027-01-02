export const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const validateOrigin = (value) => {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "Origin must start with http:// or https://";
    }
    if (
      parsed.pathname !== "/" ||
      value.endsWith("/") ||
      parsed.search ||
      parsed.hash
    ) {
      return "Use scheme + host (+ port) only, with no path or trailing slash";
    }
    return "";
  } catch {
    return "Enter a valid origin (e.g. https://app.example.com)";
  }
};

export const cleanList = (items) => items.map((s) => s.trim()).filter(Boolean);
