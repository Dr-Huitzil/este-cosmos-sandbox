import { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import {
  Loader2,
  Eye,
  EyeOff,
  Check,
  Circle,
  AlertTriangle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { FormError } from "@/ui/formError";
import {
  MIN_PASSWORD_LENGTH,
  evaluatePassword,
  validatePasswordConfirmation,
  getAuthErrorMessage,
} from "@/util/password-validation";
import styles from "@/EsteCosmos/views/authScreen.module.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  hasError,
  describedBy,
  showPassword,
  onToggleVisibility,
  onCapsLockChange,
  inputRef,
  placeholder,
}) {
  const handleKeyEvent = (e) => {
    if (typeof e.getModifierState === "function") {
      onCapsLockChange?.(e.getModifierState("CapsLock"));
    }
  };

  return (
    <div className={styles.fieldGroup}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.passwordWrap}>
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={showPassword ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyEvent}
          onKeyUp={handleKeyEvent}
          onBlur={() => onCapsLockChange?.(false)}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedBy}
          required
          className={`${styles.input} ${styles.passwordInput}`}
        />
        <button
          type="button"
          className={styles.toggleVisibilityBtn}
          onClick={onToggleVisibility}
          aria-label={showPassword ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={showPassword}
        >
          {showPassword ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

/**
 * Auth screen with login / signup tabs, password strength validation, confirmation,
 * visibility toggles, Caps Lock notice, sanitized error states, and legal links.
 */
export function AuthScreen({ onOpenLegal, onSignupSuccess }) {
  const auth = useAuth();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [authTab, setAuthTab] = useState("login"); // login | signup
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [formError, setFormError] = useState("");
  const [invalidField, setInvalidField] = useState(null); // "email" | "password" | "confirm" | null

  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const confirmInputRef = useRef(null);

  const isLogin = authTab === "login";

  const passwordEval = useMemo(() => evaluatePassword(password, email), [password, email]);
  const confirmCheck = useMemo(
    () => validatePasswordConfirmation(password, confirmPassword),
    [password, confirmPassword],
  );

  useDocumentMeta({
    title: isLogin ? "Sign In" : "Create Account",
    description:
      "Sign in to Este Cosmos to track fuel economy, maintenance reminders, tire pressure, and reimbursements offline-first.",
  });

  useEffect(() => {
    if (!isForgotMode) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsForgotMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isForgotMode]);

  const switchTab = (nextTab) => {
    if (nextTab === authTab) return;
    setFormError("");
    setInvalidField(null);
    setDisplayName("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setCapsLockOn(false);
    setAuthTab(nextTab);
  };

  const handleAuth = async (e, type) => {
    e.preventDefault();
    setFormError("");
    setInvalidField(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFormError("Please enter a valid email address.");
      setInvalidField("email");
      emailInputRef.current?.focus();
      return;
    }

    if (type === "login") {
      if (!password) {
        setFormError("Please enter your password.");
        setInvalidField("password");
        passwordInputRef.current?.focus();
        return;
      }
    } else {
      const check = evaluatePassword(password, trimmedEmail);
      if (!check.isValid) {
        setFormError(check.error);
        setInvalidField("password");
        passwordInputRef.current?.focus();
        return;
      }

      const matchCheck = validatePasswordConfirmation(password, confirmPassword);
      if (!matchCheck.matches) {
        setFormError(matchCheck.error);
        setInvalidField("confirm");
        confirmInputRef.current?.focus();
        return;
      }
    }

    setIsLoading(true);
    try {
      if (type === "login") {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        const trimmedName = displayName.trim().slice(0, 100);
        if (trimmedName && credential?.user) {
          await updateProfile(credential.user, { displayName: trimmedName });
        }
        onSignupSuccess?.();
      }
    } catch (error) {
      const msg = getAuthErrorMessage(error);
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
    const trimmed = resetEmail.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setFormError("Please enter your registered email address.");
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      toast({
        title: "RESET EMAIL SENT",
        description: "Check your email inbox for password recovery instructions.",
      });
      setIsForgotMode(false);
    } catch (error) {
      const msg = getAuthErrorMessage(error, "Unable to send password reset email.");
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

  const idPrefix = isLogin ? "auth" : "auth-s";
  const levelClass = styles[`strength_${passwordEval.level}`] || "";

  return (
    <div className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h1 className={styles.title}>ESTE</h1>
          <h2 className={styles.titleAccent}>COSMOS</h2>
          <p className={styles.subtitle}>OFFLINE-FIRST FUEL TELEMETRY &amp; FLEET LOGISTICS</p>
        </div>

        <div className={styles.tabList} role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={isLogin}
            className={`${styles.tabBtn} ${isLogin ? styles.tabBtnActive : ""}`}
            onClick={() => switchTab("login")}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLogin}
            className={`${styles.tabBtn} ${!isLogin ? styles.tabBtnActive : ""}`}
            onClick={() => switchTab("signup")}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={(e) => handleAuth(e, authTab)} noValidate className={styles.form}>
          <FormError message={formError} />

          {!isLogin && (
            <div className={styles.fieldGroup}>
              <label htmlFor={`${idPrefix}-display-name`} className={styles.label}>
                Display Name
              </label>
              <input
                id={`${idPrefix}-display-name`}
                name="displayName"
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="Pilot name (optional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={styles.input}
              />
            </div>
          )}

          <div className={styles.fieldGroup}>
            <label htmlFor={`${idPrefix}-email`} className={styles.label}>
              Email
            </label>
            <input
              ref={emailInputRef}
              id={`${idPrefix}-email`}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (invalidField === "email") setInvalidField(null);
              }}
              aria-invalid={invalidField === "email" ? "true" : undefined}
              required
              className={styles.input}
            />
          </div>

          <PasswordInput
            inputRef={passwordInputRef}
            id={`${idPrefix}-password`}
            name="password"
            label="Password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (invalidField === "password") setInvalidField(null);
            }}
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={isLogin ? undefined : MIN_PASSWORD_LENGTH}
            hasError={invalidField === "password"}
            describedBy={!isLogin ? `${idPrefix}-password-requirements` : undefined}
            showPassword={showPassword}
            onToggleVisibility={() => setShowPassword((prev) => !prev)}
            onCapsLockChange={setCapsLockOn}
            placeholder={isLogin ? "Enter password" : `At least ${MIN_PASSWORD_LENGTH} characters`}
          />

          {capsLockOn && (
            <p className={styles.capsNotice} role="status">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>Caps Lock is on</span>
            </p>
          )}

          {!isLogin && (
            <>
              <div
                id={`${idPrefix}-password-requirements`}
                className={styles.strengthPanel}
                aria-live="polite"
              >
                <div className={styles.strengthHeader}>
                  <span className={styles.strengthTitle}>Password Strength</span>
                  <span className={`${styles.strengthLabel} ${levelClass}`}>
                    {passwordEval.label || "Required"}
                  </span>
                </div>
                <div
                  className={styles.strengthMeter}
                  role="progressbar"
                  aria-label="Password strength"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={passwordEval.score}
                  aria-valuetext={passwordEval.label || "Empty"}
                >
                  {[1, 2, 3, 4].map((segment) => (
                    <span
                      key={segment}
                      className={`${styles.strengthSegment} ${
                        segment <= passwordEval.score ? levelClass : ""
                      }`}
                    />
                  ))}
                </div>
                <ul className={styles.ruleList}>
                  {passwordEval.rules.map((rule) => (
                    <li
                      key={rule.id}
                      className={`${styles.ruleItem} ${rule.passed ? styles.rulePassed : ""}`}
                    >
                      {rule.passed ? (
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                      ) : (
                        <Circle size={10} strokeWidth={2.5} aria-hidden="true" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
                {passwordEval.isCommon && (
                  <p className={styles.ruleWarning}>
                    <AlertTriangle size={13} aria-hidden="true" />
                    <span>Avoid commonly used passwords</span>
                  </p>
                )}
                {passwordEval.containsEmail && (
                  <p className={styles.ruleWarning}>
                    <AlertTriangle size={13} aria-hidden="true" />
                    <span>Cannot contain your email username</span>
                  </p>
                )}
              </div>

              <PasswordInput
                inputRef={confirmInputRef}
                id={`${idPrefix}-confirm-password`}
                name="confirmPassword"
                label="Confirm Password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (invalidField === "confirm") setInvalidField(null);
                }}
                autoComplete="new-password"
                hasError={invalidField === "confirm" || confirmCheck.hasMismatch}
                describedBy={confirmPassword ? `${idPrefix}-confirm-status` : undefined}
                showPassword={showConfirmPassword}
                onToggleVisibility={() => setShowConfirmPassword((prev) => !prev)}
                onCapsLockChange={setCapsLockOn}
                placeholder="Re-enter password"
              />

              {confirmPassword && (
                <p
                  id={`${idPrefix}-confirm-status`}
                  role="status"
                  className={`${styles.matchStatus} ${
                    confirmCheck.matches ? styles.matchOk : styles.matchError
                  }`}
                >
                  {confirmCheck.matches ? (
                    <>
                      <Check size={13} strokeWidth={3} aria-hidden="true" />
                      <span>Passwords match</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={13} aria-hidden="true" />
                      <span>Passwords do not match</span>
                    </>
                  )}
                </p>
              )}
            </>
          )}

          <button type="submit" disabled={isLoading} className={styles.submitBtn}>
            {isLoading && <Loader2 className={styles.spinner} />}
            {isLogin ? "Enter Garage" : "Create Secure Account"}
          </button>

          {isLogin && (
            <button
              type="button"
              className={styles.forgotBtn}
              onClick={() => {
                setFormError("");
                setInvalidField(null);
                setResetEmail(email);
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
            <form onSubmit={handleResetPassword} noValidate className={styles.form}>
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
