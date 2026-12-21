import { memo } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";

const QUICK_ACTIONS = [
  { type: "fuel", label: "LOG FUEL" },
  { type: "service", label: "LOG SERVICE" },
  { type: "tire", label: "LOG TIRES" },
  { type: "reminder", label: "ADD REMINDER" },
  { type: "vehicle", label: "ADD VEHICLE" },
  { type: "reclaim", label: "REIMBURSEMENTS" },
];

/**
 * Shared quick-action popup menu used in both the desktop top bar and mobile FAB.
 */
export const QuickActionMenu = memo(function QuickActionMenu({
  isOpen,
  onSelect,
  variant = "mobile",
}) {
  const isDesktop = variant === "desktop";
  const lastIndex = QUICK_ACTIONS.length - 1;

  return (
    <div
      className={`${styles.fabMenu} ${isDesktop ? styles.desktopMenu : ""} ${
        isOpen ? styles.fabMenuOpen : styles.fabMenuClosed
      }`}
      aria-hidden={!isOpen}
      inert={!isOpen}
    >
      {QUICK_ACTIONS.map((action, idx) => (
        <button
          key={action.type}
          type="button"
          className={styles.fabMenuItem}
          style={{ "--i": isDesktop ? idx : lastIndex - idx }}
          onClick={() => onSelect(action.type)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
});
