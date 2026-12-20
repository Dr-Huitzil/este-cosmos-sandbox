import { memo, useMemo, useState } from "react";
import { MapPin, Zap } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, calculateMPG, parseLocalDate } from "@/util/fuel-utils";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { PageSizeSelect, RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "./fuelLogTable.module.css";

/**
 * Render a table of pre-sorted fuel log entries with edit and delete actions.
 */
export const FuelLogTable = memo(function FuelLogTable({ entries = [] }) {
  const { openModal } = useModal();
  const { handleDeleteFuelLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("5");

  const displayedRows = useMemo(() => {
    const slice = pageSize === "all" ? entries : entries.slice(0, parseInt(pageSize, 10));
    // Compute MPG once per displayed entry instead of once for mobile and once for desktop
    return slice.map((entry) => ({
      entry,
      mpg: calculateMPG(entry, entries),
      localDate: parseLocalDate(entry.day),
    }));
  }, [entries, pageSize]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Zap className={styles.emptyIcon} />}
        title="NO TELEMETRY"
        subtitle="Initialize reactor logging"
        classNames={styles}
      />
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <PageSizeSelect value={pageSize} onChange={(e) => setPageSize(e.target.value)} />
      <div className={styles.mobileList}>
        {displayedRows.map(({ entry, mpg, localDate }) => (
          <SwipeActionRow
            key={entry.id}
            editLabel={`Edit fuel log ${entry.day}`}
            deleteLabel={`Delete fuel log ${entry.day}`}
            isCollapsing={isCollapsing(entry.id)}
            onEdit={() => openModal("fuel", entry)}
            onDelete={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
          >
            <div className={styles.mobileLeft}>
              <span className={styles.mobilePrimary}>{format(localDate, "MMM dd, yy")}</span>
              <span className={styles.mobileSub}>
                {entry.gasStation ? (
                  <>
                    <MapPin size={10} /> {entry.gasStation}
                  </>
                ) : entry.isFull ? (
                  "FULL TANK"
                ) : (
                  "PARTIAL"
                )}
              </span>
            </div>
            <div className={styles.mobileRight}>
              <div className={styles.mobileTopMeta}>
                <span className={styles.tdPrice}>{formatCurrency(entry.totalPrice)}</span>
                {mpg > 0 ? (
                  <span className={styles.effBadge}>{mpg} mpg</span>
                ) : (
                  <span className={styles.partialLabel}>{entry.isFull ? "FULL" : "PART"}</span>
                )}
              </div>
              <span className={styles.mobileStats}>
                {entry.odometer?.toLocaleString()} mi · {entry.fuelQuantity}g
              </span>
            </div>
          </SwipeActionRow>
        ))}
      </div>
      <table className={styles.table}>
        <thead>
          <tr className={styles.headerRow}>
            <th className={styles.th}>FUEL STATION</th>
            <th className={styles.th}>ODO</th>
            <th className={styles.th}>VOL</th>
            <th className={styles.th}>CR</th>
            <th className={`${styles.th} ${styles.thRight}`}>EFF</th>
            <th className={`${styles.th} ${styles.thRight}`}>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          {displayedRows.map(({ entry, mpg, localDate }) => (
            <tr
              key={entry.id}
              className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
            >
              <td className={styles.td} data-label="DATE / STATION">
                <div className={styles.cellStack}>
                  <span className={styles.cellPrimary}>{format(localDate, "MMM dd, yyyy")}</span>
                  {entry.gasStation && (
                    <span className={styles.cellSecondary}>
                      <MapPin size={10} /> {entry.gasStation}
                    </span>
                  )}
                </div>
              </td>
              <td className={`${styles.td} ${styles.tdMono}`} data-label="ODO">
                {entry.odometer?.toLocaleString()}
              </td>
              <td className={styles.td} data-label="VOL">
                {entry.fuelQuantity}
              </td>
              <td className={`${styles.td} ${styles.tdPrice}`} data-label="COST">
                {formatCurrency(entry.totalPrice)}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="EFF">
                {mpg > 0 ? (
                  <span className={styles.effBadge}>{mpg} mpg</span>
                ) : (
                  <span className={styles.partialLabel}>
                    {entry.isFull ? "FULL TANK" : "PARTIAL"}
                  </span>
                )}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                <RowActions
                  editLabel={`Edit fuel log ${entry.day}`}
                  deleteLabel={`Delete fuel log ${entry.day}`}
                  editTitle="Edit fuel log"
                  deleteTitle="Delete fuel log"
                  rowClassName={styles.rowActions}
                  btnClassName={styles.rowActionBtn}
                  dangerClassName={styles.rowActionDanger}
                  onEdit={() => openModal("fuel", entry)}
                  onDelete={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
