import { useEffect } from "react";

const BASE_TITLE = "Este Cosmos";

function setMeta(selector, attr, value) {
  if (typeof document === "undefined" || !value) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    if (selector.includes('property="')) {
      const m = selector.match(/property="([^"]+)"/);
      if (m) el.setAttribute("property", m[1]);
    } else if (selector.includes('name="')) {
      const m = selector.match(/name="([^"]+)"/);
      if (m) el.setAttribute("name", m[1]);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/**
 * Updates document title and meta description/OG tags per view/route.
 */
export function useDocumentMeta({ title, description }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${BASE_TITLE}` : BASE_TITLE;
    document.title = fullTitle;
    if (description) {
      setMeta('meta[name="description"]', "content", description);
      setMeta('meta[property="og:title"]', "content", fullTitle);
      setMeta('meta[property="og:description"]', "content", description);
      setMeta('meta[name="twitter:title"]', "content", fullTitle);
      setMeta('meta[name="twitter:description"]', "content", description);
    }
  }, [title, description]);
}
