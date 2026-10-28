// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { SignInForm } from "./SignInForm";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  requestCode: vi.fn(),
  resetPassword: vi.fn(),
  clearRequest: vi.fn(),
  clearReset: vi.fn(),
}));

vi.mock("../auth-mutations", () => ({
  useSignIn: () => ({
    mutate: mocks.signIn,
    isPending: false,
    isError: true,
    error: new Error("Incorrect email or password."),
  }),
  useRequestResetCode: () => ({
    mutate: mocks.requestCode,
    reset: mocks.clearRequest,
    isPending: false,
    isError: false,
  }),
  useResetPassword: () => ({
    mutate: mocks.resetPassword,
    reset: mocks.clearReset,
    isPending: false,
    isError: false,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requestCode.mockImplementation((_email, options) => options.onSuccess());
});
afterEach(cleanup);

it("validates reset confirmation, focuses the field, and clears the stage when changing email", () => {
  render(
    <MemoryRouter>
      <ResetPasswordForm returnTo="/" sessionPending={false} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("GUC Email Address"), {
    target: { value: "student@student.guc.edu.eg" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send reset code/ }));
  expect(mocks.requestCode).toHaveBeenCalledWith("student@student.guc.edu.eg", expect.any(Object));

  const code = screen.getByLabelText("6-Digit GUC Verification Code") as HTMLInputElement;
  fireEvent.change(code, { target: { value: "1a2b3456" } });
  expect(code.value).toBe("123456");
  fireEvent.change(screen.getByLabelText("New Password"), { target: { value: "password-one" } });
  const confirmation = screen.getByLabelText("Confirm Password") as HTMLInputElement;
  fireEvent.change(confirmation, { target: { value: "password-two" } });
  fireEvent.click(screen.getByRole("button", { name: /Save New Password/ }));

  const error = screen.getByRole("alert");
  expect(error.textContent).toContain("passwords do not match");
  expect(confirmation.getAttribute("aria-describedby")).toBe(error.id);
  expect(confirmation.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(confirmation);
  expect(mocks.resetPassword).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Request a new code or change email" }));
  expect(screen.queryByLabelText("6-Digit GUC Verification Code")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect((screen.getByLabelText("GUC Email Address") as HTMLInputElement).disabled).toBe(false);
  expect(mocks.clearRequest).toHaveBeenCalledOnce();
  expect(mocks.clearReset).toHaveBeenCalledOnce();
});

it("keeps the sign-in error visible and exposes password visibility state", () => {
  render(
    <MemoryRouter>
      <SignInForm returnTo="/" sessionPending={false} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("GUC Email Address"), {
    target: { value: "student@student.guc.edu.eg" },
  });
  const password = screen.getByLabelText("Password") as HTMLInputElement;
  fireEvent.change(password, { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: /Sign In/ }));
  expect(mocks.signIn).toHaveBeenCalledWith({
    email: "student@student.guc.edu.eg",
    password: "password",
  });
  expect(screen.getByRole("alert").textContent).toContain("Incorrect email or password");
  const toggle = screen.getByRole("button", { name: "Show password" });
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(password.type).toBe("password");
  fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "Hide password" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(password.type).toBe("text");
  expect(screen.getByRole("alert").textContent).toContain("Incorrect email or password");
  expect(screen.queryByRole("group", { name: "Email domain" })).toBeNull();
  expect(screen.queryByText("Scheduling system")).toBeNull();
});
