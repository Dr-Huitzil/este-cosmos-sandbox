import { memo, useState } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import {
  distanceForInput,
  distanceUnitLabel,
  volumeForInput,
  volumeUnitLabel,
} from "@/util/units";
import { Modal } from "@/ui/modal";
import { FormError } from "@/ui/formError";
import { FloatingField } from "@/ui/floatingField";

/**
 * Modal for creating or editing a fleet fuel telemetry entry.
 * Uses the active unit system from Settings (stored canonically as mi/gal).
 * Note: price-per-unit input is intentionally omitted to avoid pump rounding drift.
 */
export const FuelLogModal = memo(function FuelLogModal() {
  const { activeModal, closeModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleAddFuelLog, handleUpdateFuelLog, sortedFuelEntries } = useFleet();
  const [formError, setFormError] = useState("");

  const editingFuelLog = activeModal?.type === "fuel" ? activeModal.entry : null;
  const isEditing = Boolean(editingFuelLog);
  const [fullTank, setFullTank] = useState(
    editingFuelLog ? Boolean(editingFuelLog.isFull) : true,
  );

  const distUnit = distanceUnitLabel(unitSystem).toUpperCase();
  const volUnit = volumeUnitLabel(unitSystem).toUpperCase();

  // "Memory" feature: find unique previous gas stations and the most recent one
  const previousStations = [
    ...new Set(sortedFuelEntries.map((e) => e.gasStation).filter((s) => s && s.trim())),
  ];
  const lastStation = editingFuelLog?.gasStation ?? sortedFuelEntries[0]?.gasStation ?? "";

  const onSubmit = (e) => {
    setFormError("");
    const fd = new FormData(e.currentTarget);
    const odo = parseFloat(fd.get("odometer"));
    const qty = parseFloat(fd.get("quantity"));
    if (!Number.isFinite(odo) || odo < 0) {
      e.preventDefault();
      setFormError(`Enter a valid odometer reading (${distUnit}).`);
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      e.preventDefault();
      setFormError(`Enter a fuel volume greater than 0 (${volUnit}).`);
      return;
    }
    if (isEditing) handleUpdateFuelLog(editingFuelLog.id, e);
    else handleAddFuelLog(e);
  };

  return (
    <Modal
      titleId="fuel-modal-title"
      title={isEditing ? "EDIT FUEL LOG" : "ADD FUEL LOG"}
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FormError message={formError} />
        <div className={styles.fieldRow}>
          <FloatingField
            id="fuel-day"
            name="day"
            type="date"
            label="DATE"
            defaultValue={editingFuelLog?.day || getLocalDateString()}
            required
          />
          <FloatingField
            id="fuel-odometer"
            name="odometer"
            type="number"
            label={`ODOMETER (${distUnit})`}
            min="0"
            defaultValue={distanceForInput(editingFuelLog?.odometer, unitSystem)}
            required
          />
        </div>

        <FloatingField
          id="fuel-station"
          name="gasStation"
          label="GAS STATION"
          placeholder="VALERO / SHELL / BP"
          defaultValue={lastStation}
          list="previous-stations"
        >
          <datalist id="previous-stations">
            {previousStations.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </FloatingField>
        <div className={styles.fieldRow}>
          <FloatingField
            id="fuel-quantity"
            name="quantity"
            type="number"
            label={`VOLUME (${volUnit})`}
            step={unitSystem === "metric" ? "0.01" : "0.001"}
            min="0.001"
            defaultValue={volumeForInput(editingFuelLog?.fuelQuantity, unitSystem)}
            required
          />
          <FloatingField
            id="fuel-total-price"
            name="totalPrice"
            type="number"
            label="TOTAL COST ($)"
            step="0.01"
            min="0"
            defaultValue={editingFuelLog?.totalPrice ?? ""}
          />
        </div>
        <FloatingField
          as="textarea"
          id="fuel-notes"
          name="notes"
          label="NOTES"
          rows={2}
          placeholder="Highway trip, grade, promo discount..."
          defaultValue={editingFuelLog?.notes || ""}
          maxLength={500}
        />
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
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitPrimary}`}>
          {isEditing ? "SAVE CHANGES" : "RECORD FUEL LOG"}
        </button>
      </form>
    </Modal>
  );
});

export default FuelLogModal;
