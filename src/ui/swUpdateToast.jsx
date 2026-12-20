import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import styles from "./swUpdateToast.module.css";

/**
 * Surfaces a clear reload prompt when a newer Service Worker bundle is ready to activate.
 */
export function SwUpdateToast() {
  const [registration, setRegistration] = useState(null);

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail) setRegistration(e.detail);
    };
    window.addEventListener("este-sw-update", handleUpdate);
    return () => window.removeEventListener("este-sw-update", handleUpdate);
  }, []);

  if (!registration) return null;

  const applyUpdate = () => {
    if (registration.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  };

  return (
    <div className={styles.banner} role="status" aria-live="polite">
      <div className={styles.copy}>
        <strong>UPDATE READY</strong>
        <span>A newer version of Este Cosmos is cached and ready.</span>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.reloadBtn} onClick={applyUpdate}>
          <RefreshCw size={14} /> RELOAD
        </button>
        <button
          type="button"
          className={styles.dismissBtn}
          aria-label="Dismiss update notification"
          onClick={() => setRegistration(null)}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
