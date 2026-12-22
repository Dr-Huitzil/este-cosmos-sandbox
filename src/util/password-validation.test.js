import { describe, it, expect } from "vitest";
import {
  MIN_PASSWORD_LENGTH,
  evaluatePassword,
  validatePasswordConfirmation,
  getAuthErrorMessage,
} from "./password-validation";

describe("evaluatePassword", () => {
  it("returns empty state for blank input", () => {
    const result = evaluatePassword("");
    expect(result.isValid).toBe(false);
    expect(result.score).toBe(0);
    expect(result.level).toBe("empty");
    expect(result.passedCount).toBe(0);
    expect(result.totalCount).toBe(5);
    expect(result.error).toBe("Please enter a password.");
  });

  it("flags passwords shorter than minimum length", () => {
    const result = evaluatePassword("Aa1!x");
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(result.isValid).toBe(false);
    expect(result.rules.find((r) => r.id === "minLength")?.passed).toBe(false);
    expect(result.error).toContain("8+ characters");
  });

  it("evaluates individual rule checks accurately", () => {
    const lowerOnly = evaluatePassword("abcdefgh");
    expect(lowerOnly.rules.find((r) => r.id === "minLength")?.passed).toBe(true);
    expect(lowerOnly.rules.find((r) => r.id === "lowercase")?.passed).toBe(true);
    expect(lowerOnly.rules.find((r) => r.id === "uppercase")?.passed).toBe(false);
    expect(lowerOnly.rules.find((r) => r.id === "number")?.passed).toBe(false);
    expect(lowerOnly.rules.find((r) => r.id === "special")?.passed).toBe(false);
    expect(lowerOnly.level).toBe("weak");
  });

  it("marks 8-11 character compliant passwords as good", () => {
    const result = evaluatePassword("Tr0ub4d!r");
    expect(result.isValid).toBe(true);
    expect(result.score).toBe(3);
    expect(result.level).toBe("good");
    expect(result.label).toBe("Good");
    expect(result.error).toBe("");
  });

  it("marks 12+ character compliant passwords as strong", () => {
    const result = evaluatePassword("Orbital!2026Fuel");
    expect(result.isValid).toBe(true);
    expect(result.score).toBe(4);
    expect(result.level).toBe("strong");
    expect(result.label).toBe("Strong");
    expect(result.error).toBe("");
  });

  it("rejects common passwords even if they satisfy character rules", () => {
    const result = evaluatePassword("Password1!");
    expect(result.isCommon).toBe(true);
    expect(result.isValid).toBe(false);
    expect(result.score).toBe(1);
    expect(result.level).toBe("weak");
    expect(result.error).toMatch(/common/i);
  });

  it("rejects passwords containing the email local part (3+ chars)", () => {
    const result = evaluatePassword("Cosmos!2026!", "cosmos@example.com");
    expect(result.containsEmail).toBe(true);
    expect(result.isValid).toBe(false);
    expect(result.level).toBe("weak");
    expect(result.error).toMatch(/email username/i);
  });

  it("ignores very short email local parts (< 3 chars)", () => {
    const result = evaluatePassword("Abc12345!@#", "ab@example.com");
    expect(result.containsEmail).toBe(false);
    expect(result.isValid).toBe(true);
  });

  it("does not treat whitespace-only as a special character", () => {
    const result = evaluatePassword("Abcdef12 ");
    expect(result.rules.find((r) => r.id === "special")?.passed).toBe(false);
    expect(result.isValid).toBe(false);
  });
});

describe("validatePasswordConfirmation", () => {
  it("reports missing confirmation", () => {
    const res = validatePasswordConfirmation("Orbital!2026Fuel", "");
    expect(res.matches).toBe(false);
    expect(res.hasMismatch).toBe(false);
    expect(res.error).toBe("Please confirm your password.");
  });

  it("reports mismatch", () => {
    const res = validatePasswordConfirmation("Orbital!2026Fuel", "Orbital!2026");
    expect(res.matches).toBe(false);
    expect(res.hasMismatch).toBe(true);
    expect(res.error).toBe("Passwords do not match.");
  });

  it("reports match", () => {
    const res = validatePasswordConfirmation("Orbital!2026Fuel", "Orbital!2026Fuel");
    expect(res.matches).toBe(true);
    expect(res.hasMismatch).toBe(false);
    expect(res.error).toBe("");
  });
});

describe("getAuthErrorMessage", () => {
  it("maps known Firebase Auth error codes to safe messages", () => {
    expect(getAuthErrorMessage({ code: "auth/invalid-credential" })).toBe(
      "Invalid email or password. Please try again.",
    );
    expect(getAuthErrorMessage({ code: "auth/user-not-found" })).toBe(
      "Invalid email or password. Please try again.",
    );
    expect(getAuthErrorMessage({ code: "auth/wrong-password" })).toBe(
      "Invalid email or password. Please try again.",
    );
    expect(getAuthErrorMessage({ code: "auth/email-already-in-use" })).toMatch(
      /already exists/i,
    );
    expect(getAuthErrorMessage({ code: "auth/weak-password" })).toMatch(/too weak/i);
    expect(getAuthErrorMessage({ code: "auth/too-many-requests" })).toMatch(/wait a moment/i);
  });

  it("falls back safely without leaking raw Firebase error strings", () => {
    expect(
      getAuthErrorMessage({ code: "auth/unknown", message: "Firebase: Error (auth/unknown)." }),
    ).toBe("Authentication failed. Please check your credentials.");
    expect(getAuthErrorMessage(null, "Custom fallback")).toBe("Custom fallback");
  });
});
