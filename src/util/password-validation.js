/**
 * Offline-first password validation, strength scoring, and Firebase Auth error mapping.
 */

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password1!",
  "password123",
  "password123!",
  "p@ssword1",
  "p@ssw0rd",
  "passw0rd!",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "qwerty123!",
  "qwertyui",
  "abc12345",
  "abc12345!",
  "admin123",
  "admin123!",
  "welcome1",
  "welcome1!",
  "letmein1",
  "letmein1!",
  "monkey123",
  "dragon123",
  "iloveyou",
  "iloveyou1",
  "11111111",
  "00000000",
  "estecosmos",
  "estecosmos1!",
]);

export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_RULES = [
  {
    id: "minLength",
    label: `${MIN_PASSWORD_LENGTH}+ characters`,
    test: (password) => password.length >= MIN_PASSWORD_LENGTH,
  },
  {
    id: "uppercase",
    label: "Uppercase (A–Z)",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "Lowercase (a–z)",
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "Number (0–9)",
    test: (password) => /[0-9]/.test(password),
  },
  {
    id: "special",
    label: "Symbol (!@#$)",
    test: (password) => /[^A-Za-z0-9\s]/.test(password),
  },
];

function getEmailLocalPart(email) {
  if (typeof email !== "string") return "";
  const atIndex = email.indexOf("@");
  const raw = atIndex > 0 ? email.slice(0, atIndex) : email;
  return raw.trim().toLowerCase();
}

/**
 * Evaluates a candidate password against policy rules and basic security checks.
 *
 * @param {string} password
 * @param {string} [email=""]
 */
export function evaluatePassword(password = "", email = "") {
  const value = typeof password === "string" ? password : "";
  const normalized = value.trim().toLowerCase();
  const localPart = getEmailLocalPart(email);

  const rules = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(value),
  }));

  const passedCount = rules.filter((r) => r.passed).length;
  const totalCount = rules.length;
  const isCommon = value.length > 0 && COMMON_PASSWORDS.has(normalized);
  const containsEmail =
    value.length > 0 && localPart.length >= 3 && normalized.includes(localPart);
  const allRulesPassed = passedCount === totalCount;
  const isValid = allRulesPassed && !isCommon && !containsEmail;

  let score = 0;
  let level = "empty";
  let label = "";

  if (value.length > 0) {
    if (isCommon || containsEmail || passedCount <= 2) {
      score = 1;
      level = "weak";
      label = "Weak";
    } else if (passedCount <= 3) {
      score = 2;
      level = "fair";
      label = "Fair";
    } else if (passedCount === 4 || value.length < 12) {
      score = 3;
      level = allRulesPassed ? "good" : "fair";
      label = allRulesPassed ? "Good" : "Fair";
    } else {
      score = 4;
      level = "strong";
      label = "Strong";
    }
  }

  let error = "";
  if (value.length === 0) {
    error = "Please enter a password.";
  } else if (isCommon) {
    error = "That password is too common. Choose something more unique.";
  } else if (containsEmail) {
    error = "Password cannot contain your email username.";
  } else if (!allRulesPassed) {
    const missing = rules.filter((r) => !r.passed).map((r) => r.label.toLowerCase());
    error = `Password needs: ${missing.join(", ")}.`;
  }

  return {
    rules,
    passedCount,
    totalCount,
    isCommon,
    containsEmail,
    score,
    level,
    label,
    isValid,
    error,
  };
}

/**
 * Checks whether confirmation password matches the primary password.
 *
 * @param {string} password
 * @param {string} confirmPassword
 */
export function validatePasswordConfirmation(password = "", confirmPassword = "") {
  const matches = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;
  const hasMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  let error = "";
  if (!confirmPassword) {
    error = "Please confirm your password.";
  } else if (password !== confirmPassword) {
    error = "Passwords do not match.";
  }

  return {
    matches,
    hasMismatch,
    error,
  };
}

const AUTH_ERROR_MESSAGES = {
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/invalid-credential": "Invalid email or password. Please try again.",
  "auth/wrong-password": "Invalid email or password. Please try again.",
  "auth/user-not-found": "Invalid email or password. Please try again.",
  "auth/email-already-in-use":
    "An account with this email already exists. Try signing in or resetting your password.",
  "auth/weak-password": "Password is too weak. Please meet all security requirements below.",
  "auth/too-many-requests":
    "Too many attempts. For your security, please wait a moment and try again.",
  "auth/network-request-failed":
    "Network unavailable. Check your connection and try again.",
  "auth/user-disabled": "This account has been disabled. Contact support if you need help.",
  "auth/operation-not-allowed": "Email/password sign-in is currently unavailable.",
  "auth/missing-password": "Please enter your password.",
};

/**
 * Maps Firebase Auth error codes to user-friendly, safe messages.
 *
 * @param {unknown} error
 * @param {string} [fallback]
 */
export function getAuthErrorMessage(
  error,
  fallback = "Authentication failed. Please check your credentials.",
) {
  const code = error && typeof error === "object" ? error.code : undefined;
  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  return fallback;
}
