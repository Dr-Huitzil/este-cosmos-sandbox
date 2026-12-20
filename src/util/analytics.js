import {
  getAnalytics,
  isSupported,
  logEvent,
  setAnalyticsCollectionEnabled,
} from "firebase/analytics";

/**
 * Privacy-first, opt-in analytics helper backed by Firebase Analytics (with optional Plausible/gtag passthrough).
 * Analytics stays completely disabled and uninitialized unless the user explicitly accepts consent.
 */

export const CONSENT_STORAGE_KEY = "este_cosmos_consent_v1";

let boundFirebaseApp = null;
let firebaseAnalyticsInstance = null;
let firebaseInitPromise = null;

async function ensureFirebaseAnalytics() {
  if (firebaseAnalyticsInstance) return firebaseAnalyticsInstance;
  if (!boundFirebaseApp || !boundFirebaseApp.options?.measurementId) return null;
  if (!hasAnalyticsConsent()) return null;

  if (!firebaseInitPromise) {
    firebaseInitPromise = (async () => {
      try {
        const supported = await isSupported();
        if (!supported) return null;
        firebaseAnalyticsInstance = getAnalytics(boundFirebaseApp);
        setAnalyticsCollectionEnabled(firebaseAnalyticsInstance, true);
        return firebaseAnalyticsInstance;
      } catch (err) {
        console.warn("[Analytics] Firebase Analytics unavailable:", err);
        return null;
      }
    })();
  }
  return firebaseInitPromise;
}

export function bindAnalyticsApp(firebaseApp) {
  boundFirebaseApp = firebaseApp || null;
  if (hasAnalyticsConsent()) {
    ensureFirebaseAnalytics();
  }
}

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

  if (status === "accepted") {
    ensureFirebaseAnalytics().then((instance) => {
      if (instance) setAnalyticsCollectionEnabled(instance, true);
    });
  } else if (firebaseAnalyticsInstance) {
    try {
      setAnalyticsCollectionEnabled(firebaseAnalyticsInstance, false);
    } catch {
      // Ignore SDK errors during opt-out
    }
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
    if (firebaseAnalyticsInstance) {
      try {
        logEvent(firebaseAnalyticsInstance, payload.name, payload.params);
      } catch {
        // Never break UI interactions due to analytics failures
      }
    } else if (boundFirebaseApp?.options?.measurementId) {
      ensureFirebaseAnalytics().then((instance) => {
        if (instance) {
          try {
            logEvent(instance, payload.name, payload.params);
          } catch {
            // Ignore
          }
        }
      });
    }

    if (typeof window.plausible === "function") {
      window.plausible(payload.name, { props: payload.params });
    } else if (typeof window.gtag === "function") {
      window.gtag("event", payload.name, payload.params);
    }
    window.dispatchEvent(new CustomEvent("este-analytics-event", { detail: payload }));
  }
  return true;
}

export function _resetAnalyticsForTest() {
  boundFirebaseApp = null;
  firebaseAnalyticsInstance = null;
  firebaseInitPromise = null;
}
