import { memo, useState, useCallback } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { useToast } from "@/hooks/use-toast";
import { useEpaMenu } from "@/hooks/useEpaMenu";
import {
  DEFAULT_LOW_TIRE_PSI,
  DEFAULT_OIL_INTERVAL_MILES,
  DEFAULT_TIRE_ROTATION_INTERVAL_MILES,
  FUEL_TYPES,
} from "@/util/constants";
import {
  distanceForInput,
  distanceUnitLabel,
  pressureForInput,
  pressureUnitLabel,
  volumeForInput,
  volumeUnitLabel,
} from "@/util/units";
import { Modal } from "@/ui/modal";
import { FormError } from "@/ui/formError";

const EPA_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Modal to add or edit a vehicle. Uses EPA API for Year -> Make -> Model
 * with automatic/manual offline fallback so creation always works offline.
 */
export const VehicleModal = memo(function VehicleModal() {
  const { activeModal, closeModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleAddVehicle, handleUpdateVehicle } = useFleet();
  const { toast } = useToast();
  const [formError, setFormError] = useState("");
  const distUnit = distanceUnitLabel(unitSystem).toUpperCase();
  const volUnit = volumeUnitLabel(unitSystem).toUpperCase();
  const psiUnit = pressureUnitLabel(unitSystem).toUpperCase();

  const editingVehicle = activeModal?.type === "vehicle" ? activeModal.entry : null;
  const isEditing = Boolean(editingVehicle);

  const [year, setYear] = useState(editingVehicle ? String(editingVehicle.year || "") : "");
  const [make, setMake] = useState(editingVehicle?.make || "");
  const [model, setModel] = useState(editingVehicle?.model || "");
  const [manualMode, setManualMode] = useState(
    isEditing || (typeof navigator !== "undefined" && !navigator.onLine),
  );

  const handleApiError = useCallback(() => {
    setManualMode(true);
    toast({
      variant: "destructive",
      title: "OFFLINE / API UNAVAILABLE",
      description: "Switched to manual vehicle entry.",
    });
  }, [toast]);

  const { items: availableYears, loading: loadingYears, source: yearSource } = useEpaMenu("year", {
    enabled: !manualMode,
    cacheKey: "epa_vehicle_years",
    cacheTtlMs: EPA_CACHE_TTL_MS,
    onError: handleApiError,
  });

  const { items: availableMakes, loading: loadingMakes, source: makeSource } = useEpaMenu(
    year ? `make?year=${encodeURIComponent(year)}` : null,
    {
      enabled: !manualMode && Boolean(year),
      cacheKey: year ? `vehicle_makes_${year}` : null,
      cacheTtlMs: EPA_CACHE_TTL_MS,
      onError: handleApiError,
    },
  );

  const { items: availableModels, loading: loadingModels } = useEpaMenu(
    year && make
      ? `model?year=${encodeURIComponent(year)}&make=${encodeURIComponent(make)}`
      : null,
    { enabled: !manualMode && Boolean(year && make), onError: handleApiError },
  );

  const usingFallback = !manualMode && (makeSource === "nhtsa" || yearSource === "local");

  const handleYearChange = (e) => {
    const nextYear = e.target.value;
    setYear(nextYear);
    if (!manualMode) {
      setMake("");
      setModel("");
    }
  };

  const handleMakeChange = (e) => {
    const nextMake = e.target.value;
    setMake(nextMake);
    if (!manualMode) {
      setModel("");
    }
  };

  const onSubmit = (e) => {
    setFormError("");
    const fd = new FormData(e.currentTarget);
    if (!String(fd.get("make") ?? "").trim() || !String(fd.get("model") ?? "").trim()) {
      e.preventDefault();
      setFormError("Make and model are required.");
      return;
    }
    if (isEditing) handleUpdateVehicle(editingVehicle.id, e);
    else handleAddVehicle(e);
  };

  return (
    <Modal
      titleId="vehicle-modal-title"
      title={isEditing ? "EDIT VEHICLE" : "ENLIST VEHICLE"}
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FormError message={formError} />
        <div className={styles.fieldGroup}>
          <label htmlFor="vehicle-name" className={styles.label}>
            VEHICLE NAME
          </label>
          <input
            id="vehicle-name"
            name="name"
            placeholder="THOUSAND SUNNY"
            defaultValue={editingVehicle?.name || ""}
            required
            className={styles.input}
          />
        </div>

        {usingFallback && (
          <p
            style={{
              margin: 0,
              fontSize: "0.6875rem",
              fontWeight: 700,
              color: "hsl(var(--muted-foreground))",
            }}
          >
            EPA catalog is currently in maintenance — using NHTSA vehicle directory.
          </p>
        )}

        <div className={styles.checkRow}>
          <input
            id="vehicle-manual-mode"
            type="checkbox"
            checked={manualMode}
            onChange={(e) => setManualMode(e.target.checked)}
            className={styles.check}
          />
          <label htmlFor="vehicle-manual-mode" className={styles.label}>
            ENTER MANUALLY (OFFLINE)
          </label>
        </div>

        {manualMode ? (
          <>
            <div className={styles.fieldGroup}>
              <label htmlFor="vehicle-year-input" className={styles.label}>
                YEAR (ERA)
              </label>
              <input
                id="vehicle-year-input"
                name="year"
                type="number"
                min="1900"
                max={new Date().getFullYear() + 2}
                required
                className={styles.input}
                value={year}
                onChange={handleYearChange}
                placeholder="2024"
              />
            </div>
            <div className={styles.fieldRow}>
              <div className={styles.fieldGroup}>
                <label htmlFor="vehicle-make-input" className={styles.label}>
                  MAKE
                </label>
                <input
                  id="vehicle-make-input"
                  name="make"
                  required
                  className={styles.input}
                  value={make}
                  onChange={handleMakeChange}
                  placeholder="Toyota"
                />
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="vehicle-model-input" className={styles.label}>
                  MODEL
                </label>
                <input
                  id="vehicle-model-input"
                  name="model"
                  required
                  className={styles.input}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Camry"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.fieldGroup}>
              <label htmlFor="vehicle-year-select" className={styles.label}>
                YEAR (ERA)
              </label>
              <select
                id="vehicle-year-select"
                name="year"
                required
                className={styles.select}
                value={year}
                onChange={handleYearChange}
              >
                <option value="">{loadingYears ? "SCANNING YEARS..." : "SELECT YEAR"}</option>
                {availableYears.map((y) => (
                  <option key={y.value} value={y.value}>
                    {y.text}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.fieldGroup}>
                <label htmlFor="vehicle-make-select" className={styles.label}>
                  MAKE
                </label>
                <select
                  id="vehicle-make-select"
                  name="make"
                  required
                  className={styles.select}
                  value={make}
                  onChange={handleMakeChange}
                  disabled={!year || loadingMakes}
                >
                  <option value="">
                    {!year ? "AWAITING YEAR" : loadingMakes ? "SCANNING..." : "SELECT MAKE"}
                  </option>
                  {availableMakes.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.text}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="vehicle-model-select" className={styles.label}>
                  MODEL
                </label>
                <select
                  id="vehicle-model-select"
                  name="model"
                  required
                  className={styles.select}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  disabled={!make || loadingModels}
                >
                  <option value="">
                    {!make ? "AWAITING MAKE" : loadingModels ? "SCANNING..." : "SELECT MODEL"}
                  </option>
                  {availableModels.map((md) => (
                    <option key={md.value} value={md.value}>
                      {md.text}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        <div className={styles.fieldRow}>
          <div className={styles.fieldGroup}>
            <label htmlFor="vehicle-oil-interval" className={styles.label}>
              OIL INTERVAL ({distUnit})
            </label>
            <input
              id="vehicle-oil-interval"
              name="oilIntervalMiles"
              type="number"
              min="100"
              step="100"
              defaultValue={distanceForInput(
                editingVehicle?.oilIntervalMiles ?? DEFAULT_OIL_INTERVAL_MILES,
                unitSystem,
              )}
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="vehicle-rotation-interval" className={styles.label}>
              ROTATION INT. ({distUnit})
            </label>
            <input
              id="vehicle-rotation-interval"
              name="tireRotationIntervalMiles"
              type="number"
              min="100"
              step="100"
              defaultValue={distanceForInput(
                editingVehicle?.tireRotationIntervalMiles ?? DEFAULT_TIRE_ROTATION_INTERVAL_MILES,
                unitSystem,
              )}
              className={styles.input}
            />
          </div>
        </div>

        <div className={styles.fieldRow}>
          <div className={styles.fieldGroup}>
            <label htmlFor="vehicle-target-psi" className={styles.label}>
              LOW TIRE ALERT ({psiUnit})
            </label>
            <input
              id="vehicle-target-psi"
              name="targetPsi"
              type="number"
              min="0.5"
              step={unitSystem === "metric" ? "0.05" : "0.5"}
              defaultValue={pressureForInput(
                editingVehicle?.targetPsi ?? DEFAULT_LOW_TIRE_PSI,
                unitSystem,
              )}
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="vehicle-tank-capacity" className={styles.label}>
              TANK SIZE ({volUnit})
            </label>
            <input
              id="vehicle-tank-capacity"
              name="tankCapacity"
              type="number"
              min="0.5"
              step="0.1"
              placeholder="Optional"
              defaultValue={volumeForInput(editingVehicle?.tankCapacity, unitSystem)}
              className={styles.input}
            />
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="vehicle-fuel-type" className={styles.label}>
            FUEL TYPE
          </label>
          <select
            id="vehicle-fuel-type"
            name="fuelType"
            defaultValue={editingVehicle?.fuelType || ""}
            className={styles.select}
          >
            <option value="">UNSPECIFIED</option>
            {FUEL_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {ft.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          {isEditing ? "SAVE CHANGES" : "COMMISSION VEHICLE"}
        </button>
      </form>
    </Modal>
  );
});

export default VehicleModal;
