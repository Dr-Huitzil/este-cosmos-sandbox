import { useState, useCallback } from "react";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { getLocalDateString, parseLocalDate } from "@/util/fuel-utils";
import { STORAGE_SCHEMA_VERSION } from "@/util/storage";
import { buildCsv, validateBackupPayload } from "@/util/backup-validation";
import { trackEvent } from "@/util/analytics";

const SUBCOLLECTIONS = [
  "fuelEntries",
  "serviceEntries",
  "tirePressureEntries",
  "reclaimEntries",
  "maintenanceItems",
];

const MAX_BATCH_WRITES = 500;

async function commitWritesInChunks(firestore, operations) {
  for (let i = 0; i < operations.length; i += MAX_BATCH_WRITES) {
    const batch = writeBatch(firestore);
    for (const op of operations.slice(i, i + MAX_BATCH_WRITES)) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

function downloadBlob(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function inDateRange(dateStr, range) {
  if (!range || range === "all") return true;
  const days = parseInt(range, 10);
  if (!Number.isFinite(days)) return true;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setHours(0, 0, 0, 0);
  return parseLocalDate(dateStr) >= cutoff;
}

/**
 * Provides validated JSON backup/restore and per-vehicle CSV export.
 */
export function useFleetBackup({ user, firestore, vehicles, toast }) {
  const [isTransferring, setIsTransferring] = useState(false);

  const exportBackup = useCallback(async () => {
    if (!user || !firestore) return;
    setIsTransferring(true);
    try {
      const exportedVehicles = await Promise.all(
        vehicles.map(async (v) => {
          const snaps = await Promise.all(
            SUBCOLLECTIONS.map((sub) =>
              getDocs(collection(firestore, "userProfiles", user.uid, "vehicles", v.id, sub)),
            ),
          );
          const subData = {};
          SUBCOLLECTIONS.forEach((sub, idx) => {
            subData[sub] = snaps[idx].docs.map((d) => ({ id: d.id, ...d.data() }));
          });
          return { ...v, ...subData };
        }),
      );

      const payload = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        vehicles: exportedVehicles,
      };
      downloadBlob(
        JSON.stringify(payload, null, 2),
        "application/json",
        `este-cosmos-backup-${getLocalDateString()}.json`,
      );
      toast({
        title: "EXPORT COMPLETE",
        description: `Exported ${exportedVehicles.length} vehicle(s).`,
      });
      trackEvent("backup_exported", { vehicle_count: exportedVehicles.length });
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
  }, [user, firestore, vehicles, toast]);

  const exportCsv = useCallback(
    async ({ vehicleId, dataset = "fuel", range = "all" }) => {
      if (!user || !firestore || !vehicleId) {
        toast({
          variant: "destructive",
          title: "NO VEHICLE SELECTED",
          description: "Select or add a vehicle before exporting CSV.",
        });
        return;
      }

      setIsTransferring(true);
      try {
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        const safeName = (vehicle?.name || vehicleId)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");

        let headers = [];
        let rows = [];

        if (dataset === "fuel") {
          const snap = await getDocs(
            collection(firestore, "userProfiles", user.uid, "vehicles", vehicleId, "fuelEntries"),
          );
          headers = [
            "Date",
            "Odometer (mi)",
            "Volume (gal)",
            "Price/Gal (USD)",
            "Total Cost (USD)",
            "Full Tank",
            "Station",
            "MPG",
            "Notes",
          ];
          rows = snap.docs
            .map((d) => d.data())
            .filter((e) => inDateRange(e.day, range))
            .sort((a, b) => parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime())
            .map((e) => [
              e.day,
              e.odometer,
              e.fuelQuantity,
              e.fuelPrice ?? "",
              e.totalPrice ?? "",
              e.isFull ? "Yes" : "No",
              e.gasStation || "",
              e.mileage || "",
              e.notes || "",
            ]);
        } else if (dataset === "service") {
          const snap = await getDocs(
            collection(
              firestore,
              "userProfiles",
              user.uid,
              "vehicles",
              vehicleId,
              "serviceEntries",
            ),
          );
          headers = [
            "Date",
            "Odometer (mi)",
            "Service Type",
            "Provider",
            "Total Cost (USD)",
            "Reimbursable",
            "Reimbursement (USD)",
            "Description",
          ];
          rows = snap.docs
            .map((d) => d.data())
            .filter((e) => inDateRange(e.date, range))
            .sort((a, b) => parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime())
            .map((e) => [
              e.date,
              e.odometerReading,
              e.serviceType || "",
              e.provider || "",
              e.totalCost ?? "",
              e.reimbursable ? "Yes" : "No",
              e.reimbursementAmount ?? 0,
              e.description || "",
            ]);
        } else if (dataset === "reclaim") {
          const snap = await getDocs(
            collection(
              firestore,
              "userProfiles",
              user.uid,
              "vehicles",
              vehicleId,
              "reclaimEntries",
            ),
          );
          headers = ["Date", "Amount (USD)", "Description"];
          rows = snap.docs
            .map((d) => d.data())
            .filter((e) => inDateRange(e.day, range))
            .sort((a, b) => parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime())
            .map((e) => [e.day, e.amount ?? "", e.description || ""]);
        } else if (dataset === "tires") {
          const snap = await getDocs(
            collection(
              firestore,
              "userProfiles",
              user.uid,
              "vehicles",
              vehicleId,
              "tirePressureEntries",
            ),
          );
          headers = ["Date", "Front Left (PSI)", "Front Right (PSI)", "Rear Left (PSI)", "Rear Right (PSI)"];
          rows = snap.docs
            .map((d) => d.data())
            .filter((e) => inDateRange(e.date, range))
            .sort((a, b) => parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime())
            .map((e) => [
              String(e.date || "").slice(0, 10),
              e.frontLeft,
              e.frontRight,
              e.rearLeft,
              e.rearRight,
            ]);
        }

        const csv = buildCsv(headers, rows);
        downloadBlob(
          csv,
          "text/csv;charset=utf-8",
          `este-cosmos-${safeName || "vehicle"}-${dataset}-${range}-${getLocalDateString()}.csv`,
        );
        toast({
          title: "CSV EXPORTED",
          description: `Exported ${rows.length} ${dataset} row(s).`,
        });
        trackEvent("csv_exported", { dataset, range, row_count: rows.length });
      } catch (err) {
        console.error("[CSV Export]", err);
        toast({
          variant: "destructive",
          title: "CSV EXPORT FAILED",
          description: "Unable to export CSV file.",
        });
      } finally {
        setIsTransferring(false);
      }
    },
    [user, firestore, vehicles, toast],
  );

  const importBackup = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !user || !firestore) return;
      setIsTransferring(true);
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const { vehicles: validVehicles, skippedCount } = validateBackupPayload(parsed);

        const operations = [];
        for (const v of validVehicles) {
          operations.push({
            ref: doc(firestore, "userProfiles", user.uid, "vehicles", v.id),
            data: v.data,
          });
          for (const [subName, items] of Object.entries(v.subcollections)) {
            for (const item of items) {
              operations.push({
                ref: doc(
                  firestore,
                  "userProfiles",
                  user.uid,
                  "vehicles",
                  v.id,
                  subName,
                  item.id,
                ),
                data: item.data,
              });
            }
          }
        }

        if (operations.length === 0) {
          throw new Error("No valid records found in backup file.");
        }

        await commitWritesInChunks(firestore, operations);

        toast({
          title: "IMPORT COMPLETE",
          description:
            skippedCount > 0
              ? `Synced ${operations.length} record(s). Skipped ${skippedCount} invalid record(s).`
              : `Synced ${operations.length} record(s) from backup.`,
        });
        trackEvent("backup_imported", {
          synced_count: operations.length,
          skipped_count: skippedCount,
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
    },
    [user, firestore, toast],
  );

  return { isTransferring, exportBackup, exportCsv, importBackup };
}
