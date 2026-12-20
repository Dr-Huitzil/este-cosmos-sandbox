import { memo, useState, useEffect } from "react";
import styles from "../esteCosmos.module.css";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { useToast } from "@/hooks/use-toast";
import { readVersionedStorage, writeVersionedStorage } from "../../util/storage";

const EPA_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Modal to add or edit a vehicle. Uses EPA API for Year -> Make -> Model
 * with automatic/manual offline fallback so creation always works offline.
 */
export const VehicleModal = memo(function VehicleModal() {
  const { handleCloseNewVehicle, editingVehicle } = useUI();
  const { handleAddVehicle, handleUpdateVehicle } = useFleet();
  const { toast } = useToast();

  const isEditing = Boolean(editingVehicle);

  const [availableYears, setAvailableYears] = useState([]);
  const [availableMakes, setAvailableMakes] = useState([]);
  const [availableModels, setAvailableModels] = useState([]);

  const [year, setYear] = useState(editingVehicle ? String(editingVehicle.year || "") : "");
  const [make, setMake] = useState(editingVehicle?.make || "");
  const [model, setModel] = useState(editingVehicle?.model || "");
  const [manualMode, setManualMode] = useState(isEditing || (typeof navigator !== "undefined" && !navigator.onLine));

  const [loading, setLoading] = useState({
    years: false,
    makes: false,
    models: false,
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleCloseNewVehicle();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseNewVehicle]);

  // Fetch Years on mount (only when using EPA lookup mode)
  useEffect(() => {
    if (manualMode) return;
    const controller = new AbortController();
    const fetchYears = async () => {
      setLoading((prev) => ({ ...prev, years: true }));
      try {
        const cachedYears = readVersionedStorage("epa_vehicle_years", null, {
          maxAgeMs: EPA_CACHE_TTL_MS,
        });
        if (Array.isArray(cachedYears) && cachedYears.length > 0) {
          setAvailableYears(cachedYears);
          return;
        }

        const res = await fetch(
          "https://www.fueleconomy.gov/ws/rest/vehicle/menu/year",
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        const data = await res.json();
        const items = Array.isArray(data.menuItem)
          ? data.menuItem
          : data.menuItem
            ? [data.menuItem]
            : [];
        setAvailableYears(items);
        writeVersionedStorage("epa_vehicle_years", items);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Error fetching years:", error);
        setManualMode(true);
        toast({
          variant: "destructive",
          title: "OFFLINE / API UNAVAILABLE",
          description: "Switched to manual vehicle entry.",
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading((prev) => ({ ...prev, years: false }));
        }
      }
    };
    fetchYears();
    return () => controller.abort();
  }, [manualMode, toast]);

  // Fetch Makes when Year changes
  useEffect(() => {
    if (manualMode || !year) {
      if (!manualMode) {
        setAvailableMakes([]);
        setMake("");
      }
      return;
    }
    const controller = new AbortController();
    const fetchMakes = async () => {
      setLoading((prev) => ({ ...prev, makes: true }));
      try {
        const res = await fetch(
          `https://www.fueleconomy.gov/ws/rest/vehicle/menu/make?year=${encodeURIComponent(year)}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        const data = await res.json();
        const items = Array.isArray(data.menuItem)
          ? data.menuItem
          : data.menuItem
            ? [data.menuItem]
            : [];
        setAvailableMakes(items);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Error fetching makes:", error);
        setManualMode(true);
        toast({
          variant: "destructive",
          title: "API UNAVAILABLE",
          description: "Switched to manual vehicle entry.",
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading((prev) => ({ ...prev, makes: false }));
        }
      }
    };
    fetchMakes();
    return () => controller.abort();
  }, [manualMode, year, toast]);

  // Fetch Models when Make changes
  useEffect(() => {
    if (manualMode || !make || !year) {
      if (!manualMode) {
        setAvailableModels([]);
        setModel("");
      }
      return;
    }
    const controller = new AbortController();
    const fetchModels = async () => {
      setLoading((prev) => ({ ...prev, models: true }));
      try {
        const res = await fetch(
          `https://www.fueleconomy.gov/ws/rest/vehicle/menu/model?year=${encodeURIComponent(year)}&make=${encodeURIComponent(make)}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        const data = await res.json();
        const items = Array.isArray(data.menuItem)
          ? data.menuItem
          : data.menuItem
            ? [data.menuItem]
            : [];
        setAvailableModels(items);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Error fetching models:", error);
        setManualMode(true);
        toast({
          variant: "destructive",
          title: "API UNAVAILABLE",
          description: "Switched to manual vehicle entry.",
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading((prev) => ({ ...prev, models: false }));
        }
      }
    };
    fetchModels();
    return () => controller.abort();
  }, [manualMode, make, year, toast]);

  const onSubmit = isEditing
    ? (e) => handleUpdateVehicle(editingVehicle.id, e)
    : handleAddVehicle;

  return (
    <div className={styles.modalOverlay} onClick={handleCloseNewVehicle}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-modal-title"
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="vehicle-modal-title" className={styles.modalTitle}>
          {isEditing ? "EDIT VEHICLE" : "ENLIST VEHICLE"}
        </h2>
        <form onSubmit={onSubmit} className={styles.modalForm}>
          <div className={styles.fieldGroup}>
            <label htmlFor="vehicle-name" className={styles.label}>VEHICLE NAME</label>
            <input
              id="vehicle-name"
              name="name"
              placeholder="THOUSAND SUNNY"
              defaultValue={editingVehicle?.name || ""}
              required
              className={styles.input}
            />
          </div>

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
                <label htmlFor="vehicle-year-input" className={styles.label}>YEAR (ERA)</label>
                <input
                  id="vehicle-year-input"
                  name="year"
                  type="number"
                  min="1900"
                  max={new Date().getFullYear() + 2}
                  required
                  className={styles.input}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2024"
                />
              </div>
              <div className={styles.fieldRow}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vehicle-make-input" className={styles.label}>MAKE</label>
                  <input
                    id="vehicle-make-input"
                    name="make"
                    required
                    className={styles.input}
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    placeholder="Toyota"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vehicle-model-input" className={styles.label}>MODEL</label>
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
                <label htmlFor="vehicle-year-select" className={styles.label}>YEAR (ERA)</label>
                <select
                  id="vehicle-year-select"
                  name="year"
                  required
                  className={styles.select}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                >
                  <option value="">
                    {loading.years ? "SCANNING YEARS..." : "SELECT YEAR"}
                  </option>
                  {availableYears.map((y) => (
                    <option key={y.value} value={y.value}>
                      {y.text}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vehicle-make-select" className={styles.label}>MAKE</label>
                  <select
                    id="vehicle-make-select"
                    name="make"
                    required
                    className={styles.select}
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    disabled={!year || loading.makes}
                  >
                    <option value="">
                      {!year
                        ? "AWAITING YEAR"
                        : loading.makes
                          ? "SCANNING..."
                          : "SELECT MAKE"}
                    </option>
                    {availableMakes.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.text}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vehicle-model-select" className={styles.label}>MODEL</label>
                  <select
                    id="vehicle-model-select"
                    name="model"
                    required
                    className={styles.select}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    disabled={!make || loading.models}
                  >
                    <option value="">
                      {!make
                        ? "AWAITING MAKE"
                        : loading.models
                          ? "SCANNING..."
                          : "SELECT MODEL"}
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

          <button
            type="submit"
            className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}
          >
            {isEditing ? "SAVE CHANGES" : "COMMISSION VEHICLE"}
          </button>
        </form>
      </div>
    </div>
  );
});
