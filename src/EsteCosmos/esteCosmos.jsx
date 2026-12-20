import { useState, useEffect, useRef } from "react";
import {
  Rocket,
  Zap,
  History,
  LineChart,
  Settings,
  LayoutDashboard,
  Plus,
  Wrench,
  Moon,
  Sun,
  Loader2,
  Gauge,
} from "lucide-react";
import { AuthScreen } from "./views/authScreen";
import { NavItem, MobileNavItem } from "./components/navItem";
import { DashboardView } from "./views/dashboardView";
import { LogsView } from "./views/logsView";
import { AnalyticsView } from "./views/analyticsView";
import { SettingsView } from "./views/settingsView";
import { VehicleModal } from "./modals/vehicleModal";
import { FuelLogModal } from "./modals/fuelLogModal";
import { ServiceLogModal } from "./modals/serviceLogModal";
import { TireLogModal } from "./modals/tireLogModal";
import { ReclaimModal } from "./modals/reclaimModal";
import { isSafePhotoURL } from "../util/fuel-utils";
import { useUI } from "../contexts/UIContext";
import { useUser } from "@/firebase";
import styles from "./esteCosmos.module.css";

/**
 * FuelTrackerWindow — self-contained React widget for fleet telemetry tracking.
 * This file is intentionally a thin shell: all logic lives in useFuelTracker,
 * all views in their own View files, and all modals in modals/.
 */
