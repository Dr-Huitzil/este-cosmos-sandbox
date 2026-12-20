import { memo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { HoldToConfirmButton } from "@/ui/holdToConfirmButton";
import styles from "@/EsteCosmos/components/fuelLogTable.module.css";

export const PageSizeSelect = memo(function PageSizeSelect({
  value,
  onChange,
  options = ["5", "10", "25", "100", "all"],
}) {
  return (
    <div className={styles.tableHeaderControls}>
      <label className={styles.pageSelectLabel}>
        SHOW:
        <select className={styles.pageSelect} value={value} onChange={onChange}>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt === "all" ? "ALL" : opt}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
});

export const RowActions = memo(function RowActions({
  editLabel,
  deleteLabel,
  editTitle,
  deleteTitle,
  onEdit,
  onDelete,
  rowClassName,
  btnClassName,
  dangerClassName,
  durationMs = 650,
}) {
  return (
    <div className={rowClassName}>
      <button
        type="button"
        className={btnClassName}
        aria-label={editLabel}
        title={editTitle}
        onClick={onEdit}
      >
        <Pencil size={14} />
      </button>
      <HoldToConfirmButton
        className={`${btnClassName} ${dangerClassName}`}
        aria-label={deleteLabel}
        title={deleteTitle}
        durationMs={durationMs}
        onConfirm={onDelete}
      >
        <Trash2 size={14} />
      </HoldToConfirmButton>
    </div>
  );
});

export const EmptyState = memo(function EmptyState({
  icon,
  title,
  subtitle,
  classNames,
}) {
  return (
    <div className={classNames.emptyState}>
      {icon}
      <h3 className={classNames.emptyTitle}>{title}</h3>
      <p className={classNames.emptySubtitle}>{subtitle}</p>
    </div>
  );
});
