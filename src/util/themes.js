export const DEFAULT_PALETTE = "cosmos";
export const DEFAULT_TEXTURE = "scan-dot";

/**
 * Tri-accent color palettes matching global.css `[data-palette="<id>"]` tokens.
 */
export const PALETTES = [
  {
    id: "cosmos",
    label: "COSMOS",
    swatches: ["hsl(289 100% 54.1%)", "hsl(199 100% 54.1%)", "hsl(19 100% 54.1%)"],
  },
  {
    id: "hyper",
    label: "HYPER",
    swatches: ["hsl(270 72% 56%)", "hsl(96 86% 48%)", "hsl(26 98% 54%)"],
  },
  {
    id: "flare",
    label: "FLARE",
    swatches: ["hsl(4 88% 56%)", "hsl(28 100% 52%)", "hsl(166 78% 42%)"],
  },
  {
    id: "frost",
    label: "FROST",
    swatches: ["hsl(208 92% 58%)", "hsl(196 42% 80%)", "hsl(34 100% 54%)"],
  },
  {
    id: "prism",
    label: "PRISM",
    swatches: ["hsl(262 90% 62%)", "hsl(348 92% 56%)", "hsl(38 100% 52%)"],
  },
  {
    id: "solar",
    label: "SOLAR",
    swatches: ["hsl(19 100% 52%)", "hsl(49 100% 52%)", "hsl(182 82% 40%)"],
  },
  {
    id: "mono",
    label: "MONO",
    swatches: ["hsl(78 92% 48%)", "hsl(215 18% 72%)", "hsl(325 90% 60%)"],
  },
];

/**
 * Surface textures matching global.css `[data-texture="<id>"]` tokens.
 */
export const TEXTURES = [
  { id: "scan-dot", label: "SCAN+DOT" },
  { id: "grid", label: "GRID" },
  { id: "dots", label: "DOTS" },
  { id: "diagonal", label: "HATCH" },
  { id: "grain", label: "GRAIN" },
  { id: "clean", label: "CLEAN" },
];

export const isValidPalette = (id) => PALETTES.some((p) => p.id === id);
export const isValidTexture = (id) => TEXTURES.some((t) => t.id === id);
