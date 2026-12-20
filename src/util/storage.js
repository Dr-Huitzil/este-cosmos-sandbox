export const STORAGE_SCHEMA_VERSION = 1;

/**
 * Reads a versioned JSON entry from localStorage with optional TTL validation.
 * Falls back safely to `fallback` on missing, corrupt, expired, or outdated data.
 */
export function readVersionedStorage(key, fallback = null, options = {}) {
  const { maxAgeMs = null, migrate = null } = options;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);

    // Handle legacy unversioned array/object payloads cleanly
    if (
      parsed &&
      typeof parsed === "object" &&
      "schemaVersion" in parsed &&
      "data" in parsed
    ) {
      if (maxAgeMs && parsed.updatedAt && Date.now() - parsed.updatedAt > maxAgeMs) {
        return fallback;
      }
      if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
        return migrate ? migrate(parsed.data, parsed.schemaVersion) : fallback;
      }
      return parsed.data;
    }

    return migrate ? migrate(parsed, 0) : parsed;
  } catch {
    return fallback;
  }
}

/**
 * Writes a versioned JSON entry to localStorage.
 */
export function writeVersionedStorage(key, data) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        schemaVersion: STORAGE_SCHEMA_VERSION,
        updatedAt: Date.now(),
        data,
      }),
    );
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}
