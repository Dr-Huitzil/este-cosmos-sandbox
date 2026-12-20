import { memo } from "react";
import { Zap, Wrench, Banknote } from "lucide-react";
import { FuelLogTable } from "@/EsteCosmos/components/fuelLogTable";
import { ServiceLogTable } from "@/EsteCosmos/components/serviceLogTable";
import { ReclaimLogTable } from "@/EsteCosmos/components/reclaimLogTable";
import { useFleet } from "@/contexts/useFleet";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./logsView.module.css";

/**
 * Logs view - full fuel, reimbursement, and service history tables.
 */
export const LogsView = memo(function LogsView() {
  const { sortedFuelEntries, sortedServiceEntries, sortedReclaimEntries } = useFleet();

  return (
    <div className={sharedStyles.viewPad}>
      <h2 className={sharedStyles.viewTitle}>
        MAINTENANCE<span className={sharedStyles.viewTitlePrimary}>LOGS</span>
      </h2>
      <div className={styles.logGrid}>
        <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
          <header className={styles.logCardHeader}>
            <Zap size={20} />
            <span>FUEL CONSUMPTION</span>
          </header>
          <FuelLogTable entries={sortedFuelEntries} />
        </div>
        <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
          <header className={`${styles.logCardHeader} ${styles.logCardHeaderThird}`}>
            <Banknote size={20} />
            <span>REIMBURSEMENT LOGS</span>
          </header>
          <ReclaimLogTable entries={sortedReclaimEntries} />
        </div>
      </div>
      <div className={`${sharedStyles.retroCard} ${styles.logCard}`}>
        <header className={`${styles.logCardHeader} ${styles.logCardHeaderPrimary}`}>
          <Wrench size={20} />
          <span>REPAIR LOGS</span>
        </header>
        <ServiceLogTable entries={sortedServiceEntries} />
      </div>
    </div>
  );
});

export default LogsView;
