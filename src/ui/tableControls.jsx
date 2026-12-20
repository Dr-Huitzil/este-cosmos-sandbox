import { memo } from "react";
import { Pencil, Trash2, Search, ArrowRight } from "lucide-react";
import { HoldToConfirmButton } from "@/ui/holdToConfirmButton";
import styles from "@/EsteCosmos/components/fuelLogTable.module.css";

export const PageSizeSelect = memo(function PageSizeSelect({
  value,
  onChange,
  options = ["5", "10", "25", "100", "all"],
}) {
  return (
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
  );
});

export const TableToolbar = memo(function TableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  searchLabel = "Search entries",
  filterValue,
  onFilterChange,
  filterOptions = null,
  filterLabel = "Filter entries",
  pageSize,
  onPageSizeChange,
  pageSizeOptions = ["5", "10", "25", "50", "100", "all"],
  totalCount,
  filteredCount,
}) {
  const hasCount = typeof totalCount === "number" && typeof filteredCount === "number";
  return (
    <div className={styles.tableHeaderControls}>
      <div className={styles.toolbarFilters}>
        {onSearchChange && (
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              value={searchValue}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              aria-label={searchLabel}
              className={styles.searchInput}
            />
          </div>
        )}
        {filterOptions && onFilterChange && (
          <select
            className={styles.pageSelect}
            value={filterValue}
            onChange={onFilterChange}
            aria-label={filterLabel}
          >
            {filterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className={styles.toolbarRight}>
        {hasCount && (
          <span className={styles.countBadge}>
            {filteredCount === totalCount ? `${totalCount}` : `${filteredCount}/${totalCount}`}
          </span>
        )}
        <PageSizeSelect value={pageSize} onChange={onPageSizeChange} options={pageSizeOptions} />
      </div>
    </div>
  );
});

export const ViewAllFooter = memo(function ViewAllFooter({ totalCount, shownCount = 5, onClick }) {
  if (totalCount <= shownCount) return null;
  return (
    <div className={styles.viewAllFooter}>
      <button type="button" className={styles.viewAllBtn} onClick={onClick}>
        VIEW ALL {totalCount} IN BLACKBOX <ArrowRight size={14} />
      </button>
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
