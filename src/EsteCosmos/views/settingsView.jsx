import { memo, useCallback, useMemo, useRef, useState } from "react";
import { signOut, updateProfile } from "firebase/auth";
import { useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { useAuth, useFirestore, useUser } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { useDismiss } from "@/hooks/useDismiss";
import { useFleetBackup } from "@/hooks/useFleetBackup";
import { isSafePhotoURL } from "@/util/fuel-utils";
import { PALETTES, TEXTURES } from "@/util/themes";
import { OptionDropdown } from "@/ui/optionDropdown";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./settingsView.module.css";

/**
 * Settings view — pilot identity, theme controls, backup Export/Import, sign out.
 */
export const SettingsView = memo(function SettingsView() {
  const { user } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const { isDarkMode, palette, texture, toggleTheme, setPalette, setTexture } = useTheme();
  const { handleMigrateMPG, vehicles } = useFleet();
  const { isTransferring, exportBackup, importBackup } = useFleetBackup({
    user,
    firestore,
    vehicles,
    toast,
  });

  const fileInputRef = useRef(null);
  const paletteMenuRef = useRef(null);
  const textureMenuRef = useRef(null);
  const dropdownRefs = useMemo(() => [paletteMenuRef, textureMenuRef], []);
  const [openDropdown, setOpenDropdown] = useState(null); // "palette" | "texture" | null
  const [isUpdating, setIsUpdating] = useState(false);

  const closeDropdown = useCallback(() => setOpenDropdown(null), []);
  useDismiss(Boolean(openDropdown), dropdownRefs, closeDropdown);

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
        const friendlyError =
          err.code === "auth/requires-recent-login"
            ? "For your security, please sign in again to update your profile."
            : "Failed to update signal. Please try again.";
        toast({ variant: "destructive", title: "Update Failed", description: friendlyError });
        console.error("[Profile Update]", err);
      } finally {
        setIsUpdating(false);
      }
    },
    [auth, toast],
  );

  return (
    <div className={sharedStyles.viewPad}>
      <h2 className={sharedStyles.viewTitle}>
        APP<span className={sharedStyles.viewTitleSecondary}>CONFIG</span>
      </h2>

      <div className={styles.settingsGrid}>
        {/* Pilot Identity */}
        <div className={`${sharedStyles.retroCard} ${styles.settingsCard}`}>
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
              <h4 className={styles.pilotName}>{user.displayName || "PILOT"}</h4>
              <p className={styles.pilotEmail}>{user.email}</p>
            </div>
          </div>
          <form onSubmit={handleUpdateProfile} className={styles.settingsForm}>
            <div className={sharedStyles.fieldGroup}>
              <label htmlFor="settings-display-name" className={sharedStyles.label}>
                DISPLAY NAME
              </label>
              <input
                id="settings-display-name"
                name="displayName"
                defaultValue={user.displayName || ""}
                className={sharedStyles.input}
              />
            </div>
            <button
              type="submit"
              disabled={isUpdating}
              className={`${sharedStyles.retroBtn} ${styles.updateBtn}`}
            >
              {isUpdating ? "UPDATING..." : "UPDATE SIGNAL"}
            </button>
          </form>
        </div>

        {/* Visual Filters */}
        <div
          className={`${sharedStyles.retroCard} ${styles.settingsCard} ${styles.settingsCardSecondary}`}
        >
          <h3 className={styles.settingsCardTitle}>VISUAL FILTERS</h3>
          <div className={styles.filterStack}>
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
                  onChange={(e) => toggleTheme(e)}
                />
                <span className={styles.toggleTrack}>
                  <span className={styles.toggleThumb} />
                </span>
              </label>
            </div>

            <OptionDropdown
              menuRef={paletteMenuRef}
              label="COLOR PALETTE"
              subLabel="3-Accent Cockpit Theme"
              options={PALETTES}
              selectedId={palette}
              isOpen={openDropdown === "palette"}
              onToggle={() => setOpenDropdown((prev) => (prev === "palette" ? null : "palette"))}
              onSelect={(id, e) => {
                setPalette(id, e);
                setOpenDropdown(null);
              }}
              styles={styles}
              renderPreview={(opt) => (
                <span className={styles.inlineSwatchBars} aria-hidden="true">
                  <span style={{ backgroundColor: opt.swatches[0] }} />
                  <span style={{ backgroundColor: opt.swatches[1] }} />
                  <span style={{ backgroundColor: opt.swatches[2] }} />
                </span>
              )}
            />

            <OptionDropdown
              menuRef={textureMenuRef}
              label="SURFACE TEXTURE"
              subLabel="Background Grid Finish"
              options={TEXTURES}
              selectedId={texture}
              isOpen={openDropdown === "texture"}
              onToggle={() => setOpenDropdown((prev) => (prev === "texture" ? null : "texture"))}
              onSelect={(id) => {
                setTexture(id);
                setOpenDropdown(null);
              }}
              styles={styles}
              renderPreview={(opt) => (
                <span
                  className={`${styles.inlineTexturePreview} ${styles[`tex_${opt.id}`] || ""}`}
                  aria-hidden="true"
                />
              )}
            />
          </div>
        </div>

        {/* Data Backup & Restore */}
        <div
          className={`${sharedStyles.retroCard} ${styles.settingsCard} ${styles.settingsCardThird}`}
        >
          <h3 className={styles.settingsCardTitle}>DATA BACKUP</h3>
          <p className={styles.cardDesc}>
            Export all vehicles and logs as versioned JSON, or restore from a previous backup.
          </p>
          <div className={styles.backupActions}>
            <button
              type="button"
              disabled={isTransferring}
              onClick={exportBackup}
              className={`${sharedStyles.retroBtn} ${styles.backupBtn}`}
            >
              {isTransferring ? "WORKING..." : "EXPORT JSON"}
            </button>
            <button
              type="button"
              disabled={isTransferring}
              onClick={() => fileInputRef.current?.click()}
              className={`${sharedStyles.retroBtn} ${styles.backupBtn}`}
            >
              IMPORT JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className={styles.hiddenFileInput}
              aria-label="Import JSON backup file"
              onChange={importBackup}
            />
          </div>
        </div>

        {/* Database Calibration */}
        <div
          className={`${sharedStyles.retroCard} ${styles.settingsCard} ${styles.settingsCardSecondary}`}
        >
          <h3 className={styles.settingsCardTitle}>SYSTEM MAINTENANCE</h3>
          <p className={styles.cardDesc}>
            Identify and correct historical fuel logs with inaccurate telemetry.
          </p>
          <button
            type="button"
            onClick={handleMigrateMPG}
            className={`${sharedStyles.retroBtn} ${styles.updateBtn}`}
          >
            RUN CALIBRATION
          </button>
        </div>

        {/* Sign out */}
        <button
          type="button"
          onClick={handleSignOut}
          className={`${sharedStyles.retroBtn} ${styles.signOutBtn}`}
        >
          LEAVE STATION
        </button>
      </div>
    </div>
  );
});

export default SettingsView;
