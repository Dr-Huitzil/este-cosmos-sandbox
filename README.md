# Este Cosmos

**Offline-first vehicle fuel telemetry, maintenance reminders, and Berry Reclaim expense tracking — styled for deep space.**

Este Cosmos is a personal vehicle telemetry web application built with React 19, Vite 8, Recharts 3, and Firebase 12. It tracks fuel fill-ups, service logs, tire pressure, custom recurring maintenance reminders, and **Berry Reclaim** reimbursements across a multi-vehicle fleet inside a neo-brutalist cockpit interface.

---

## Features

- **Multi-vehicle fleet management** — register vehicles with EPA Year/Make/Model lookup (with automatic offline manual fallback), custom name, fuel type, optional tank size, and **per-vehicle thresholds** (`oilIntervalMiles`, `tireRotationIntervalMiles`, `targetPsi`). Unselected vehicle cards display cached `latestOdometer` and `averageMpg`.
- **Fuel logging** — record date, odometer, volume, total cost, gas station (with autofill history), full/partial tank toggle, and notes. Price-per-gallon is intentionally omitted from the input form to avoid pump rounding drift.
- **Dynamic MPG + calibration** — fuel efficiency is calculated dynamically across consecutive full-tank fill-ups (including intermediate partial fills) so backdated edits update charts immediately. A **Run Calibration** utility remains in Console to batch-update stored `mileage` values and vehicle summary stats.
- **Service logs & custom reminders** — log oil changes, tire rotations, and custom maintenance with reimbursable Berry Reclaim amounts. Track custom mileage-based and date-based reminders (e.g., air filter, brakes, coolant, registration) with remaining distance/days and overdue alerts.
- **Tire pressure logs** — record date-stamped four-corner readings (`FL`, `FR`, `RL`, `RR`) with low-pressure alerts using each vehicle's configured threshold (default `32 PSI`).
- **Unified Berry Reclaim & Systems analytics** — Efficiency and Fuel Price Trend charts, Maintenance Spend donut chart, TCO KPI strip (`Gross Cost`, `Berry Reclaimed`, `Net TCO`, `Cost / mi|km`), **Berry Reclaim** breakdown combining fuel + service spend and Berry deposits + service reimbursements, and a **Fleet-Wide Comparison** (`All Vehicles`) mode with side-by-side table and bar chart.
- **Compact Hangar vs. full Blackbox ledger** — **Hangar** shows the 5 most recent Fuel, Maintenance, and Tire entries with a link to **Blackbox**. **Blackbox** renders all four ledgers (Fuel, Berry Reclaim, Service, Tire Pressure) with search, filters, and pagination.
- **Imperial & Metric unit system** — toggle between Imperial (`mi / gal / PSI`) and Metric (`km / L / bar`) in Console. Canonical units (`mi / gal / PSI / USD`) are stored in Firestore while both displays and form inputs adapt to the active selection.
- **Offline-first PWA & backup/export** — Firestore persistent multi-tab cache, versioned Service Worker (`sw.js`) with an interactive **Update Ready** reload toast, complete PNG favicon/PWA icon set, validated JSON backup/restore, and formula-safe per-vehicle CSV export.
- **Production polish** — custom 404 page, signup Thank You / Welcome screen, Privacy Policy and Terms pages, per-route document titles & OpenGraph metadata, `robots.txt` + `sitemap.xml`, accessible inline form errors, React Error Boundary, and an opt-in storage/analytics consent banner.
- **Customization** — dark/light mode, 7 tri-accent color palettes, and 6 background surface textures persisted in `localStorage`.

---

## Views & Navigation

| View | Nav Label | Purpose |
|---|---|---|
| Dashboard | **HANGAR** | Fleet cards, alerts, compact recent-5 Fuel/Maintenance/Tire logs, Diagnostics, and custom Reminders |
| Logs | **BLACKBOX** | Full searchable, filterable, paginated ledger for Fuel, Berry Reclaim, Service, and Tire Pressure |
| Analytics | **SYSTEMS** | Efficiency & Fuel Price trends, Maintenance Spend, TCO KPIs, unified Berry Reclaim, and All-Vehicles comparison |
| Settings | **CONSOLE** | Profile, dark mode, palette/texture, Imperial/Metric units, JSON backup/restore, CSV export, Run Calibration, privacy toggle, legal links |

Static routes handled client-side: `/privacy`, `/terms`, `/welcome`, and a custom `404` page for unknown paths (backed by Netlify's SPA redirect rule in `netlify.toml`).

---

## Architecture

```
src/
├── app/                     # Entry point, App shell, global CSS
├── contexts/                # Theme/units, Navigation, Modal, Fleet, Analytics providers
├── EsteCosmos/
│   ├── esteCosmos.jsx       # Layout shell, client routing, consent banner, lazy views/modals
│   ├── views/               # authScreen, dashboardView, logsView, analyticsView, settingsView, staticPages
│   ├── components/          # vehicleCard, fuelLogTable, serviceLogTable, reclaimLogTable, diagnosticsPanel, quickActionMenu, navItem
│   └── modals/              # vehicleModal, fuelLogModal, serviceLogModal, tireLogModal, reclaimModal, maintenanceItemModal
├── firebase/                # Firebase init (persistent cache), auth/user provider, non-blocking CRUD, error bus
├── hooks/                   # ToastProvider, useDocumentMeta, useEpaMenu, useFleetBackup, fleet/* CRUD hooks
├── ui/                      # ErrorBoundary, ConsentBanner, SwUpdateToast, FormError, Modal, TableControls, SwipeActionRow, HoldToConfirmButton, NumberOdometer, Toaster
└── util/                    # fuel-utils, units, backup-validation, constants, themes, storage, analytics
functions/                   # Retained Edge Impulse TinyML Cloud Functions backend (pending offline Web Worker migration)
public/                      # favicon set, icon-192/512, apple-touch-icon, og-image.png, manifest.webmanifest, sw.js, robots.txt, sitemap.xml
```

---

## Data Model & Security

All user data lives under `userProfiles/{userId}/vehicles/{vehicleId}/` with subcollections:

- `fuelEntries`
- `serviceEntries`
- `tirePressureEntries`
- `reclaimEntries`
- `maintenanceItems`

[firestore.rules](firestore.rules) enforces owner-only access (`request.auth.uid == userId`) **and** server-side field/type/range validation on every collection. Deleting a vehicle supports a 5-second **Undo** toast before cleaning up its subcollections in batches.

---

## Environment Variables

Configure `.env.local` (git-ignored):

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=

# Optional: displayed on the Privacy Policy & Terms pages
VITE_CONTACT_EMAIL=
```

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run test` | Run Vitest unit & component tests |
| `npm run lint` | Run ESLint checks |
| `npm run build` | Validate and generate the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Roadmap

- Re-integrate the Edge Impulse TinyML anomaly classifier inside a **client-side Web Worker** (WebAssembly / WebNN) so inference runs 100% offline.
- Optional receipt image attachments for fuel/service logs.

---

*Floating through the emptiness of space.*
