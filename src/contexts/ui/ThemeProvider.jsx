import { useState, useEffect, useCallback, useMemo } from "react";
import { flushSync } from "react-dom";
import {
  DEFAULT_PALETTE,
  DEFAULT_TEXTURE,
  isValidPalette,
  isValidTexture,
} from "@/util/themes";
import { isValidUnitSystem } from "@/util/units";
import { trackEvent } from "@/util/analytics";
import { ThemeContext } from "./contexts";

function setThemeWipeOrigin(originEvent) {
  let x;
  let y;
  const target = originEvent?.currentTarget;
  if (target && typeof target.getBoundingClientRect === "function") {
    const rect = target.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  } else if (
    typeof originEvent?.clientX === "number" &&
    typeof originEvent?.clientY === "number"
  ) {
    x = originEvent.clientX;
    y = originEvent.clientY;
  } else {
    return;
  }

  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--theme-wipe-x", `${x}px`);
  rootStyle.setProperty("--theme-wipe-y", `${y}px`);
  rootStyle.setProperty("--theme-wipe-r", `${radius}px`);
}

export function ThemeProvider({ children }) {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") return true;
    if (savedTheme === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [palette, setPaletteState] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_PALETTE;
    const saved = localStorage.getItem("palette");
    return isValidPalette(saved) ? saved : DEFAULT_PALETTE;
  });

  const [texture, setTextureState] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_TEXTURE;
    const saved = localStorage.getItem("texture");
    return isValidTexture(saved) ? saved : DEFAULT_TEXTURE;
  });

  const [unitSystem, setUnitSystemState] = useState(() => {
    if (typeof window === "undefined") return "imperial";
    const saved = localStorage.getItem("unitSystem");
    return isValidUnitSystem(saved) ? saved : "imperial";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
  }, [palette]);

  useEffect(() => {
    document.documentElement.dataset.texture = texture;
  }, [texture]);

  const runThemeWipe = useCallback((originEvent, applyChange) => {
    setThemeWipeOrigin(originEvent);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (
      !prefersReduced &&
      typeof document !== "undefined" &&
      typeof document.startViewTransition === "function"
    ) {
      document.startViewTransition(() => {
        flushSync(applyChange);
      });
      return;
    }

    document.documentElement.classList.add("theme-transitioning");
    applyChange();
    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-transitioning");
    }, 280);
  }, []);

  const toggleTheme = useCallback(
    (originEvent) => {
      runThemeWipe(originEvent, () => {
        const next = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("theme", next ? "dark" : "light");
        setIsDarkMode(next);
      });
    },
    [runThemeWipe],
  );

  const setPalette = useCallback(
    (nextPalette, originEvent) => {
      if (!isValidPalette(nextPalette)) return;
      if (nextPalette === document.documentElement.dataset.palette) return;
      runThemeWipe(originEvent, () => {
        document.documentElement.dataset.palette = nextPalette;
        localStorage.setItem("palette", nextPalette);
        setPaletteState(nextPalette);
      });
    },
    [runThemeWipe],
  );

  const setTexture = useCallback((nextTexture) => {
    if (!isValidTexture(nextTexture)) return;
    document.documentElement.dataset.texture = nextTexture;
    localStorage.setItem("texture", nextTexture);
    setTextureState(nextTexture);
  }, []);

  const setUnitSystem = useCallback((nextUnitSystem) => {
    if (!isValidUnitSystem(nextUnitSystem)) return;
    localStorage.setItem("unitSystem", nextUnitSystem);
    setUnitSystemState(nextUnitSystem);
    trackEvent("unit_system_changed", { unit_system: nextUnitSystem });
  }, []);

  const value = useMemo(
    () => ({
      isDarkMode,
      palette,
      texture,
      unitSystem,
      toggleTheme,
      setPalette,
      setTexture,
      setUnitSystem,
    }),
    [isDarkMode, palette, texture, unitSystem, toggleTheme, setPalette, setTexture, setUnitSystem],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
