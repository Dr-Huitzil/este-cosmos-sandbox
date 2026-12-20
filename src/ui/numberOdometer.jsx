import { memo, useMemo } from "react";
import styles from "./numberOdometer.module.css";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Mechanical digit-reel odometer display for telemetry values.
 * Non-digit characters (commas, decimals, currency symbols, units) render statically inline.
 *
 * @param {{
 *   value: string | number | null | undefined,
 *   className?: string,
 *   staggerMs?: number,
 * }} props
 */
export const NumberOdometer = memo(function NumberOdometer({
  value,
  className = "",
  staggerMs = 35,
}) {
  const display = value === null || value === undefined ? "" : String(value);

  const tokens = useMemo(() => {
    const chars = Array.from(display);
    // Anchor digit index from the right so least-significant digits keep stable keys across growth
    let digitCountFromRight = chars.filter((c) => c >= "0" && c <= "9").length;
    return chars.map((char, idx) => {
      const isDigit = char >= "0" && char <= "9";
      if (isDigit) {
        const place = digitCountFromRight--;
        return { isDigit: true, char, digit: Number(char), key: `d-${place}`, order: idx };
      }
      return { isDigit: false, char, key: `s-${char}-${idx}`, order: idx };
    });
  }, [display]);

  return (
    <span className={`${styles.odometer} ${className}`}>
      {tokens.map((token) => {
        if (!token.isDigit) {
          return (
            <span key={token.key} className={styles.staticChar} aria-hidden="true">
              {token.char === " " ? "\u00A0" : token.char}
            </span>
          );
        }
        return (
          <span key={token.key} className={styles.digitSlot} aria-hidden="true">
            <span
              className={styles.digitReel}
              style={{
                transform: `translateY(-${token.digit * 10}%)`,
                transitionDelay: `${Math.min(token.order * staggerMs, 180)}ms`,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} className={styles.digitCell}>
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
      <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap" }}>
        {display}
      </span>
    </span>
  );
});
