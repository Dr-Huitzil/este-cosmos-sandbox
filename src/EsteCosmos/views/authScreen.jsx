import { useState, useEffect } from "react";
import { useAuth } from "@/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { FormError } from "@/ui/formError";
import styles from "@/EsteCosmos/views/authScreen.module.css";

function CredentialsFields({ idPrefix, placeholder, hasError }) {
  return (
    <>
      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-email`} className={styles.label}>
          Email
        </label>
        <input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={placeholder}
          aria-invalid={hasError ? "true" : undefined}
          required
          className={styles.input}
        />
      </div>
      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-password`} className={styles.label}>
          Password
        </label>
        <input
          id={`${idPrefix}-password`}
          name="password"
          type="password"
          autoComplete={idPrefix === "auth" ? "current-password" : "new-password"}
          minLength={idPrefix === "auth" ? undefined : 6}
          aria-invalid={hasError ? "true" : undefined}
          required
          className={styles.input}
        />
      </div>
    </>
  );
}

/**
 * Auth screen with login / signup tabs, inline error states, legal links, and CTA above the fold.
 */
export function AuthScreen({ onOpenLegal, onSignupSuccess }) {
  const auth = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [authTab, setAuthTab] = useState("login"); // login | signup
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [formError, setFormError] = useState("");

  useDocumentMeta({
    title: authTab === "login" ? "Sign In" : "Create Account",
    description:
      "Sign in to Este Cosmos to track fuel economy, maintenance reminders, tire pressure, and Berry Reclaim reimbursements offline-first.",
  });

  useEffect(() => {
    if (!isForgotMode) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsForgotMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isForgotMode]);

  const handleAuth = async (e, type) => {
    e.preventDefault();
    setFormError("");
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      if (type === "login") {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
        onSignupSuccess?.();
      }
    } catch (error) {
      const msg = error?.message || "Authentication failed. Please check your credentials.";
      setFormError(msg);
      toast({
        variant: "destructive",
        title: "Link Terminated",
        description: msg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!resetEmail.trim()) {
      setFormError("Please enter your registered email address.");
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      toast({
        title: "RESET EMAIL SENT",
        description: "Check your email inbox for password recovery instructions.",
      });
      setIsForgotMode(false);
    } catch (error) {
      const msg = error?.message || "Unable to send password reset email.";
      setFormError(msg);
      toast({
        variant: "destructive",
        title: "RESET FAILED",
        description: msg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isLogin = authTab === "login";

  return (
    <div className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h1 className={styles.title}>ESTE</h1>
          <h2 className={styles.titleAccent}>COSMOS</h2>
          <p className={styles.subtitle}>OFFLINE-FIRST FUEL TELEMETRY &amp; FLEET LOGISTICS</p>
        </div>

        <div className={styles.tabList}>
          <button
            type="button"
            className={`${styles.tabBtn} ${isLogin ? styles.tabBtnActive : ""}`}
            onClick={() => {
              setFormError("");
              setAuthTab("login");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${!isLogin ? styles.tabBtnActive : ""}`}
            onClick={() => {
              setFormError("");
              setAuthTab("signup");
            }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={(e) => handleAuth(e, authTab)} className={styles.form}>
          <FormError message={formError} />
          <CredentialsFields
            idPrefix={isLogin ? "auth" : "auth-s"}
            placeholder={isLogin ? "you@example.com" : "you@example.com"}
            hasError={Boolean(formError)}
          />
          <button type="submit" disabled={isLoading} className={styles.submitBtn}>
            {isLoading && <Loader2 className={styles.spinner} />}
            {isLogin ? "Enter Hangar" : "Start Tracking Free"}
          </button>

          {isLogin && (
            <button
              type="button"
              className={styles.forgotBtn}
              onClick={() => {
                setFormError("");
                setIsForgotMode(true);
              }}
            >
              Forgot Password?
            </button>
          )}
        </form>

        {isLogin && isForgotMode && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-dialog-title"
            className={styles.forgotOverlay}
          >
            <form onSubmit={handleResetPassword} className={styles.form}>
              <h3 id="forgot-dialog-title" className={styles.forgotTitle}>
                Password Recovery
              </h3>
              <p className={styles.forgotDesc}>Enter your registered email to reset access.</p>
              <FormError message={formError} />
              <div className={styles.fieldGroup}>
                <label htmlFor="reset-email" className={styles.label}>
                  Registered Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  className={styles.input}
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
              </div>
              <div className={styles.forgotActions}>
                <button type="submit" disabled={isLoading} className={styles.submitBtn}>
                  {isLoading && <Loader2 className={styles.spinner} />}
                  Send Reset Link
                </button>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => {
                    setFormError("");
                    setIsForgotMode(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className={styles.legalRow}>
          <button
            type="button"
            className={styles.legalLink}
            onClick={() => onOpenLegal?.("/privacy")}
          >
            Privacy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className={styles.legalLink}
            onClick={() => onOpenLegal?.("/terms")}
          >
            Terms
          </button>
        </div>
        <p className={styles.footer}>Floating through the emptiness of space</p>
      </div>
    </div>
  );
}
