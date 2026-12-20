import { lazy, Suspense, useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Rocket,
  Zap,
  History,
  LineChart,
  Settings,
  LayoutDashboard,
  Plus,
  Moon,
  Sun,
  Loader2,
} from "lucide-react";
import { AuthScreen } from "@/EsteCosmos/views/authScreen";
import { DashboardView } from "@/EsteCosmos/views/dashboardView";
import {
  PrivacyPage,
  TermsPage,
  NotFoundPage,
  ThankYouPage,
} from "@/EsteCosmos/views/staticPages";
import { NavItem, MobileNavItem } from "@/EsteCosmos/components/navItem";
import { QuickActionMenu } from "@/EsteCosmos/components/quickActionMenu";
import { ErrorBoundary } from "@/ui/errorBoundary";
import { ConsentBanner } from "@/ui/consentBanner";
import { isSafePhotoURL } from "@/util/fuel-utils";
import { trackEvent } from "@/util/analytics";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useTheme, useNavigation, useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/firebase";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useDismiss } from "@/hooks/useDismiss";
import styles from "./esteCosmos.module.css";

const LogsView = lazy(() => import("@/EsteCosmos/views/logsView"));
const AnalyticsView = lazy(() => import("@/EsteCosmos/views/analyticsView"));
const SettingsView = lazy(() => import("@/EsteCosmos/views/settingsView"));

const MODAL_COMPONENTS = {
  vehicle: lazy(() => import("@/EsteCosmos/modals/vehicleModal")),
  fuel: lazy(() => import("@/EsteCosmos/modals/fuelLogModal")),
  service: lazy(() => import("@/EsteCosmos/modals/serviceLogModal")),
  tire: lazy(() => import("@/EsteCosmos/modals/tireLogModal")),
  reclaim: lazy(() => import("@/EsteCosmos/modals/reclaimModal")),
  reminder: lazy(() => import("@/EsteCosmos/modals/maintenanceItemModal")),
};

const NAV_ITEMS = [
  { id: "dashboard", desktopLabel: "HANGAR", mobileLabel: "HANGAR", Icon: LayoutDashboard },
  { id: "logs", desktopLabel: "BLACKBOX", mobileLabel: "LOGS", Icon: History },
  { id: "analytics", desktopLabel: "SYSTEMS", mobileLabel: "STATS", Icon: LineChart },
  { id: "settings", desktopLabel: "CONSOLE", mobileLabel: "CONFIG", Icon: Settings },
];

const VIEW_META = {
  dashboard: {
    title: "Hangar",
    description: "Vehicle fleet overview, recent logs, oil/tire health, and active alerts.",
  },
  logs: {
    title: "Blackbox Logs",
    description: "Full searchable ledger for fuel, Berry Reclaim, service, and tire pressure records.",
  },
  analytics: {
    title: "Systems Analytics",
    description: "Efficiency trends, fuel prices, fleet comparison, TCO, and Berry Reclaim totals.",
  },
  settings: {
    title: "Console Settings",
    description: "Profile, themes, unit system, CSV/JSON backups, and MPG calibration.",
  },
};

function ViewFallback() {
  return (
    <div className={styles.loadingScreen}>
      <Loader2 className={styles.loadingSpinner} />
    </div>
  );
}

/**
 * EsteCosmosWindow — layout shell with view routing, static legal/404/welcome routes,
 * consent banner, lazy-loaded views/modals, and empty-fleet guards.
 */
