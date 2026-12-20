import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { flushSync } from "react-dom";
import { useAuth } from "@/firebase";
import { errorEmitter } from "@/firebase/error-emitter";
import { signOut, updateProfile } from "firebase/auth";
import { useToast } from "@/hooks/use-toast";
import {
  DEFAULT_PALETTE,
  DEFAULT_TEXTURE,
  isValidPalette,
  isValidTexture,
} from "../util/themes";

const UIContext = createContext(null);

export function UIProvider({ children }) {
  const { toast } = useToast();
  const auth = useAuth();
  const rootRef = useRef(null);

  const [currentView, setCurrentView] = useState("dashboard");
  const [activeTab, setActiveTab] = useState("fuel");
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

  const [isNewVehicleOpen, setIsNewVehicleOpen] = useState(false);
  const [isNewFuelLogOpen, setIsNewFuelLogOpen] = useState(false);
  const [isNewServiceLogOpen, setIsNewServiceLogOpen] = useState(false);
  const [isNewTireLogOpen, setIsNewTireLogOpen] = useState(false);
  const [isNewReclaimOpen, setIsNewReclaimOpen] = useState(false);
  const [isMobileFabOpen, setIsMobileFabOpen] = useState(false);

  const [editingVehicle, setEditingVehicle] = useState(null);
  const [editingFuelLog, setEditingFuelLog] = useState(null);
  const [editingServiceLog, setEditingServiceLog] = useState(null);
  const [editingTireLog, setEditingTireLog] = useState(null);
  const [editingReclaim, setEditingReclaim] = useState(null);

  const [isUpdating, setIsUpdating] = useState(false);

  // Keep document class & data attributes synchronized with theme state
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
  }, [palette]);

  useEffect(() => {
    document.documentElement.dataset.texture = texture;
  }, [texture]);

  // Global Firestore error listener
  useEffect(() => {
    const handlePermissionError = (err) => {
      console.error("[Firestore] Permission / write error:", err);
      toast({
        variant: "destructive",
        title: "FIRESTORE ERROR",
        description: err?.message || "A database operation failed. Check your connection or permissions.",
      });
    };
    errorEmitter.on("permission-error", handlePermissionError);
    return () => errorEmitter.off("permission-error", handlePermissionError);
  }, [toast]);

  const runThemeWipe = useCallback((originEvent, applyChange) => {
    const target = originEvent?.currentTarget;
    if (target && typeof target.getBoundingClientRect === "function") {
      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      document.documentElement.style.setProperty("--theme-wipe-x", `${x}px`);
      document.documentElement.style.setProperty("--theme-wipe-y", `${y}px`);
      document.documentElement.style.setProperty("--theme-wipe-r", `${radius}px`);
    } else if (
      typeof originEvent?.clientX === "number" &&
      typeof originEvent?.clientY === "number"
    ) {
      const x = originEvent.clientX;
      const y = originEvent.clientY;
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      document.documentElement.style.setProperty("--theme-wipe-x", `${x}px`);
      document.documentElement.style.setProperty("--theme-wipe-y", `${y}px`);
      document.documentElement.style.setProperty("--theme-wipe-r", `${radius}px`);
    }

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

  // Navigation
  const navToDashboard = useCallback(() => setCurrentView("dashboard"), []);
  const navToLogs = useCallback(() => setCurrentView("logs"), []);
  const navToAnalytics = useCallback(() => setCurrentView("analytics"), []);
  const navToSettings = useCallback(() => setCurrentView("settings"), []);

  const handleSetActiveTab = useCallback((tab) => setActiveTab(tab), []);

  // Modals (create or edit)
  const handleOpenNewVehicle = useCallback(() => {
    setEditingVehicle(null);
    setIsNewVehicleOpen(true);
  }, []);
  const handleEditVehicle = useCallback((vehicle) => {
    setEditingVehicle(vehicle);
    setIsNewVehicleOpen(true);
  }, []);
  const handleCloseNewVehicle = useCallback(() => {
    setIsNewVehicleOpen(false);
    setEditingVehicle(null);
  }, []);

  const handleOpenFuelLog = useCallback(() => {
    setEditingFuelLog(null);
    setIsNewFuelLogOpen(true);
  }, []);
  const handleEditFuelLog = useCallback((entry) => {
    setEditingFuelLog(entry);
    setIsNewFuelLogOpen(true);
  }, []);
  const handleCloseFuelLog = useCallback(() => {
    setIsNewFuelLogOpen(false);
    setEditingFuelLog(null);
  }, []);

  const handleOpenServiceLog = useCallback(() => {
    setEditingServiceLog(null);
    setIsNewServiceLogOpen(true);
  }, []);
  const handleEditServiceLog = useCallback((entry) => {
    setEditingServiceLog(entry);
    setIsNewServiceLogOpen(true);
  }, []);
  const handleCloseServiceLog = useCallback(() => {
    setIsNewServiceLogOpen(false);
    setEditingServiceLog(null);
  }, []);

  const handleOpenTireLog = useCallback(() => {
    setEditingTireLog(null);
    setIsNewTireLogOpen(true);
  }, []);
  const handleEditTireLog = useCallback((entry) => {
    setEditingTireLog(entry);
    setIsNewTireLogOpen(true);
  }, []);
  const handleCloseTireLog = useCallback(() => {
    setIsNewTireLogOpen(false);
    setEditingTireLog(null);
  }, []);

  const handleOpenReclaim = useCallback(() => {
    setEditingReclaim(null);
    setIsNewReclaimOpen(true);
  }, []);
  const handleEditReclaim = useCallback((entry) => {
    setEditingReclaim(entry);
    setIsNewReclaimOpen(true);
  }, []);
  const handleCloseReclaim = useCallback(() => {
    setIsNewReclaimOpen(false);
    setEditingReclaim(null);
  }, []);

  const handleToggleFab = useCallback(() => setIsMobileFabOpen((v) => !v), []);

  const fabOpenFuel = useCallback(() => {
    setEditingFuelLog(null);
    setIsNewFuelLogOpen(true);
    setIsMobileFabOpen(false);
  }, []);
  const fabOpenService = useCallback(() => {
    setEditingServiceLog(null);
    setIsNewServiceLogOpen(true);
    setIsMobileFabOpen(false);
  }, []);
  const fabOpenTire = useCallback(() => {
    setEditingTireLog(null);
    setIsNewTireLogOpen(true);
    setIsMobileFabOpen(false);
  }, []);
  const fabOpenVehicle = useCallback(() => {
    setEditingVehicle(null);
    setIsNewVehicleOpen(true);
    setIsMobileFabOpen(false);
  }, []);
  const fabOpenReclaim = useCallback(() => {
    setEditingReclaim(null);
    setIsNewReclaimOpen(true);
    setIsMobileFabOpen(false);
  }, []);

  // Auth actions
  const handleSignOut = useCallback(() => signOut(auth), [auth]);

  const handleUpdateProfile = useCallback(
    async (e) => {
      e.preventDefault();
      if (!auth.currentUser) {
        toast({
          variant: "destructive",
          title: "Not Authenticated",
          description: "Please sign in again.",
        });
        return;
      }
      const name = String(new FormData(e.currentTarget).get("displayName") ?? "").trim();
      if (!name) {
        toast({
          variant: "destructive",
          title: "Invalid Name",
          description: "Display name cannot be empty.",
        });
        return;
      }
      setIsUpdating(true);
      try {
        await updateProfile(auth.currentUser, { displayName: name.slice(0, 100) });
        toast({ title: "SIGNAL UPDATED" });
      } catch (err) {
        const friendlyError = err.code === 'auth/requires-recent-login' 
          ? 'For your security, please sign in again to update your profile.'
          : 'Failed to update signal. Please try again.';
        toast({
          variant: "destructive",
          title: "Update Failed",
          description: friendlyError,
        });
        console.error('[Profile Update]', err);
      } finally {
        setIsUpdating(false);
      }
    },
    [auth, toast]
  );

  const contextValue = React.useMemo(() => ({
    rootRef,
    currentView,
    activeTab,
    isDarkMode,
    palette,
    texture,
    isNewVehicleOpen,
    isNewFuelLogOpen,
    isNewServiceLogOpen,
    isNewTireLogOpen,
    isNewReclaimOpen,
    isMobileFabOpen,
    editingVehicle,
    editingFuelLog,
    editingServiceLog,
    editingTireLog,
    editingReclaim,
    isUpdating,
    toggleTheme,
    setPalette,
    setTexture,
    navToDashboard,
    navToLogs,
    navToAnalytics,
    navToSettings,
    handleSetActiveTab,
    handleOpenNewVehicle,
    handleEditVehicle,
    handleCloseNewVehicle,
    handleOpenFuelLog,
    handleEditFuelLog,
    handleCloseFuelLog,
    handleOpenServiceLog,
    handleEditServiceLog,
    handleCloseServiceLog,
    handleOpenTireLog,
    handleEditTireLog,
    handleCloseTireLog,
    handleOpenReclaim,
    handleEditReclaim,
    handleCloseReclaim,
    handleToggleFab,
    fabOpenFuel,
    fabOpenService,
    fabOpenTire,
    fabOpenVehicle,
    fabOpenReclaim,
    handleSignOut,
    handleUpdateProfile
  }), [
    currentView, activeTab, isDarkMode, palette, texture, isNewVehicleOpen, isNewFuelLogOpen,
    isNewServiceLogOpen, isNewTireLogOpen, isNewReclaimOpen, isMobileFabOpen,
    editingVehicle, editingFuelLog, editingServiceLog, editingTireLog, editingReclaim,
    isUpdating, toggleTheme, setPalette, setTexture, navToDashboard, navToLogs, navToAnalytics, navToSettings,
    handleSetActiveTab, handleOpenNewVehicle, handleEditVehicle, handleCloseNewVehicle,
    handleOpenFuelLog, handleEditFuelLog, handleCloseFuelLog, handleOpenServiceLog,
    handleEditServiceLog, handleCloseServiceLog, handleOpenTireLog, handleEditTireLog,
    handleCloseTireLog, handleOpenReclaim, handleEditReclaim, handleCloseReclaim,
    handleToggleFab, fabOpenFuel, fabOpenService, fabOpenTire, fabOpenVehicle, fabOpenReclaim,
    handleSignOut, handleUpdateProfile
  ]);

  return (
    <UIContext.Provider value={contextValue}>
      {children}
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);
