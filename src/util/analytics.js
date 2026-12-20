/**
 * Privacy-first, opt-in analytics helper.
 * Does NOT track or send any data unless the user explicitly accepts optional analytics.
 */

export const CONSENT_STORAGE_KEY = "este_cosmos_consent_v1";

export function readAnalyticsConsent() {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === "accepted" || val === "declined") return val;
    return null;
  } catch {
    return null;
  }
}

export function writeAnalyticsConsent(status) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
    window.dispatchEvent(new CustomEvent("este-consent-change", { detail: status }));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function hasAnalyticsConsent() {
  return readAnalyticsConsent() === "accepted";
}

export function trackEvent(name, params = {}) {
  if (!hasAnalyticsConsent()) return false;
  // Strictly sanitize to non-PII scalar keys only
  const payload = {
    name: String(name).slice(0, 64),
    params: Object.fromEntries(
      Object.entries(params)
        .filter(([, v]) => typeof v === "string" || typeof v === "number" || typeof v === "boolean")
        .slice(0, 10),
    ),
    ts: Date.now(),
  };

  if (typeof window !== "undefined") {
    // Forward to optional global analytics provider (e.g., Plausible / Umami / GA4) if loaded
    if (typeof window.plausible === "function") {
      window.plausible(payload.name, { props: payload.params });
    } else if (typeof window.gtag === "function") {
      window.gtag("event", payload.name, payload.params);
    }
    window.dispatchEvent(new CustomEvent("este-analytics-event", { detail: payload }));
  }
  return true;
}
