import { Check, ChevronDown } from "lucide-react";

/**
 * Shared accessible listbox dropdown used for appearance settings (palette & texture).
 */
export function OptionDropdown({
  menuRef,
  label,
  subLabel,
  options,
  selectedId,
  isOpen,
  onToggle,
  onSelect,
  renderPreview,
  styles,
}) {
  const activeOption = options.find((opt) => opt.id === selectedId) || options[0];

  return (
    <div className={styles.filterRow}>
      <div className={styles.filterHeader}>
        <p className={styles.themeLabel}>{label}</p>
        <p className={styles.themeSubLabel}>{subLabel}</p>
      </div>
      <div ref={menuRef} className={styles.dropdownWrap}>
        <button
          type="button"
          className={styles.dropdownTrigger}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`${label}: ${activeOption.label}`}
          onClick={onToggle}
        >
          {renderPreview(activeOption)}
          <span className={styles.dropdownValue}>{activeOption.label}</span>
          <ChevronDown
            size={16}
            className={`${styles.dropdownChevron} ${isOpen ? styles.dropdownChevronOpen : ""}`}
          />
        </button>
        {isOpen && (
          <div className={styles.dropdownMenu} role="listbox" aria-label={`${label} options`}>
            {options.map((opt) => {
              const active = selectedId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`${styles.dropdownOption} ${
                    active ? styles.dropdownOptionActive : ""
                  }`}
                  onClick={(e) => onSelect(opt.id, e)}
                >
                  {renderPreview(opt)}
                  <span className={styles.dropdownValue}>{opt.label}</span>
                  {active && <Check size={14} strokeWidth={3.5} />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
