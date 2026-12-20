import { useState, useEffect } from "react";
import { readVersionedStorage, writeVersionedStorage } from "@/util/storage";

const EPA_BASE_URL = "https://www.fueleconomy.gov/ws/rest/vehicle/menu";

/**
 * Fetches an EPA vehicle menu list (year, make, or model) with optional localStorage caching.
 */
export function useEpaMenu(endpoint, { enabled, cacheKey = null, cacheTtlMs = null, onError }) {
  const [state, setState] = useState({ endpoint: null, items: [], loading: false });

  useEffect(() => {
    if (!enabled || !endpoint) return undefined;

    const controller = new AbortController();
    const load = async () => {
      setState({ endpoint, items: [], loading: true });
      try {
        if (cacheKey) {
          const cached = readVersionedStorage(cacheKey, null, { maxAgeMs: cacheTtlMs });
          if (Array.isArray(cached) && cached.length > 0) {
            setState({ endpoint, items: cached, loading: false });
            return;
          }
        }

        const res = await fetch(`${EPA_BASE_URL}/${endpoint}`, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        const data = await res.json();
        const items = Array.isArray(data.menuItem)
          ? data.menuItem
          : data.menuItem
            ? [data.menuItem]
            : [];

        if (cacheKey) writeVersionedStorage(cacheKey, items);
        if (!controller.signal.aborted) {
          setState({ endpoint, items, loading: false });
        }
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error(`Error fetching EPA menu (${endpoint}):`, error);
        if (!controller.signal.aborted) {
          setState({ endpoint, items: [], loading: false });
          onError?.(error);
        }
      }
    };

    load();
    return () => controller.abort();
  }, [endpoint, enabled, cacheKey, cacheTtlMs, onError]);

  if (!enabled || !endpoint || state.endpoint !== endpoint) {
    return { items: [], loading: Boolean(enabled && endpoint) };
  }

  return { items: state.items, loading: state.loading };
}
