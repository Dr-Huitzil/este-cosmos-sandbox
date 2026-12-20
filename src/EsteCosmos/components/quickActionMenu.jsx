import { memo } from "react";
import { Zap, Wrench, Gauge, Rocket, CalendarClock } from "lucide-react";
import styles from "@/EsteCosmos/esteCosmos.module.css";

const QUICK_ACTIONS = [
  { type: "fuel", label: "LOG FUEL", icon: <Zap size={16} /> },
  { type: "service", label: "LOG SERVICE", icon: <Wrench size={16} /> },
  { type: "tire", label: "LOG TIRES", icon: <Gauge size={16} /> },
  { type: "reminder", label: "ADD REMINDER", icon: <CalendarClock size={16} /> },
  { type: "vehicle", label: "ENLIST VEHICLE", icon: <Rocket size={16} /> },
  { type: "reclaim", label: "BERRY RECLAIM", icon: <span className={styles.fabEmoji}>💰</span> },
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
          {action.icon} {action.label}
        </button>
      ))}
    </div>
  );
});
