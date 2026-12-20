import { memo } from "react";
import { Zap, Wrench, Banknote, Gauge, PlusCircle } from "lucide-react";
import { FuelLogTable } from "@/EsteCosmos/components/fuelLogTable";
import { ServiceLogTable } from "@/EsteCosmos/components/serviceLogTable";
import { ReclaimLogTable } from "@/EsteCosmos/components/reclaimLogTable";
import { TireHistory } from "@/EsteCosmos/components/diagnosticsPanel";
import { useFleet } from "@/contexts/useFleet";
import { useAnalytics } from "@/contexts/useAnalytics";
import { useModal } from "@/contexts/ui/contexts";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./logsView.module.css";

/**
 * Logs (Blackbox) view — full searchable, filterable ledger for fuel, Berry Reclaim, service, and tires.
 */
export const LogsView = memo(function LogsView() {
  const { openModal } = useModal();
  const {
    selectedVehicle,
    sortedFuelEntries,
    sortedServiceEntries,
    sortedReclaimEntries,
    sortedTireEntries,
  } = useFleet();
  const { lowTirePsi } = useAnalytics();

  return (
    <div className={sharedStyles.viewPad}>
      <h2 className={sharedStyles.viewTitle}>
        BLACKBOX<span className={sharedStyles.viewTitlePrimary}>LOGS</span>
      </h2>

      {!selectedVehicle ? (
        <div className={`${sharedStyles.retroCard} ${styles.emptyCard}`}>
          <p className={styles.emptyText}>Enlist a vehicle to view its full telemetry ledger.</p>
          <button
            type="button"
            className={sharedStyles.retroBtn}
            onClick={() => openModal("vehicle")}
          >
            <PlusCircle size={18} /> ENLIST VEHICLE
          </button>
        </div>
      ) : (
        <>
          <div className={styles.logGrid}>
            <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
              <header className={styles.logCardHeader}>
                <Zap size={20} />
                <span>FUEL LOGS</span>
              </header>
              <FuelLogTable entries={sortedFuelEntries} />
            </div>
            <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
              <header className={`${styles.logCardHeader} ${styles.logCardHeaderThird}`}>
                <Banknote size={20} />
                <span>BERRY RECLAIM</span>
              </header>
              <ReclaimLogTable entries={sortedReclaimEntries} />
            </div>
          </div>
          <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
            <header className={`${styles.logCardHeader} ${styles.logCardHeaderPrimary}`}>
              <Wrench size={20} />
              <span>SERVICE LOGS</span>
            </header>
            <ServiceLogTable entries={sortedServiceEntries} />
          </div>
          <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
            <header className={styles.logCardHeader}>
              <Gauge size={20} />
              <span>TIRE PRESSURE LOGS</span>
            </header>
            <div className={styles.tireCardBody}>
              <TireHistory entries={sortedTireEntries} lowPsi={lowTirePsi} />
            </div>
          </div>
        </>
      )}
    </div>
  );
});

export default LogsView;
