import { memo } from "react";
import { ArrowLeft, CheckCircle2, AlertTriangle, Mail } from "lucide-react";
import { EsteLogo } from "@/EsteCosmos/components/esteLogo";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import styles from "./staticPages.module.css";

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "";

function ContactLine() {
  if (!CONTACT_EMAIL) {
    return (
      <p className={styles.paragraph}>
        <Mail size={14} className={styles.inlineIcon} /> Set{" "}
        <code>VITE_CONTACT_EMAIL</code> in your environment to display a direct support email
        address here.
      </p>
    );
  }
  return (
    <p className={styles.paragraph}>
      <Mail size={14} className={styles.inlineIcon} /> Questions or data requests:{" "}
      <a className={styles.link} href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
    </p>
  );
}

export const PrivacyPage = memo(function PrivacyPage({ onBack }) {
  useDocumentMeta({
    title: "Privacy Policy",
    description: "How Este Cosmos stores, protects, and lets you export your vehicle telemetry data.",
  });

  return (
    <main className={styles.page}>
      <article className={styles.card}>
        <header className={styles.header}>
          <h1 className={styles.title}>PRIVACY POLICY</h1>
          <p className={styles.meta}>Last updated: December 19, 2026</p>
        </header>

        <section className={styles.section}>
          <h2 className={styles.heading}>1. Data We Store</h2>
          <p className={styles.paragraph}>
            Este Cosmos stores the email address used for authentication and the vehicle records you
            enter (vehicles, fuel fill-ups, service records, tire pressure logs, maintenance
            reminders, and reimbursement entries). Data is isolated per user account in Firebase
            Firestore under strict owner-only security rules.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>2. Browser Storage &amp; Offline Caching</h2>
          <p className={styles.paragraph}>
            Essential browser storage (<code>localStorage</code>, IndexedDB, and the Service Worker
            cache) is used to keep your theme, unit preference, offline edits, and app shell working
            without a connection. Optional anonymous usage analytics remain disabled unless you
            explicitly accept them in the privacy banner.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>3. Third-Party Services</h2>
          <p className={styles.paragraph}>
            Authentication and cloud sync run on Google Firebase. Optional vehicle make/model
            lookups query the U.S. EPA FuelEconomy.gov API directly from your browser when online;
            manual offline entry is always available.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>4. Your Control &amp; Contact</h2>
          <p className={styles.paragraph}>
            You can export your complete dataset as JSON or CSV at any time from Console → Data
            Backup &amp; Export, or permanently delete vehicles and log records directly inside the
            app.
          </p>
          <ContactLine />
        </section>

        <button type="button" className={styles.primaryBtn} onClick={onBack}>
          <ArrowLeft size={16} /> BACK TO APP
        </button>
      </article>
    </main>
  );
});

export const TermsPage = memo(function TermsPage({ onBack }) {
  useDocumentMeta({
    title: "Terms of Service",
    description: "Terms of use for the Este Cosmos vehicle telemetry and logistics web app.",
  });

  return (
    <main className={styles.page}>
      <article className={styles.card}>
        <header className={styles.header}>
          <h1 className={styles.title}>TERMS OF SERVICE</h1>
          <p className={styles.meta}>Last updated: December 19, 2026</p>
        </header>

        <section className={styles.section}>
          <h2 className={styles.heading}>1. Use of the Service</h2>
          <p className={styles.paragraph}>
            Este Cosmos is provided as a personal vehicle tracking and expense logging tool. You are
            responsible for the accuracy of the odometer, fuel, maintenance, and reimbursement
            figures you record, and for maintaining the security of your account credentials.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>2. Informational Estimates Only</h2>
          <p className={styles.paragraph}>
            Fuel efficiency figures, oil/tire health percentages, maintenance reminders, and cost
            summaries are informational estimates based solely on user-entered data. Always follow
            your vehicle manufacturer’s official manual and safety recommendations.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>3. Backups &amp; Availability</h2>
          <p className={styles.paragraph}>
            The app is provided “as is” without warranties of uninterrupted availability. You should
            periodically export JSON or CSV backups of records needed for tax or reimbursement
            reporting.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>4. Contact</h2>
          <ContactLine />
        </section>

        <button type="button" className={styles.primaryBtn} onClick={onBack}>
          <ArrowLeft size={16} /> BACK TO APP
        </button>
      </article>
    </main>
  );
});

export const NotFoundPage = memo(function NotFoundPage({ onBack }) {
  useDocumentMeta({
    title: "Page Not Found",
    description: "The requested Este Cosmos route could not be found.",
  });

  return (
    <main className={styles.page}>
      <article className={`${styles.card} ${styles.centered}`}>
        <AlertTriangle size={48} className={styles.warnIcon} />
        <p className={styles.code}>404</p>
        <h1 className={styles.title}>COORDINATES NOT FOUND</h1>
        <p className={styles.paragraph}>
          That route doesn’t exist in Este Cosmos. Head back to My Garage to continue tracking
          your fleet.
        </p>
        <button type="button" className={styles.primaryBtn} onClick={onBack}>
          <EsteLogo size={18} decorative /> RETURN TO GARAGE
        </button>
      </article>
    </main>
  );
});

export const ThankYouPage = memo(function ThankYouPage({ userEmail, onContinue }) {
  useDocumentMeta({
    title: "Welcome Aboard",
    description: "Your Este Cosmos account is ready. Add your first vehicle to begin.",
  });

  return (
    <main className={styles.page}>
      <article className={`${styles.card} ${styles.centered}`}>
        <CheckCircle2 size={48} className={styles.okIcon} />
        <h1 className={styles.title}>WELCOME TO ESTE COSMOS</h1>
        <p className={styles.paragraph}>
          Your account{userEmail ? ` (${userEmail})` : ""} is active and isolated under owner-only
          Firestore security rules. Next, add your first vehicle to start logging fuel,
          maintenance, tire pressure, and reimbursements.
        </p>
        <button type="button" className={styles.primaryBtn} onClick={onContinue}>
          <EsteLogo size={18} decorative /> OPEN GARAGE
        </button>
      </article>
    </main>
  );
});
