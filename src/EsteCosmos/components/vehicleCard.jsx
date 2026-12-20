import { memo, useMemo } from "react";
import { Gauge, Zap, Pencil, Trash2 } from "lucide-react";
import { calculateAverageMPG, sortFuelEntries } from "../../util/fuel-utils";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import styles from "./vehicleCard.module.css";
import starsImg from "../../assets/images/stars.jpg";

/**
 * Displays a single vehicle card with latest odometer and average efficiency.
 * Wrapped in React.memo so it only re-renders when props change.
 * @param {{ vehicle: object, entries: Array, onSelect: function, isActive?: boolean }} props
 */
export const VehicleCard = memo(function VehicleCard({
  vehicle,
  entries,
  onSelect,
  isActive,
}) {
  const { handleEditVehicle } = useUI();
  const { handleDeleteVehicle } = useFleet();

  const latestEntry = useMemo(() => {
    if (!isActive || entries.length === 0) return null;
    return sortFuelEntries(entries)[0];
  }, [entries, isActive]);

  const avgMileage = useMemo(() => {
    if (!isActive) return null;
    return calculateAverageMPG(entries);
  }, [entries, isActive]);

  return (
    <div className={`${styles.card} ${isActive ? styles.cardActive : ""}`}>
      <button
        type="button"
        className={styles.selectArea}
        onClick={() => onSelect(vehicle.id)}
        aria-pressed={Boolean(isActive)}
      >
        <div className={styles.imageWrapper}>
          <img
            src={starsImg}
            alt={vehicle.name}
            className={styles.image}
          />
          <div className={styles.imageOverlay} />
          <div className={styles.imageFooter}>
            <div className={styles.vehicleTitle}>
              <h3 className={styles.vehicleName}>{vehicle.name}</h3>
              <p className={styles.vehicleSubtitle}>
                {vehicle.year ? `${vehicle.year} ` : ""}{vehicle.make} / {vehicle.model}
              </p>
            </div>
          </div>
        </div>

        <div className={styles.stats}>
          <div className={styles.statItem}>
            <p className={styles.statLabel}>
              <Gauge size={12} /> ODOMETER
            </p>
            <p className={styles.statValue}>
              {latestEntry ? latestEntry.odometer.toLocaleString() : "---"}
            </p>
          </div>
          <div className={`${styles.statItem} ${styles.statRight}`}>
            <p className={`${styles.statLabel} ${styles.statLabelRight}`}>
              <Zap size={12} /> EFFICIENCY
            </p>
            <p className={`${styles.statValue} ${styles.statValuePrimary}`}>
              {avgMileage !== null ? `${avgMileage} mpg` : "—"}
            </p>
          </div>
        </div>
      </button>

      <div className={styles.cardActions}>
        <button
          type="button"
          className={styles.cardActionBtn}
          aria-label={`Edit ${vehicle.name}`}
          title={`Edit ${vehicle.name}`}
          onClick={() => handleEditVehicle(vehicle)}
        >
          <Pencil size={14} /> EDIT
        </button>
        <button
          type="button"
          className={`${styles.cardActionBtn} ${styles.cardActionDanger}`}
          aria-label={`Delete ${vehicle.name}`}
          title={`Delete ${vehicle.name}`}
          onClick={() => handleDeleteVehicle(vehicle)}
        >
          <Trash2 size={14} /> DELETE
        </button>
      </div>
    </div>
  );
});
