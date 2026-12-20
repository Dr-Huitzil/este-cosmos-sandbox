import { memo, useRef, useState } from "react";
import { collection, doc, getDocs, setDoc } from "firebase/firestore";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { useFirestore, useUser } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { isSafePhotoURL, getLocalDateString } from "../../util/fuel-utils";
import { STORAGE_SCHEMA_VERSION } from "../../util/storage";
import sharedStyles from "../esteCosmos.module.css";
import ownStyles from "./settingsView.module.css";
const styles = { ...sharedStyles, ...ownStyles };

const SUBCOLLECTIONS = [
  "fuelEntries",
  "serviceEntries",
  "tirePressureEntries",
  "reclaimEntries",
];

/**
 * Settings view — pilot identity, theme toggle, backup Export/Import, sign out.
 */
export const SettingsView = memo(function SettingsView() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const {
    isDarkMode,
    toggleTheme,
    handleSignOut,
    handleUpdateProfile,
    isUpdating,
  } = useUI();
  const { handleMigrateMPG, vehicles } = useFleet();
  const fileInputRef = useRef(null);
  const [isTransferring, setIsTransferring] = useState(false);

  const handleExportData = async () => {
    if (!user || !firestore) return;
    setIsTransferring(true);
    try {
      const exportedVehicles = [];
      for (const v of vehicles) {
        const subData = {};
        for (const sub of SUBCOLLECTIONS) {
          const snap = await getDocs(
            collection(firestore, "userProfiles", user.uid, "vehicles", v.id, sub),
          );
          subData[sub] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        }
        exportedVehicles.push({ ...v, ...subData });
      }

      const payload = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        vehicles: exportedVehicles,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `este-cosmos-backup-${getLocalDateString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({
        title: "EXPORT COMPLETE",
        description: `Exported ${exportedVehicles.length} vehicle(s).`,
      });
    } catch (err) {
      console.error("[Export]", err);
      toast({
        variant: "destructive",
        title: "EXPORT FAILED",
        description: "Unable to export fleet backup.",
      });
    } finally {
      setIsTransferring(false);
    }
  };

  const handleImportData = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user || !firestore) return;
    setIsTransferring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.vehicles)) {
        throw new Error("Invalid backup format.");
      }

      let restoredDocs = 0;
      for (const rawVehicle of parsed.vehicles) {
        if (!rawVehicle?.id) continue;
        const {
          fuelEntries = [],
          serviceEntries = [],
          tirePressureEntries = [],
          reclaimEntries = [],
          ...vehicleDoc
        } = rawVehicle;

        const vehicleRef = doc(firestore, "userProfiles", user.uid, "vehicles", vehicleDoc.id);
        await setDoc(vehicleRef, vehicleDoc, { merge: true });
        restoredDocs++;

        const collections = {
          fuelEntries,
          serviceEntries,
          tirePressureEntries,
          reclaimEntries,
        };
        for (const [subName, items] of Object.entries(collections)) {
          if (!Array.isArray(items)) continue;
          for (const item of items) {
            if (!item?.id) continue;
            const { id: itemId, ...itemData } = item;
            const itemRef = doc(
              firestore,
              "userProfiles",
              user.uid,
              "vehicles",
              vehicleDoc.id,
              subName,
              itemId,
            );
            await setDoc(itemRef, itemData, { merge: true });
            restoredDocs++;
          }
        }
      }

      toast({
        title: "IMPORT COMPLETE",
        description: `Synced ${restoredDocs} record(s) from backup.`,
      });
    } catch (err) {
      console.error("[Import]", err);
      toast({
        variant: "destructive",
        title: "IMPORT FAILED",
        description: err?.message || "Could not parse backup file.",
      });
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className={styles.viewPad}>
      <h2 className={styles.viewTitle}>
        APP<span className={styles.viewTitleSecondary}>CONFIG</span>
      </h2>

      <div className={styles.settingsGrid}>
        {/* Pilot Identity */}
        <div className={`${styles.retroCard} ${styles.settingsCard}`}>
          <h3 className={styles.settingsCardTitle}>USER IDENTITY</h3>
          <div className={styles.pilotRow}>
            <div className={styles.avatarWrap}>
              {isSafePhotoURL(user.photoURL) ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "Pilot"}
                  className={styles.avatarImg}
                />
              ) : (
                <div className={styles.avatarFallback}>
                  {(user.displayName?.charAt(0) || "P").toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <h4 className={styles.pilotName}>
                {user.displayName || "PILOT"}
              </h4>
              <p className={styles.pilotEmail}>{user.email}</p>
            </div>
          </div>
          <form onSubmit={handleUpdateProfile} className={styles.settingsForm}>
            <div className={styles.fieldGroup}>
              <label htmlFor="settings-display-name" className={styles.label}>
                DISPLAY NAME
              </label>
              <input
                id="settings-display-name"
                name="displayName"
                defaultValue={user.displayName || ""}
                className={styles.input}
              />
            </div>
            <button
              type="submit"
              disabled={isUpdating}
              className={`${styles.retroBtn} ${styles.updateBtn}`}
            >
              {isUpdating ? "UPDATING..." : "UPDATE SIGNAL"}
            </button>
          </form>
        </div>

        {/* Visual Filters */}
        <div
          className={`${styles.retroCard} ${styles.settingsCard} ${styles.settingsCardSecondary}`}
        >
          <h3 className={styles.settingsCardTitle}>VISUAL FILTERS</h3>
          <div className={styles.themeRow}>
            <div>
              <p className={styles.themeLabel}>DARK MODE</p>
              <p className={styles.themeSubLabel}>Toggle Night Watch Mode</p>
            </div>
            <label className={styles.toggleLabel}>
              <input
                type="checkbox"
                aria-label="Toggle dark mode"
                className={styles.toggleInput}
                checked={isDarkMode}
                onChange={toggleTheme}
              />
              <span className={styles.toggleTrack}>
                <span className={styles.toggleThumb} />
              </span>
            </label>
          </div>
        </div>

        {/* Data Backup & Restore */}
        <div className={`${styles.retroCard} ${styles.settingsCard}`}>
          <h3 className={styles.settingsCardTitle}>DATA BACKUP</h3>
          <p className={styles.cardDesc}>
            Export all vehicles and logs as versioned JSON, or restore from a previous backup.
          </p>
          <div className={styles.backupActions}>
            <button
              type="button"
              disabled={isTransferring}
              onClick={handleExportData}
              className={`${styles.retroBtn} ${styles.backupBtn}`}
            >
              {isTransferring ? "WORKING..." : "EXPORT JSON"}
            </button>
            <button
              type="button"
              disabled={isTransferring}
              onClick={() => fileInputRef.current?.click()}
              className={`${styles.retroBtn} ${styles.backupBtn}`}
            >
              IMPORT JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className={styles.hiddenFileInput}
              aria-label="Import JSON backup file"
              onChange={handleImportData}
            />
          </div>
        </div>

        {/* Database Calibration */}
        <div
          className={`${styles.retroCard} ${styles.settingsCard} ${styles.settingsCardSecondary}`}
        >
          <h3 className={styles.settingsCardTitle}>SYSTEM MAINTENANCE</h3>
          <p className={styles.cardDesc}>
            Identify and correct historical fuel logs with inaccurate telemetry.
          </p>
          <button
            type="button"
            onClick={handleMigrateMPG}
            className={`${styles.retroBtn} ${styles.updateBtn}`}
          >
            RUN CALIBRATION
          </button>
        </div>

        {/* Sign out */}
        <button
          type="button"
          onClick={handleSignOut}
          className={`${styles.retroBtn} ${styles.signOutBtn}`}
        >
          LEAVE STATION
        </button>
      </div>
    </div>
  );
});
