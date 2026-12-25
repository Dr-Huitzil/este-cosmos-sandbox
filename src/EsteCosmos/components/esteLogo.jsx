import esteLogoUrl from "@/assets/images/este-logo.png";

/**
 * EsteLogo — Renders the official Este Cosmos cosmic-eye brand mark.
 */
export function EsteLogo({
  size = 32,
  alt = "Este Cosmos logo",
  decorative = false,
  className,
  style,
}) {
  return (
    <img
      src={esteLogoUrl}
      alt={decorative ? "" : alt}
      aria-hidden={decorative ? "true" : undefined}
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        display: "block",
        ...style,
      }}
    />
  );
}
