import { memo, useEffect, useState } from "react";
import styles from "../esteCosmos.module.css";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { getLocalDateString } from "../../util/fuel-utils";

/**
 * Modal for creating or editing a fleet fuel telemetry entry.
 */
export const FuelLogModal = memo(function FuelLogModal() {
  const { handleCloseFuelLog, editingFuelLog } = useUI();
  const { handleAddFuelLog, handleUpdateFuelLog, sortedFuelEntries } = useFleet();

  const isEditing = Boolean(editingFuelLog);
  const [fullTank, setFullTank] = useState(
    editingFuelLog ? Boolean(editingFuelLog.isFull) : true
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleCloseFuelLog();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseFuelLog]);

  // "Memory" feature: find unique previous gas stations and the most recent one
  const previousStations = [
    ...new Set(
      sortedFuelEntries.map((e) => e.gasStation).filter((s) => s && s.trim()),
    ),
  ];
  const lastStation = editingFuelLog?.gasStation ?? sortedFuelEntries[0]?.gasStation ?? "";

  const onSubmit = isEditing
    ? (e) => handleUpdateFuelLog(editingFuelLog.id, e)
    : handleAddFuelLog;

  return (
    <div className={styles.modalOverlay} onClick={handleCloseFuelLog}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fuel-modal-title"
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="fuel-modal-title" className={styles.modalTitle}>
          {isEditing ? "EDIT FUEL LOG" : "FUEL SYNTHESIS"}
        </h2>
        <form onSubmit={onSubmit} className={styles.modalForm}>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="fuel-day" className={styles.label}>DATE</label>
              <input
                id="fuel-day"
                name="day"
                type="date"
                defaultValue={editingFuelLog?.day || getLocalDateString()}
                required
                className={styles.input}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="fuel-odometer" className={styles.label}>ODOMETER</label>
              <input
                id="fuel-odometer"
                name="odometer"
                type="number"
                defaultValue={editingFuelLog?.odometer ?? ""}
                required
                className={styles.input}
              />
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="fuel-station" className={styles.label}>GAS STATION</label>
            <input
              id="fuel-station"
              name="gasStation"
              placeholder="VALERO / SHELL / BP"
              className={styles.input}
              defaultValue={lastStation}
              list="previous-stations"
            />
            <datalist id="previous-stations">
              {previousStations.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="fuel-quantity" className={styles.label}>VOLUME (G)</label>
              <input
                id="fuel-quantity"
                name="quantity"
                type="number"
                step="0.001"
                defaultValue={editingFuelLog?.fuelQuantity ?? ""}
                required
                className={styles.input}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="fuel-total-price" className={styles.label}>TOTAL COST ($)</label>
              <input
                id="fuel-total-price"
                name="totalPrice"
                type="number"
                step="0.01"
                defaultValue={editingFuelLog?.totalPrice ?? ""}
                className={styles.input}
              />
            </div>
          </div>
          <div className={styles.checkRow}>
            <input
              id="fullTank"
              name="isFull"
              type="checkbox"
              checked={fullTank}
              onChange={(e) => setFullTank(e.target.checked)}
              className={styles.check}
            />
            <label htmlFor="fullTank" className={styles.label}>
              FULL TANK
            </label>
          </div>
          <button
            type="submit"
            className={`${styles.retroBtn} ${styles.modalSubmitPrimary}`}
          >
            {isEditing ? "SAVE CHANGES" : "RECORD TELEMETRY"}
          </button>
        </form>
      </div>
    </div>
  );
});
