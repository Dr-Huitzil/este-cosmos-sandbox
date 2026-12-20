import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { readAnalyticsConsent, writeAnalyticsConsent } from "@/util/analytics";
import styles from "./consentBanner.module.css";

/**
 * Storage & optional analytics consent banner.
 * Essential app storage (auth/offline cache/theme) always runs; optional analytics is strictly opt-in.
 */
export function ConsentBanner({ onOpenPrivacy }) {
  const [status, setStatus] = useState(() => readAnalyticsConsent());

  if (status !== null) return null;

  const choose = (choice) => {
    writeAnalyticsConsent(choice);
    setStatus(choice);
  };

  return (
    <aside className={styles.banner} aria-label="Cookie and storage preferences">
      <div className={styles.inner}>
        <div className={styles.copy}>
          <span className={styles.title}>
            <ShieldCheck size={16} /> STORAGE &amp; PRIVACY
          </span>
          <p className={styles.text}>
            Este Cosmos uses essential browser storage for sign-in, themes, and offline caching.
            Optional anonymous usage analytics stay off unless you accept.{" "}
            {onOpenPrivacy && (
              <button type="button" className={styles.linkBtn} onClick={onOpenPrivacy}>
                Privacy Policy
              </button>
            )}
          </p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.declineBtn} onClick={() => choose("declined")}>
            DECLINE
          </button>
          <button type="button" className={styles.acceptBtn} onClick={() => choose("accepted")}>
            ACCEPT ANALYTICS
          </button>
        </div>
      </div>
    </aside>
  );
}