export default function FuelTrackerWindow() {
  const { isDarkMode, toggleTheme } = useTheme();
  const { currentView, setCurrentView } = useNavigation();
  const { activeModal, isFabOpen, openModal, toggleFab, closeFab, openFromFab } = useModal();
  const { selectedVehicleId } = useFleet();
  const { toast } = useToast();
  const { user, isUserLoading } = useUser();
  const isOnline = useOnlineStatus();

  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/",
  );
  const [showWelcome, setShowWelcome] = useState(false);

  const navigatePath = useCallback((nextPath) => {
    if (typeof window !== "undefined" && window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const currentMeta = VIEW_META[currentView] || VIEW_META.dashboard;
  useDocumentMeta(
    user && pathname === "/" && !showWelcome
      ? currentMeta
      : { title: null, description: null },
  );

  useEffect(() => {
    if (user && pathname === "/") {
      trackEvent("view_change", { view: currentView });
    }
  }, [user, pathname, currentView]);

  const openActionModal = (type, fromFab = false) => {
    const requiresVehicle = type !== "vehicle";
    if (requiresVehicle && !selectedVehicleId) {
      toast({
        title: "ENLIST A VEHICLE FIRST",
        description: "Add a vehicle before logging fuel, service, tires, reminders, or reclaims.",
      });
      if (fromFab) openFromFab("vehicle");
      else openModal("vehicle");
      return;
    }
    if (fromFab) openFromFab(type);
    else openModal(type);
  };

  const [scrolledView, setScrolledView] = useState(null);
  const isScrolled = scrolledView === currentView;
  const viewContainerRef = useRef(null);
  const desktopMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const menuRefs = useMemo(() => [desktopMenuRef, mobileMenuRef], []);
  const [isMenuRendered, setIsMenuRendered] = useState(false);

  // Keep menu mounted briefly during close animation, fully unmounted at rest
  useEffect(() => {
    if (isFabOpen) {
      const frame = requestAnimationFrame(() => setIsMenuRendered(true));
      return () => cancelAnimationFrame(frame);
    }
    const timer = window.setTimeout(() => setIsMenuRendered(false), 240);
    return () => window.clearTimeout(timer);
  }, [isFabOpen]);

  useDismiss(isFabOpen, menuRefs, closeFab);

  const handleViewScroll = (e) => {
    const next = e.currentTarget.scrollTop > 24 ? currentView : null;
    setScrolledView((prev) => (prev === next ? prev : next));
  };

  if (pathname === "/privacy") {
    return (
      <>
        <PrivacyPage onBack={() => navigatePath("/")} />
        <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />
      </>
    );
  }

  if (pathname === "/terms") {
    return (
      <>
        <TermsPage onBack={() => navigatePath("/")} />
        <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />
      </>
    );
  }

  if (pathname !== "/" && pathname !== "/index.html" && pathname !== "/welcome") {
    return (
      <>
        <NotFoundPage onBack={() => navigatePath("/")} />
        <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />
      </>
    );
  }

  if (isUserLoading) {
    return (
      <div className={styles.loadingScreen}>
        <Loader2 className={styles.loadingSpinner} />
        <p className={styles.loadingText}>Syncing Network...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.window}>
        <AuthScreen
          onOpenLegal={navigatePath}
          onSignupSuccess={() => {
            setShowWelcome(true);
            navigatePath("/welcome");
          }}
        />
        <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />
      </div>
    );
  }

  if (showWelcome || pathname === "/welcome") {
    return (
      <>
        <ThankYouPage
          userEmail={user.email}
          onContinue={() => {
            setShowWelcome(false);
            navigatePath("/");
            openModal("vehicle");
          }}
        />
        <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />
      </>
    );
  }

  const ActiveModalComponent = activeModal ? MODAL_COMPONENTS[activeModal.type] : null;
  const modalKey = activeModal ? `${activeModal.type}-${activeModal.entry?.id || "new"}` : null;

  return (
    <div className={styles.window}>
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

        <nav className={styles.sidebarNav} aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.id}
              icon={<item.Icon />}
              label={item.desktopLabel}
              active={currentView === item.id}
              onClick={() => setCurrentView(item.id)}
            />
          ))}
        </nav>

        <footer className={styles.sidebarFooter}>
          <div className={styles.sidebarAvatarWrap}>
            {isSafePhotoURL(user.photoURL) ? (
              <img
                src={user.photoURL}
                alt={user.displayName ? `${user.displayName} profile avatar` : "Pilot profile avatar"}
                className={styles.sidebarAvatar}
              />
            ) : (
              <div className={styles.sidebarAvatarFallback}>
                {user.displayName?.charAt(0) || "P"}
              </div>
            )}
          </div>
          <div className={styles.sidebarUserInfo}>
            <p className={styles.sidebarUsername}>{user.displayName || "PILOT"}</p>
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
              type="button"
              className={`${styles.retroBtn} ${styles.iconBtn} ${styles.themeBtn}`}
              onClick={toggleTheme}
              aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span key={isDarkMode ? "sun" : "moon"} className={styles.themeIconAnim}>
                {isDarkMode ? (
                  <Sun size={24} className={styles.sunIcon} />
                ) : (
                  <Moon size={24} className={styles.moonIcon} />
                )}
              </span>
            </button>
            <div ref={desktopMenuRef} className={styles.desktopQuickActions}>
              <button
                type="button"
                className={`${styles.retroBtn} ${styles.iconBtn} ${
                  isFabOpen ? styles.quickToggleActive : ""
                }`}
                onClick={toggleFab}
                aria-label="Quick action menu"
                aria-expanded={isFabOpen}
                title="Quick Action Menu"
              >
                <Plus
                  size={24}
                  className={`${styles.plusIcon} ${isFabOpen ? styles.plusIconOpen : ""}`}
                />
              </button>
              {isMenuRendered && (
                <QuickActionMenu
                  isOpen={isFabOpen}
                  onSelect={(type) => openActionModal(type, true)}
                  variant="desktop"
                />
              )}
            </div>
            <button
              type="button"
              className={`${styles.retroBtn} ${styles.refuelBtn}`}
              onClick={() => openActionModal("fuel", false)}
            >
              <Zap size={16} className={styles.refuelZapIcon} />{" "}
              {selectedVehicleId ? "REFUEL" : "ENLIST"}
            </button>
          </div>
        </header>

        <div ref={viewContainerRef} className={styles.viewContainer} onScroll={handleViewScroll}>
          <ErrorBoundary key={currentView} title="VIEW ERROR">
            <Suspense fallback={<ViewFallback />}>
              {currentView === "dashboard" && <DashboardView />}
              {currentView === "logs" && <LogsView />}
              {currentView === "analytics" && <AnalyticsView />}
              {currentView === "settings" && <SettingsView onOpenLegal={navigatePath} />}
            </Suspense>
          </ErrorBoundary>
        </div>

        {/* ── Bottom nav (mobile) ──────────────────────────────── */}
        <nav className={styles.bottomNav} aria-label="Mobile navigation">
          {NAV_ITEMS.slice(0, 2).map((item) => (
            <MobileNavItem
              key={item.id}
              icon={<item.Icon size={24} />}
              label={item.mobileLabel}
              active={currentView === item.id}
              onClick={() => setCurrentView(item.id)}
            />
          ))}

          <div ref={mobileMenuRef} className={styles.fabWrap}>
            <button
              type="button"
              className={`${styles.fab} ${isFabOpen ? styles.fabOpen : ""}`}
              onClick={toggleFab}
              aria-label="Quick action menu"
              aria-expanded={isFabOpen}
            >
              <Plus
                size={36}
                className={`${styles.plusIcon} ${isFabOpen ? styles.plusIconOpen : ""}`}
              />
            </button>
            {isMenuRendered && (
              <QuickActionMenu
                isOpen={isFabOpen}
                onSelect={(type) => openActionModal(type, true)}
                variant="mobile"
              />
            )}
          </div>

          {NAV_ITEMS.slice(2).map((item) => (
            <MobileNavItem
              key={item.id}
              icon={<item.Icon size={24} />}
              label={item.mobileLabel}
              active={currentView === item.id}
              onClick={() => setCurrentView(item.id)}
            />
          ))}
        </nav>
      </main>

      <ConsentBanner onOpenPrivacy={() => navigatePath("/privacy")} />

      {/* ── Lazy Modals ────────────────────────────────────────── */}
      {ActiveModalComponent && (
        <Suspense fallback={null}>
          <ActiveModalComponent key={modalKey} />
        </Suspense>
      )}
    </div>
  );
}