export default function FuelTrackerWindow() {
  const {
    rootRef,
    currentView,
    isDarkMode,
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
    navToDashboard,
    navToLogs,
    navToAnalytics,
    navToSettings,
    handleToggleFab,
    handleOpenFuelLog,
    fabOpenFuel,
    fabOpenService,
    fabOpenTire,
    fabOpenReclaim,
    fabOpenVehicle,
    toggleTheme,
  } = useUI();
  const { user, isUserLoading } = useUser();
  const [isOnline, setIsOnline] = useState(
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
  );
  const [scrolledView, setScrolledView] = useState(null);
  const isScrolled = scrolledView === currentView;
  const viewContainerRef = useRef(null);
  const desktopMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const [isMenuRendered, setIsMenuRendered] = useState(false);

  // Keep menu mounted briefly during close animation, fully unmounted at rest
  useEffect(() => {
    if (isMobileFabOpen) {
      const frame = requestAnimationFrame(() => setIsMenuRendered(true));
      return () => cancelAnimationFrame(frame);
    }
    const timer = window.setTimeout(() => setIsMenuRendered(false), 240);
    return () => window.clearTimeout(timer);
  }, [isMobileFabOpen]);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Close quick action menu on Escape or click outside
  useEffect(() => {
    if (!isMobileFabOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleToggleFab();
    };
    const onPointerDown = (e) => {
      const inDesktop = desktopMenuRef.current?.contains(e.target);
      const inMobile = mobileMenuRef.current?.contains(e.target);
      if (!inDesktop && !inMobile) handleToggleFab();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isMobileFabOpen, handleToggleFab]);

  const handleViewScroll = (e) => {
    const next = e.currentTarget.scrollTop > 24 ? currentView : null;
    setScrolledView((prev) => (prev === next ? prev : next));
  };

  // ── Loading / auth guards ────────────────────────────────────────
  if (isUserLoading) {
    return (
      <div ref={rootRef} className={styles.loadingScreen}>
        <Loader2 className={styles.loadingSpinner} />
        <p className={styles.loadingText}>Syncing Network...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div ref={rootRef} className={styles.window}>
        <AuthScreen />
      </div>
    );
  }

  // ── Main layout ──────────────────────────────────────────────────
  return (
    <div ref={rootRef} className={styles.window}>
      {/* ── Sidebar (desktop) ─────────────────────────────────── */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandIcon}>
            <Rocket size={32} className={styles.brandRocketIcon} />
          </div>
          <div className={styles.brandText}>
            <span className={styles.brandLine1}>ESTE</span>
            <span className={styles.brandLine2}>COSMOS</span>
          </div>
        </div>

        <nav className={styles.sidebarNav}>
          <NavItem
            icon={<LayoutDashboard />}
            label="HANGAR"
            active={currentView === "dashboard"}
            onClick={navToDashboard}
          />
          <NavItem
            icon={<History />}
            label="BLACKBOX"
            active={currentView === "logs"}
            onClick={navToLogs}
          />
          <NavItem
            icon={<LineChart />}
            label="SYSTEMS"
            active={currentView === "analytics"}
            onClick={navToAnalytics}
          />
          <NavItem
            icon={<Settings />}
            label="CONSOLE"
            active={currentView === "settings"}
            onClick={navToSettings}
          />
        </nav>

        <footer className={styles.sidebarFooter}>
          <div className={styles.sidebarAvatarWrap}>
            {isSafePhotoURL(user.photoURL) ? (
              <img
                src={user.photoURL}
                alt={user.displayName || "Pilot"}
                className={styles.sidebarAvatar}
              />
            ) : (
              <div className={styles.sidebarAvatarFallback}>
                {user.displayName?.charAt(0) || "P"}
              </div>
            )}
          </div>
          <div className={styles.sidebarUserInfo}>
            <p className={styles.sidebarUsername}>
              {user.displayName || "PILOT"}
            </p>
            <div className={styles.sidebarStatus}>
              <span className={`${styles.statusDot} ${!isOnline ? styles.statusDotOffline : ""}`} />
              <p className={styles.statusText}>{isOnline ? "LINK ACTIVE" : "OFFLINE CACHE"}</p>
            </div>
          </div>
        </footer>
      </aside>

      {/* ── Main content ──────────────────────────────────────── */}
      <main className={styles.mainContent}>
        <header className={`${styles.topBar} ${isScrolled ? styles.topBarScrolled : ""}`}>
          <div className={styles.topBarMobileBrand}>
            <h1 className={styles.mobileBrandTitle}>ESTE COSMOS</h1>
          </div>
          <div className={styles.topBarActions}>
            <button
              className={`${styles.retroBtn} ${styles.iconBtn} ${styles.themeBtn}`}
              onClick={toggleTheme}
              aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span
                key={isDarkMode ? "sun" : "moon"}
                className={styles.themeIconAnim}
              >
                {isDarkMode ? (
                  <Sun size={24} className={styles.sunIcon} />
                ) : (
                  <Moon size={24} className={styles.moonIcon} />
                )}
              </span>
            </button>
            <div ref={desktopMenuRef} className={styles.desktopQuickActions}>
              <button
                className={`${styles.retroBtn} ${styles.iconBtn} ${isMobileFabOpen ? styles.quickToggleActive : ""}`}
                onClick={handleToggleFab}
                aria-label="Quick action menu"
                aria-expanded={isMobileFabOpen}
                title="Quick Action Menu"
              >
                <Plus
                  size={24}
                  className={`${styles.plusIcon} ${isMobileFabOpen ? styles.plusIconOpen : ""}`}
                />
              </button>
              {isMenuRendered && (
                <div
                  className={`${styles.fabMenu} ${styles.desktopMenu} ${isMobileFabOpen ? styles.fabMenuOpen : styles.fabMenuClosed}`}
                  aria-hidden={!isMobileFabOpen}
                  inert={!isMobileFabOpen}
                >
                  <button className={styles.fabMenuItem} style={{ "--i": 0 }} onClick={fabOpenFuel}>
                    <Zap size={16} /> LOG FUEL
                  </button>
                  <button className={styles.fabMenuItem} style={{ "--i": 1 }} onClick={fabOpenService}>
                    <Wrench size={16} /> LOG SERVICE
                  </button>
                  <button className={styles.fabMenuItem} style={{ "--i": 2 }} onClick={fabOpenTire}>
                    <Gauge size={16} /> LOG TIRES
                  </button>
                  <button className={styles.fabMenuItem} style={{ "--i": 3 }} onClick={fabOpenVehicle}>
                    <Rocket size={16} /> ENLIST VEHICLE
                  </button>
                  <button className={styles.fabMenuItem} style={{ "--i": 4 }} onClick={fabOpenReclaim}>
                    <span className={styles.fabEmoji}>💰</span> LOG RECLAIM
                  </button>
                </div>
              )}
            </div>
            <button
              className={`${styles.retroBtn} ${styles.refuelBtn}`}
              onClick={handleOpenFuelLog}
            >
              <Zap size={16} className={styles.refuelZapIcon} /> REFUEL
            </button>
          </div>
        </header>

        <div
          ref={viewContainerRef}
          className={styles.viewContainer}
          onScroll={handleViewScroll}
        >
          {currentView === "dashboard" && <DashboardView />}
          {currentView === "logs" && <LogsView />}
          {currentView === "analytics" && <AnalyticsView />}
          {currentView === "settings" && <SettingsView />}
        </div>

        {/* ── Bottom nav (mobile) ──────────────────────────────── */}
        <nav className={styles.bottomNav}>
          <MobileNavItem
            icon={<LayoutDashboard size={24} />}
            label="HUB"
            active={currentView === "dashboard"}
            onClick={navToDashboard}
          />
          <MobileNavItem
            icon={<History size={24} />}
            label="LOGS"
            active={currentView === "logs"}
            onClick={navToLogs}
          />

          <div ref={mobileMenuRef} className={styles.fabWrap}>
            <button
              className={`${styles.fab} ${isMobileFabOpen ? styles.fabOpen : ""}`}
              onClick={handleToggleFab}
              aria-label="Quick action menu"
              aria-expanded={isMobileFabOpen}
            >
              <Plus
                size={36}
                className={`${styles.plusIcon} ${isMobileFabOpen ? styles.plusIconOpen : ""}`}
              />
            </button>
            {isMenuRendered && (
              <div
                className={`${styles.fabMenu} ${isMobileFabOpen ? styles.fabMenuOpen : styles.fabMenuClosed}`}
                aria-hidden={!isMobileFabOpen}
                inert={!isMobileFabOpen}
              >
                <button className={styles.fabMenuItem} style={{ "--i": 4 }} onClick={fabOpenFuel}>
                  <Zap size={16} /> LOG FUEL
                </button>
                <button className={styles.fabMenuItem} style={{ "--i": 3 }} onClick={fabOpenService}>
                  <Wrench size={16} /> LOG SERVICE
                </button>
                <button className={styles.fabMenuItem} style={{ "--i": 2 }} onClick={fabOpenTire}>
                  <Gauge size={16} /> LOG TIRES
                </button>
                <button className={styles.fabMenuItem} style={{ "--i": 1 }} onClick={fabOpenVehicle}>
                  <Rocket size={16} /> ENLIST VEHICLE
                </button>
                <button className={styles.fabMenuItem} style={{ "--i": 0 }} onClick={fabOpenReclaim}>
                  <span className={styles.fabEmoji}>💰</span> LOG RECLAIM
                </button>
              </div>
            )}
          </div>

          <MobileNavItem
            icon={<LineChart size={24} />}
            label="STATS"
            active={currentView === "analytics"}
            onClick={navToAnalytics}
          />
          <MobileNavItem
            icon={<Settings size={24} />}
            label="CONFIG"
            active={currentView === "settings"}
            onClick={navToSettings}
          />
        </nav>
      </main>

      {/* ── Modals ─────────────────────────────────────────────── */}
      {isNewVehicleOpen && <VehicleModal key={editingVehicle?.id || "new-vehicle"} />}
      {isNewFuelLogOpen && <FuelLogModal key={editingFuelLog?.id || "new-fuel"} />}
      {isNewServiceLogOpen && <ServiceLogModal key={editingServiceLog?.id || "new-service"} />}
      {isNewTireLogOpen && <TireLogModal key={editingTireLog?.id || "new-tire"} />}
      {isNewReclaimOpen && <ReclaimModal key={editingReclaim?.id || "new-reclaim"} />}
    </div>
  );
}
