import { memo } from "react";
import styles from "./floatingField.module.css";

const ALWAYS_FLOAT_TYPES = new Set(["date", "time", "datetime-local", "month", "week"]);

/**
 * Neo-brutalist floating label field supporting input, textarea, and select.
 * Labels start inside the control and animate smoothly above the top border on focus,
 * autofill, or when populated (works for both controlled and uncontrolled inputs).
 */
export const FloatingField = memo(function FloatingField({
  as = "input",
  id,
  label,
  type = "text",
  placeholder,
  value,
  defaultValue,
  alwaysFloat,
  hasError = false,
  elevated = true,
  hasTrailing = false,
  trailing = null,
  inputRef,
  className = "",
  labelClassName = "",
  controlClassName = "",
  children,
  ...rest
}) {
  const isSelect = as === "select";
  const isTextarea = as === "textarea";
  const shouldAlwaysFloat =
    alwaysFloat ?? (isSelect || (!isTextarea && ALWAYS_FLOAT_TYPES.has(type)));
  const isControlledFilled = value !== undefined && String(value).length > 0;
  const isFloated = shouldAlwaysFloat || isControlledFilled;

  const baseControlClass = isTextarea
    ? styles.textarea
    : isSelect
      ? styles.select
      : styles.input;

  const resolvedControlClass = [
    baseControlClass,
    elevated ? styles.elevated : "",
    hasTrailing ? styles.withTrailing : "",
    controlClassName,
  ]
    .filter(Boolean)
    .join(" ");

  const resolvedLabelClass = [
    styles.label,
    isTextarea ? styles.textareaLabel : "",
    hasTrailing ? styles.labelWithTrailing : "",
    isFloated ? styles.labelFloated : "",
    labelClassName,
  ]
    .filter(Boolean)
    .join(" ");

  const sharedControlProps = {
    ref: inputRef,
    id,
    "aria-invalid": hasError ? "true" : undefined,
    value,
    defaultValue,
    className: resolvedControlClass,
    ...rest,
  };

  return (
    <div className={`${styles.field} ${className}`}>
      {isTextarea ? (
        <textarea {...sharedControlProps} placeholder={placeholder || " "} />
      ) : isSelect ? (
        <select {...sharedControlProps}>{children}</select>
      ) : (
        <input {...sharedControlProps} type={type} placeholder={placeholder || " "} />
      )}
      <label htmlFor={id} className={resolvedLabelClass}>
        {label}
      </label>
      {trailing}
      {!isSelect && children}
    </div>
  );
});

export default FloatingField;
