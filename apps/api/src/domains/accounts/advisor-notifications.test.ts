import { describe, expect, it, vi } from "vitest";

import type { Auth } from "../../infrastructure/auth.js";
import { addAdvisor, removeAdvisor } from "./advisor-service.js";

function createAuth(role: string) {
  const user = {
    id: "advisor-1",
    name: "Salma Adel",
    email: "salma@guc.edu.eg",
    role,
    active: true,
  };
  const updateUser = vi.fn(async (_id: string, update: Record<string, unknown>) => ({
    ...user,
    ...update,
  }));
  const auth = {
    $context: Promise.resolve({
      internalAdapter: {
        findUserByEmail: vi.fn(async () => ({ user })),
        updateUser,
      },
    }),
  } as unknown as Auth;

  return { auth, updateUser };
}

describe("advisor system change email notifications", () => {
  it("emails the advisor after the role update succeeds", async () => {
    const { auth, updateUser } = createAuth("coordinator");
    const sendEmail = vi.fn(async () => {});

    await addAdvisor(auth, "salma@guc.edu.eg", sendEmail);

    expect(updateUser).toHaveBeenCalledWith("advisor-1", { role: "advisor" });
    expect(sendEmail).toHaveBeenCalledWith("salma@guc.edu.eg", "Salma Adel", "added");
    expect(updateUser.mock.invocationCallOrder[0]).toBeLessThan(
      sendEmail.mock.invocationCallOrder[0] ?? Infinity,
    );
  });

  it("emails the advisor after access is deactivated", async () => {
    const { auth, updateUser } = createAuth("advisor");
    const sendEmail = vi.fn(async () => {});

    await removeAdvisor(auth, "salma@guc.edu.eg", sendEmail);

    expect(updateUser).toHaveBeenCalledWith("advisor-1", { active: false });
    expect(sendEmail).toHaveBeenCalledWith("salma@guc.edu.eg", "Salma Adel", "removed");
  });

  it("keeps the account change successful when email delivery fails", async () => {
    const { auth, updateUser } = createAuth("coordinator");
    const sendEmail = vi.fn(async () => {
      throw new Error("SMTP unavailable");
    });
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(addAdvisor(auth, "salma@guc.edu.eg", sendEmail)).resolves.toMatchObject({
      id: "advisor-1",
      email: "salma@guc.edu.eg",
    });

    expect(updateUser).toHaveBeenCalledWith("advisor-1", { role: "advisor" });
    expect(logError).toHaveBeenCalledWith(
      "Unable to send advisor added notification to salma@guc.edu.eg",
      expect.any(Error),
    );
    logError.mockRestore();
  });
});
