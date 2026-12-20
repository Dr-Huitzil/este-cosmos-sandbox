import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const getAnalyticsMock = vi.fn(() => ({ app: "mock" }));
const isSupportedMock = vi.fn(async () => true);
const logEventMock = vi.fn();
const setAnalyticsCollectionEnabledMock = vi.fn();

vi.mock("firebase/analytics", () => ({
  getAnalytics: (...args) => getAnalyticsMock(...args),
  isSupported: (...args) => isSupportedMock(...args),
  logEvent: (...args) => logEventMock(...args),
  setAnalyticsCollectionEnabled: (...args) => setAnalyticsCollectionEnabledMock(...args),
}));

import {
  bindAnalyticsApp,
  writeAnalyticsConsent,
  trackEvent,
  _resetAnalyticsForTest,
  CONSENT_STORAGE_KEY,
} from "./analytics";
import { useEpaMenu } from "@/hooks/useEpaMenu";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe("Firebase Analytics opt-in gating", () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    _resetAnalyticsForTest();
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
    getAnalyticsMock.mockClear();
    isSupportedMock.mockClear();
    logEventMock.mockClear();
    setAnalyticsCollectionEnabledMock.mockClear();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: originalLocalStorage,
      configurable: true,
    });
  });

  it("does not initialize Firebase Analytics or log events before consent", () => {
    bindAnalyticsApp({ options: { measurementId: "G-TEST123" } });
    expect(trackEvent("view_change", { view: "dashboard" })).toBe(false);
    expect(getAnalyticsMock).not.toHaveBeenCalled();
    expect(logEventMock).not.toHaveBeenCalled();
  });

  it("initializes and logs sanitized events after explicit consent, and disables on opt-out", async () => {
    bindAnalyticsApp({ options: { measurementId: "G-TEST123" } });
    writeAnalyticsConsent("accepted");
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe("accepted");

    await waitFor(() => expect(getAnalyticsMock).toHaveBeenCalledTimes(1));
    expect(setAnalyticsCollectionEnabledMock).toHaveBeenCalledWith(expect.anything(), true);

    expect(trackEvent("fuel_logged", { unit: "metric", nested: { ignored: true } })).toBe(true);
    expect(logEventMock).toHaveBeenCalledWith(expect.anything(), "fuel_logged", { unit: "metric" });

    writeAnalyticsConsent("declined");
    expect(setAnalyticsCollectionEnabledMock).toHaveBeenCalledWith(expect.anything(), false);
    expect(trackEvent("after_decline")).toBe(false);
  });
});

describe("useEpaMenu EPA → NHTSA fallback", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("falls back to NHTSA models when EPA returns an HTML maintenance page", async () => {
    globalThis.fetch.mockImplementation(async (url) => {
      if (String(url).includes("fueleconomy.gov")) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => "text/html" },
          json: async () => {
            throw new Error("HTML page");
          },
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => ({
          Results: [{ Model_Name: "Camry" }, { Model_Name: "Corolla" }],
        }),
      };
    });

    const onError = vi.fn();
    const { result } = renderHook(() =>
      useEpaMenu("model?year=2024&make=Toyota", { enabled: true, onError }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.source).toBe("nhtsa");
    expect(result.current.items.map((i) => i.value)).toEqual(["Camry", "Corolla"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("generates local model years when EPA year endpoint is down", async () => {
    globalThis.fetch.mockRejectedValue(new Error("Network error"));
    const onError = vi.fn();
    const { result } = renderHook(() => useEpaMenu("year", { enabled: true, onError }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.source).toBe("local");
    expect(result.current.items.length).toBeGreaterThan(30);
    expect(onError).not.toHaveBeenCalled();
  });
});
