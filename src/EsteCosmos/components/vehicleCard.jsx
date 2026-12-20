import { memo, useMemo, useState } from "react";
import { Gauge, Zap, Pencil, Trash2, ChevronDown } from "lucide-react";
import { calculateAverageMPG, sortFuelEntries } from "@/util/fuel-utils";
import { formatDistance, formatEfficiency } from "@/util/units";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { NumberOdometer } from "@/ui/numberOdometer";
import { HoldToConfirmButton } from "@/ui/holdToConfirmButton";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "./vehicleCard.module.css";
import starsImg from "@/assets/images/stars.jpg";

/**
 * Displays a single vehicle card with latest odometer and average efficiency.
 */
export const VehicleCard = memo(function VehicleCard({ vehicle, entries, onSelect, isActive }) {
  const { openModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleDeleteVehicle } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(260);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const actionsId = `vehicle-actions-${vehicle.id}`;

  const latestOdometer = useMemo(() => {
    if (isActive && entries.length > 0) {
      return sortFuelEntries(entries)[0]?.odometer ?? null;
    }
    return typeof vehicle.latestOdometer === "number" ? vehicle.latestOdometer : null;
  }, [entries, isActive, vehicle.latestOdometer]);

  const avgMileage = useMemo(() => {
    if (isActive && entries.length > 0) {
      return calculateAverageMPG(entries);
    }
    if (vehicle.averageMpg !== undefined && vehicle.averageMpg !== null && vehicle.averageMpg !== "") {
      return String(vehicle.averageMpg);
    }
    return isActive ? "0" : null;
  }, [entries, isActive, vehicle.averageMpg]);

  return (
    <div
      className={`${styles.card} ${isActive ? styles.cardActive : ""} ${
        isCollapsing(vehicle.id) ? styles.cardCollapsing : ""
      }`}
    >
      <button
        type="button"
        className={styles.selectArea}
        onClick={() => onSelect(vehicle.id)}
        aria-pressed={Boolean(isActive)}
      >
        <div className={styles.imageWrapper}>
          <img src={starsImg} alt={vehicle.name} className={styles.image} />
          <div className={styles.imageOverlay} />
          <div className={styles.imageFooter}>
            <div className={styles.vehicleTitle}>
              <h3 className={styles.vehicleName}>{vehicle.name}</h3>
              <p className={styles.vehicleSubtitle}>
                {vehicle.year ? `${vehicle.year} ` : ""}
                {vehicle.make} / {vehicle.model}
              </p>
            </div>
          </div>
        </div>

        <div className={styles.stats}>
          <div className={styles.statItem}>
            <p className={styles.statLabel}>
              <Gauge size={12} /> ODOMETER ({unitSystem === "metric" ? "KM" : "MI"})
            </p>
            <p className={styles.statValue}>
              {latestOdometer !== null ? (
                <NumberOdometer value={formatDistance(latestOdometer, unitSystem)} />
              ) : (
                "---"
              )}
            </p>
          </div>
          <div className={`${styles.statItem} ${styles.statRight}`}>
            <p className={`${styles.statLabel} ${styles.statLabelRight}`}>
              <Zap size={12} /> EFFICIENCY
            </p>
            <p className={`${styles.statValue} ${styles.statValuePrimary}`}>
              {avgMileage !== null && Number(avgMileage) > 0 ? (
                <NumberOdometer value={formatEfficiency(avgMileage, unitSystem, { decimals: 1 })} />
              ) : avgMileage !== null ? (
                <NumberOdometer value={`0 ${unitSystem === "metric" ? "km/L" : "mpg"}`} />
              ) : (
                "—"
              )}
            </p>
          </div>
        </div>
      </button>

      <button
        type="button"
        className={`${styles.actionsToggleBar} ${isActionsOpen ? styles.actionsToggleBarOpen : ""}`}
        aria-expanded={isActionsOpen}
        aria-controls={actionsId}
        aria-label={
          isActionsOpen ? `Hide actions for ${vehicle.name}` : `Show actions for ${vehicle.name}`
        }
        onClick={() => setIsActionsOpen((prev) => !prev)}
      >
        <ChevronDown
          size={14}
          className={`${styles.actionsChevron} ${isActionsOpen ? styles.actionsChevronOpen : ""}`}
        />
      </button>

      <div
        id={actionsId}
        className={`${styles.actionsDrawer} ${isActionsOpen ? styles.actionsDrawerOpen : ""}`}
        aria-hidden={!isActionsOpen}
        inert={!isActionsOpen}
      >
        <div className={styles.actionsDrawerInner}>
          <div className={styles.cardActions}>
            <button
              type="button"
              className={styles.cardActionBtn}
              aria-label={`Edit ${vehicle.name}`}
              title={`Edit ${vehicle.name}`}
              onClick={() => {
                setIsActionsOpen(false);
                openModal("vehicle", vehicle);
              }}
            >
              <Pencil size={14} /> EDIT
            </button>
            <HoldToConfirmButton
              className={`${styles.cardActionBtn} ${styles.cardActionDanger}`}
              aria-label={`Delete ${vehicle.name}`}
              title={`Delete ${vehicle.name}`}
              durationMs={750}
              onConfirm={() => {
                setIsActionsOpen(false);
                triggerCollapse(vehicle.id, () => handleDeleteVehicle(vehicle));
              }}
            >
              <Trash2 size={14} /> HOLD DELETE
            </HoldToConfirmButton>
          </div>
        </div>
      </div>
    </div>
  );
});
