import { useState, useEffect } from "react";
import { readVersionedStorage, writeVersionedStorage } from "@/util/storage";
import { trackEvent } from "@/util/analytics";

const EPA_BASE_URL = "https://www.fueleconomy.gov/ws/rest/vehicle/menu";
const NHTSA_BASE_URL = "https://vpic.nhtsa.dot.gov/api/vehicles";
const memoryMenuCache = new Map();

function buildLocalYears() {
  const maxYear = new Date().getFullYear() + 1;
  const items = [];
  for (let y = maxYear; y >= 1984; y -= 1) {
    items.push({ text: String(y), value: String(y) });
  }
  return items;
}

async function fetchJsonWithCheck(url, headers, signal) {
  const res = await fetch(url, { headers, signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType && !contentType.includes("json")) {
    throw new Error(`Non-JSON response (${contentType}) from ${url}`);
  }
  return res.json();
}

function parseEpaItems(data) {
  if (!data?.menuItem) return [];
  return Array.isArray(data.menuItem) ? data.menuItem : [data.menuItem];
}

async function fetchNhtsaFallback(endpoint, signal) {
  if (endpoint === "year") {
    return buildLocalYears();
  }

  if (endpoint.startsWith("make?")) {
    const [carData, truckData, mpvData] = await Promise.all([
      fetchJsonWithCheck(`${NHTSA_BASE_URL}/GetMakesForVehicleType/car?format=json`, undefined, signal),
      fetchJsonWithCheck(`${NHTSA_BASE_URL}/GetMakesForVehicleType/truck?format=json`, undefined, signal),
      fetchJsonWithCheck(`${NHTSA_BASE_URL}/GetMakesForVehicleType/mpv?format=json`, undefined, signal),
    ]);
    const names = new Set();
    [carData, truckData, mpvData].forEach((d) => {
      (d?.Results || []).forEach((item) => {
        if (item?.MakeName) {
          names.add(String(item.MakeName).trim());
        }
      });
    });
    return [...names]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ text: name, value: name }));
  }

  if (endpoint.startsWith("model?")) {
    const params = new URLSearchParams(endpoint.slice("model?".length));
    const year = params.get("year");
    const make = params.get("make");
    if (!year || !make) return [];
    const data = await fetchJsonWithCheck(
      `${NHTSA_BASE_URL}/GetModelsForMakeYear/make/${encodeURIComponent(make)}/modelyear/${encodeURIComponent(year)}?format=json`,
      undefined,
      signal,
    );
    const models = new Set();
    (data?.Results || []).forEach((item) => {
      if (item?.Model_Name) models.add(String(item.Model_Name).trim());
    });
    return [...models]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ text: name, value: name }));
  }

  return [];
}

/**
 * Fetches vehicle menu lists (year, make, model) from EPA FuelEconomy.gov,
 * automatically falling back to the NHTSA vPIC API when EPA is down or in maintenance.
 */
export function useEpaMenu(endpoint, { enabled, cacheKey = null, cacheTtlMs = null, onError }) {
  const [state, setState] = useState({ endpoint: null, items: [], loading: false, source: null });

  useEffect(() => {
    if (!enabled || !endpoint) return undefined;

    const controller = new AbortController();
    const load = async () => {
      setState({ endpoint, items: [], loading: true, source: null });
      if (cacheKey) {
        const memEntry = memoryMenuCache.get(cacheKey);
        if (
          memEntry &&
          Array.isArray(memEntry.items) &&
          memEntry.items.length > 0 &&
          (!cacheTtlMs || Date.now() - memEntry.ts < cacheTtlMs)
        ) {
          setState({ endpoint, items: memEntry.items, loading: false, source: "cache" });
          return;
        }
        const cached = readVersionedStorage(cacheKey, null, { maxAgeMs: cacheTtlMs });
        if (Array.isArray(cached) && cached.length > 0) {
          memoryMenuCache.set(cacheKey, { ts: Date.now(), items: cached });
          setState({ endpoint, items: cached, loading: false, source: "cache" });
          return;
        }
      }

      // Primary: EPA FuelEconomy.gov
      try {
        const data = await fetchJsonWithCheck(
          `${EPA_BASE_URL}/${endpoint}`,
          { Accept: "application/json" },
          controller.signal,
        );
        const items = parseEpaItems(data);
        if (items.length > 0) {
          if (cacheKey) {
            memoryMenuCache.set(cacheKey, { ts: Date.now(), items });
            writeVersionedStorage(cacheKey, items);
          }
          if (!controller.signal.aborted) {
            setState({ endpoint, items, loading: false, source: "epa" });
          }
          return;
        }
      } catch (epaErr) {
        if (epaErr.name === "AbortError") return;
        console.warn(`[EPA Menu] Primary API unavailable (${endpoint}), trying NHTSA fallback.`, epaErr);
      }

      // Secondary: NHTSA vPIC API (CORS-friendly US DOT catalog)
      try {
        const fallbackItems = await fetchNhtsaFallback(endpoint, controller.signal);
        if (fallbackItems.length > 0) {
          const source = endpoint === "year" ? "local" : "nhtsa";
          if (cacheKey) {
            memoryMenuCache.set(cacheKey, { ts: Date.now(), items: fallbackItems });
            writeVersionedStorage(cacheKey, fallbackItems);
          }
          if (!controller.signal.aborted) {
            setState({ endpoint, items: fallbackItems, loading: false, source });
            trackEvent("vehicle_lookup_fallback", { endpoint_type: endpoint.split("?")[0], source });
          }
          return;
        }
      } catch (nhtsaErr) {
        if (nhtsaErr.name === "AbortError") return;
        console.error(`[EPA/NHTSA Menu] Both APIs failed (${endpoint}):`, nhtsaErr);
        if (!controller.signal.aborted) {
          setState({ endpoint, items: [], loading: false, source: null });
          onError?.(nhtsaErr);
        }
        return;
      }

      if (!controller.signal.aborted) {
        setState({ endpoint, items: [], loading: false, source: null });
        onError?.(new Error("No vehicle catalog entries returned."));
      }
    };

    load();
    return () => controller.abort();
  }, [endpoint, enabled, cacheKey, cacheTtlMs, onError]);

  if (!enabled || !endpoint || state.endpoint !== endpoint) {
    return { items: [], loading: Boolean(enabled && endpoint), source: null };
  }

  return { items: state.items, loading: state.loading, source: state.source };
}
