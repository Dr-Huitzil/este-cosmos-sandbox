import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ToastProvider } from "@/hooks/ToastProvider";

const mockSignIn = vi.fn();
const mockCreateUser = vi.fn();
const mockSendReset = vi.fn();
const mockUpdateProfile = vi.fn();
const mockAuth = { name: "mock-auth" };

vi.mock("firebase/auth", () => ({
  signInWithEmailAndPassword: (...args) => mockSignIn(...args),
  createUserWithEmailAndPassword: (...args) => mockCreateUser(...args),
  sendPasswordResetEmail: (...args) => mockSendReset(...args),
  updateProfile: (...args) => mockUpdateProfile(...args),
}));

vi.mock("@/firebase", () => ({
  useAuth: () => mockAuth,
}));

import { AuthScreen } from "./authScreen";

function renderAuth(props = {}) {
  return render(
    <ToastProvider>
      <AuthScreen {...props} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  mockSignIn.mockReset();
  mockCreateUser.mockReset();
  mockSendReset.mockReset();
  mockUpdateProfile.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("AuthScreen", () => {
  it("toggles password visibility on sign in", () => {
    renderAuth();
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    const toggleBtn = screen.getByRole("button", { name: /show password/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("allows existing users to sign in with shorter legacy passwords", async () => {
    mockSignIn.mockResolvedValueOnce({ user: { uid: "1" } });
    renderAuth();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "pilot@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /enter garage/i }));

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith(mockAuth, "pilot@example.com", "123456");
    });
  });

  it("shows live strength meter and blocks weak passwords on signup", async () => {
    renderAuth();
    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));

    expect(screen.getByText("Password Strength")).toBeInTheDocument();
    expect(screen.getByText("8+ characters")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "pilot@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "abc" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "abc" } });

    expect(screen.getByRole("progressbar", { name: /password strength/i })).toHaveAttribute(
      "aria-valuetext",
      "Weak",
    );

    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));

    expect(mockCreateUser).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Password needs:/i);
  });

  it("blocks common passwords and passwords matching the email username", async () => {
    renderAuth();
    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "cosmos@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Password1!" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Password1!" } });

    expect(screen.getByText(/Avoid commonly used passwords/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));
    expect(mockCreateUser).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Cosmos!2026!" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Cosmos!2026!" } });
    expect(screen.getByText(/Cannot contain your email username/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  it("blocks mismatched password confirmation and shows match feedback", async () => {
    renderAuth();
    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "pilot@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Orbital!2026Fuel" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Orbital!2026" } });

    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));
    expect(mockCreateUser).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Passwords do not match/i);

    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Orbital!2026Fuel" } });
    expect(screen.getByText(/Passwords match/i)).toBeInTheDocument();
  });

  it("creates account when password is strong and confirmed", async () => {
    const createdUser = { uid: "new-user" };
    mockCreateUser.mockResolvedValueOnce({ user: createdUser });
    mockUpdateProfile.mockResolvedValueOnce();
    const onSignupSuccess = vi.fn();
    renderAuth({ onSignupSuccess });

    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));
    fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: "  Nova Pilot  " } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "driver@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Orbital!2026Fuel" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Orbital!2026Fuel" } });

    expect(screen.getByRole("progressbar", { name: /password strength/i })).toHaveAttribute(
      "aria-valuetext",
      "Strong",
    );

    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));

    await waitFor(() => {
      expect(mockCreateUser).toHaveBeenCalledWith(mockAuth, "driver@example.com", "Orbital!2026Fuel");
      expect(mockUpdateProfile).toHaveBeenCalledWith(createdUser, { displayName: "Nova Pilot" });
      expect(onSignupSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it("skips updateProfile when display name is blank on signup", async () => {
    mockCreateUser.mockResolvedValueOnce({ user: { uid: "new-user-2" } });
    renderAuth();

    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "driver2@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Orbital!2026Fuel" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "Orbital!2026Fuel" } });
    fireEvent.click(screen.getByRole("button", { name: /create secure account/i }));

    await waitFor(() => {
      expect(mockCreateUser).toHaveBeenCalledWith(
        mockAuth,
        "driver2@example.com",
        "Orbital!2026Fuel",
      );
      expect(mockUpdateProfile).not.toHaveBeenCalled();
    });
  });

  it("maps Firebase Auth error codes to friendly messages", async () => {
    mockSignIn.mockRejectedValueOnce({
      code: "auth/invalid-credential",
      message: "Firebase: Error (auth/invalid-credential).",
    });
    renderAuth();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "pilot@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrongpass" } });
    fireEvent.click(screen.getByRole("button", { name: /enter garage/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password. Please try again.",
    );
  });

  it("clears entered passwords when switching between tabs", () => {
    renderAuth();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });

    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });
});
