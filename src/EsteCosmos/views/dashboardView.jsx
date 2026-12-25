import { memo, useState, useCallback, useMemo, useEffect } from "react";
import {
  AlertTriangle,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { EsteLogo } from "@/EsteCosmos/components/esteLogo";
import { VehicleCard } from "@/EsteCosmos/components/vehicleCard";
import { FuelLogTable } from "@/EsteCosmos/components/fuelLogTable";
import { ServiceLogTable } from "@/EsteCosmos/components/serviceLogTable";
import {
  HealthIndicator,
  PressureBadge,
  TireHistory,
} from "@/EsteCosmos/components/diagnosticsPanel";
import { HoldToConfirmButton } from "@/ui/holdToConfirmButton";
import { VEHICLE_SPEC_FIELDS } from "@/util/constants";
import { formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import { distanceUnitLabel, formatDistance, formatVolume } from "@/util/units";
import { readVersionedStorage, writeVersionedStorage } from "@/util/storage";
import { useNavigation, useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { useAnalytics } from "@/contexts/useAnalytics";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import diagStyles from "@/EsteCosmos/components/diagnosticsPanel.module.css";
import styles from "./dashboardView.module.css";

const DASHBOARD_TABS = [
  { id: "fuel", label: "FUEL" },
  { id: "maintenance", label: "MAINTENANCE" },
  { id: "tires", label: "TIRES" },
];
const EMPTY_ENTRIES = [];
const DISMISSED_ALERTS_STORAGE_KEY = "este_dismissed_garage_alerts";
const DISMISSED_ALERTS_TTL_MS = 24 * 60 * 60 * 1000;

function getAlertSignature(alert) {
  return `${alert.variant}:${alert.title}`;
}

function isAlertDismissed(record, alert, now) {
  if (!record || typeof record !== "object") return false;
  if (record.signature !== getAlertSignature(alert)) return false;
  return (
    typeof record.dismissedAt === "number" &&
    now - record.dismissedAt < DISMISSED_ALERTS_TTL_MS
  );
}

function formatRemainingSubtitle(remainingMiles, unitSystem) {
  if (remainingMiles === null || remainingMiles === undefined) return null;
  const unit = distanceUnitLabel(unitSystem);
  const absText = formatDistance(Math.abs(remainingMiles), unitSystem);
  return remainingMiles <= 0
    ? `Overdue by ${absText} ${unit}`
    : `${absText} ${unit} remaining`;
}

function getReminderStatus(item, currentOdometer, unitSystem) {
  const parts = [];
  let isDue = false;
  if (
    item.intervalMiles &&
    typeof item.lastServiceOdometer === "number" &&
    currentOdometer !== null
  ) {
    const remaining = Math.round(
      item.intervalMiles - (currentOdometer - item.lastServiceOdometer),
    );
    const unit = distanceUnitLabel(unitSystem);
    if (remaining <= 0) {
      isDue = true;
      parts.push(
        `Overdue ${formatDistance(Math.abs(remaining), unitSystem)} ${unit}`,
      );
    } else {
      parts.push(`${formatDistance(remaining, unitSystem)} ${unit} left`);
    }
  } else if (item.intervalMiles) {
    parts.push(
      `Every ${formatDistance(item.intervalMiles, unitSystem)} ${distanceUnitLabel(unitSystem)}`,
    );
  }

  if (item.dueDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (parseLocalDate(item.dueDate).getTime() - today.getTime()) / 86_400_000,
    );
    if (diffDays < 0) {
      isDue = true;
      parts.push(`${Math.abs(diffDays)}d overdue`);
    } else if (diffDays === 0) {
      isDue = true;
      parts.push("Due today");
    } else {
      parts.push(`${diffDays}d left (${item.dueDate})`);
    }
  }

  return { text: parts.join(" · "), isDue };
}

/**
 * Dashboard (My Garage) view — fleet overview, diagnostics sidebar, custom reminders, and compact recent-5 logs.
 */
export const DashboardView = memo(function DashboardView() {
  const { activeTab, setActiveTab } = useNavigation();
  const { openModal } = useModal();
  const { unitSystem } = useTheme();
  const {
    vehicles,
    selectedVehicleId,
    selectedVehicle,
    sortedFuelEntries,
    sortedServiceEntries,
    sortedTireEntries,
    sortedMaintenanceItems,
    handleSelectVehicle,
    handleDeleteMaintenanceItem,
  } = useFleet();
  const {
    alerts,
    oilHealth,
    tireHealth,
    oilRemainingMiles,
    tireRemainingMiles,
    currentOdometer,
    lowTirePsi,
    mlDiagnostics,
  } = useAnalytics();

  const [dismissedAlerts, setDismissedAlerts] = useState(() =>
    readVersionedStorage(
      DISMISSED_ALERTS_STORAGE_KEY,
      {},
      { maxAgeMs: DISMISSED_ALERTS_TTL_MS },
    ),
  );
  const [now, setNow] = useState(() => Date.now());

  const vehicleKey = selectedVehicleId || "default";

  useEffect(() => {
    const vehicleDismissed = dismissedAlerts?.[vehicleKey];
    if (!vehicleDismissed || typeof vehicleDismissed !== "object") return undefined;

    let nextExpiryMs = Infinity;
    for (const record of Object.values(vehicleDismissed)) {
      if (record && typeof record.dismissedAt === "number") {
        const remaining = record.dismissedAt + DISMISSED_ALERTS_TTL_MS - now;
        if (remaining > 0 && remaining < nextExpiryMs) {
          nextExpiryMs = remaining;
        }
      }
    }
    if (!Number.isFinite(nextExpiryMs)) return undefined;

    const timer = setTimeout(() => setNow(Date.now()), nextExpiryMs);
    return () => clearTimeout(timer);
  }, [dismissedAlerts, vehicleKey, now]);

  const dismissAlert = useCallback(
    (alert) => {
      const dismissedAt = Date.now();
      setNow(dismissedAt);
      setDismissedAlerts((prev) => {
        const base = prev && typeof prev === "object" ? prev : {};
        const next = {
          ...base,
          [vehicleKey]: {
            ...(base[vehicleKey] || {}),
            [alert.id]: {
              signature: getAlertSignature(alert),
              dismissedAt,
            },
          },
        };
        writeVersionedStorage(DISMISSED_ALERTS_STORAGE_KEY, next);
        return next;
      });
    },
    [vehicleKey],
  );

  const visibleAlerts = useMemo(() => {
    const vehicleDismissed = dismissedAlerts?.[vehicleKey] || {};
    return alerts.filter(
      (alert) => !isAlertDismissed(vehicleDismissed[alert.id], alert, now),
    );
  }, [alerts, dismissedAlerts, vehicleKey, now]);

  const fuelForecast = mlDiagnostics?.forecast || null;
  const fuelTankPct = fuelForecast
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            (fuelForecast.nextFillInDays / Math.max(fuelForecast.recentCadenceDays, 1)) * 100,
          ),
        ),
      )
    : 0;
  const fuelForecastDisplay = fuelForecast
    ? fuelForecast.nextFillInDays <= 0
      ? "DUE"
      : `${fuelForecast.nextFillInDays}D`
    : "";
  const fuelForecastSubtitle = fuelForecast
    ? [
        fuelForecast.nextFillDate,
        fuelForecast.expectedGallons > 0
          ? `~${formatVolume(fuelForecast.expectedGallons, unitSystem)}`
          : null,
        fuelForecast.expectedFillCost > 0
          ? formatCurrency(fuelForecast.expectedFillCost)
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  const latestTire = sortedTireEntries.length > 0 ? sortedTireEntries[0] : null;
  const populatedSpecs = VEHICLE_SPEC_FIELDS.filter(
    (field) => !field.multiline && selectedVehicle?.[field.key]?.trim(),
  );
  const vehicleNotes = selectedVehicle?.vehicleNotes?.trim() || "";
  const hasAnySpecs = populatedSpecs.length > 0 || Boolean(vehicleNotes);
  const activeTabIndex = Math.max(
    0,
    DASHBOARD_TABS.findIndex((t) => t.id === activeTab),
  );
  const activeTabLabel = DASHBOARD_TABS[activeTabIndex].label;

  const stepTab = (delta) => {
    const nextIdx =
      (activeTabIndex + delta + DASHBOARD_TABS.length) % DASHBOARD_TABS.length;
    setActiveTab(DASHBOARD_TABS[nextIdx].id);
  };

  return (
    <div className={sharedStyles.viewPad}>
      <header className={sharedStyles.viewHeader}>
        <h1 className={sharedStyles.viewTitle}>
          MY<span className={sharedStyles.viewTitleAccent}>GARAGE</span>
        </h1>
      </header>

      {visibleAlerts.length > 0 && (
        <div className={styles.alertGrid}>
          {visibleAlerts.map((alert) => (
            <div
              key={alert.id}
              role="alert"
              className={`${styles.alertBox} ${
                alert.variant === "destructive"
                  ? styles.alertDestructive
                  : styles.alertWarning
              }`}
            >
              <AlertTriangle className={styles.alertIcon} aria-hidden="true" />
              <div className={styles.alertContent}>
                <h3 className={styles.alertTitle}>{alert.title}</h3>
                <p className={styles.alertDesc}>{alert.description}</p>
              </div>
              <button
                type="button"
                className={styles.alertDismissBtn}
                aria-label={`Dismiss ${alert.title} alert`}
                onClick={() => dismissAlert(alert)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <section className={styles.fleetSection}>
        <div className={styles.sectionHeader}>
          <button
            type="button"
            className={sharedStyles.retroBtn}
            onClick={() => openModal("vehicle")}
          >
            <PlusCircle size={20} /> ADD VEHICLE
          </button>
        </div>

        {vehicles.length === 0 ? (
          <div className={`${sharedStyles.retroCard} ${styles.emptyHangar}`}>
            <EsteLogo size={56} className={styles.emptyHangarIcon} decorative />
            <h3 className={styles.emptyHangarTitle}>NO VEHICLES ADDED</h3>
            <p className={styles.emptyHangarDesc}>
              Add your first vehicle to start tracking fuel, maintenance, tire
              pressure, and reimbursements.
            </p>
            <button
              type="button"
              className={`${sharedStyles.retroBtn} ${styles.emptyHangarBtn}`}
              onClick={() => openModal("vehicle")}
            >
              <PlusCircle size={20} /> ADD FIRST VEHICLE
            </button>
          </div>
        ) : (
          <div className={styles.fleetGrid}>
            {vehicles.map((vehicle) => {
              const isActive = selectedVehicleId === vehicle.id;
              return (
                <VehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  entries={isActive ? sortedFuelEntries : EMPTY_ENTRIES}
                  onSelect={handleSelectVehicle}
                  isActive={isActive}
                />
              );
            })}
          </div>
        )}
      </section>

      {selectedVehicle && (
        <div className={styles.dashboardDetail}>
          <div className={styles.tabsPanel}>
            {/* Mobile Tab Carousel */}
            <div className={styles.tabCarousel}>
              <button
                type="button"
                className={styles.carouselBtn}
                aria-label="Previous tab"
                onClick={() => stepTab(-1)}
              >
                <ChevronLeft size={24} />
              </button>
              <div
                className={`${styles.tabBtn} ${styles.tabBtnActive} ${styles.carouselLabel}`}
              >
                {activeTabLabel}
              </div>
              <button
                type="button"
                className={styles.carouselBtn}
                aria-label="Next tab"
                onClick={() => stepTab(1)}
              >
                <ChevronRight size={24} />
              </button>
            </div>

            {/* Desktop Tab List */}
            <div className={styles.tabList}>
              {DASHBOARD_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ""}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "fuel" && (
              <FuelLogTable entries={sortedFuelEntries} compact />
            )}
            {activeTab === "maintenance" && (
              <ServiceLogTable entries={sortedServiceEntries} compact />
            )}
            {activeTab === "tires" && (
              <TireHistory
                entries={sortedTireEntries}
                compact
                lowPsi={lowTirePsi}
              />
            )}
          </div>

          <aside className={styles.diagnosticsAside}>
            <div
              className={`${sharedStyles.retroCard} ${styles.diagnosticsCard}`}
            >
              <h3 className={styles.diagnosticsTitle}>DIAGNOSTICS</h3>
              <div className={styles.diagnosticsBody}>
                <HealthIndicator
                  label="ENGINE OIL"
                  value={oilHealth}
                  subtitle={formatRemainingSubtitle(
                    oilRemainingMiles,
                    unitSystem,
                  )}
                />
                <HealthIndicator
                  label="TIRE ROTATION"
                  value={tireHealth}
                  subtitle={formatRemainingSubtitle(
                    tireRemainingMiles,
                    unitSystem,
                  )}
                />
                {fuelForecast && (
                  <HealthIndicator
                    label="NEXT FILL-UP (EST.)"
                    value={fuelTankPct}
                    displayValue={fuelForecastDisplay}
                    subtitle={fuelForecastSubtitle}
                  />
                )}
                <div className={diagStyles.hullSection}>
                  <h4 className={diagStyles.hullTitle}>
                    TIRE PRESSURE TELEMETRY
                  </h4>
                  {latestTire ? (
                    <div className={diagStyles.pressureGrid}>
                      <PressureBadge
                        label="FRONT LEFT"
                        val={latestTire.frontLeft}
                        lowPsi={lowTirePsi}
                        unitSystem={unitSystem}
                      />
                      <PressureBadge
                        label="FRONT RIGHT"
                        val={latestTire.frontRight}
                        lowPsi={lowTirePsi}
                        unitSystem={unitSystem}
                      />
                      <PressureBadge
                        label="REAR LEFT"
                        val={latestTire.rearLeft}
                        lowPsi={lowTirePsi}
                        unitSystem={unitSystem}
                      />
                      <PressureBadge
                        label="REAR RIGHT"
                        val={latestTire.rearRight}
                        lowPsi={lowTirePsi}
                        unitSystem={unitSystem}
                      />
                    </div>
                  ) : (
                    <p className={diagStyles.hullNoData}>
                      No tire pressure data logged.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`${sharedStyles.retroCard} ${styles.remindersCard}`}
            >
              <div className={styles.remindersHeader}>
                <h3 className={styles.remindersTitle}>REMINDERS</h3>
                <button
                  type="button"
                  className={styles.reminderAddBtn}
                  onClick={() => openModal("reminder")}
                >
                  + ADD
                </button>
              </div>
              {sortedMaintenanceItems.length === 0 ? (
                <p className={styles.remindersEmpty}>
                  Add custom schedules like air filter, brakes, coolant, or
                  registration.
                </p>
              ) : (
                <ul className={styles.remindersList}>
                  {sortedMaintenanceItems.map((item) => {
                    const status = getReminderStatus(
                      item,
                      currentOdometer,
                      unitSystem,
                    );
                    return (
                      <li
                        key={item.id}
                        className={`${styles.reminderItem} ${
                          status.isDue ? styles.reminderDue : ""
                        }`}
                      >
                        <div className={styles.reminderInfo}>
                          <span className={styles.reminderName}>
                            {item.name}
                          </span>
                          {status.text && (
                            <span className={styles.reminderStatus}>
                              {status.text}
                            </span>
                          )}
                        </div>
                        <div className={styles.reminderActions}>
                          <button
                            type="button"
                            className={styles.reminderIconBtn}
                            aria-label={`Edit reminder ${item.name}`}
                            onClick={() => openModal("reminder", item)}
                          >
                            <Pencil size={13} />
                          </button>
                          <HoldToConfirmButton
                            className={`${styles.reminderIconBtn} ${styles.reminderDangerBtn}`}
                            aria-label={`Delete reminder ${item.name}`}
                            durationMs={600}
                            onConfirm={() => handleDeleteMaintenanceItem(item)}
                          >
                            <Trash2 size={13} />
                          </HoldToConfirmButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div
              className={`${sharedStyles.retroCard} ${styles.remindersCard}`}
            >
              <div className={styles.remindersHeader}>
                <h3 className={styles.remindersTitle}>VEHICLE INFO</h3>
                <button
                  type="button"
                  className={styles.reminderAddBtn}
                  aria-label={hasAnySpecs ? "Edit vehicle info" : "Add vehicle info"}
                  onClick={() => openModal("specs", selectedVehicle)}
                >
                  {hasAnySpecs ? "EDIT" : "+ ADD"}
                </button>
              </div>
              {!hasAnySpecs ? (
                <p className={styles.remindersEmpty}>
                  Save oil type, oil filter #, air/cabin filters, tire size, and notes.
                </p>
              ) : (
                <div className={styles.specsBody}>
                  {populatedSpecs.length > 0 && (
                    <dl className={styles.specsGrid}>
                      {populatedSpecs.map((field) => (
                        <div key={field.key} className={styles.specItem}>
                          <dt className={styles.specLabel}>{field.label}</dt>
                          <dd className={styles.specValue}>{selectedVehicle[field.key]}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {vehicleNotes && (
                    <div className={styles.specNotesBox}>
                      <span className={styles.specLabel}>OTHER SPECS &amp; NOTES</span>
                      <p className={styles.specNotesText}>{vehicleNotes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
});

export default DashboardView;
