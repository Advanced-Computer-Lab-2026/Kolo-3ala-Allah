import { describe, expect, it, vi } from "vitest";

import type { Auth } from "../../infrastructure/auth.js";
import { removeAdvisor } from "./advisor-service.js";

describe("removeAdvisor", () => {
  it("deactivates the advisor without deleting the account", async () => {
    const advisor = {
      id: "advisor-1",
      name: "Salma Adel",
      email: "salma@guc.edu.eg",
      role: "advisor",
      active: true,
    };

    const findUserByEmail = vi.fn(async () => ({
      user: advisor,
    }));

    const updateUser = vi.fn(async () => ({
      ...advisor,
      active: false,
    }));

    const auth = {
      $context: Promise.resolve({
        internalAdapter: {
          findUserByEmail,
          updateUser,
        },
      }),
    } as unknown as Auth;

    const result = await removeAdvisor(auth, "salma@guc.edu.eg");

    expect(findUserByEmail).toHaveBeenCalledWith("salma@guc.edu.eg");

    expect(updateUser).toHaveBeenCalledWith("advisor-1", {
      active: false,
    });

    expect(result).toEqual({
      id: "advisor-1",
      fullName: "Salma Adel",
      email: "salma@guc.edu.eg",
    });
  });

  it("rejects removal when the user does not exist", async () => {
    const findUserByEmail = vi.fn(async () => null);
    const updateUser = vi.fn();

    const auth = {
      $context: Promise.resolve({
        internalAdapter: {
          findUserByEmail,
          updateUser,
        },
      }),
    } as unknown as Auth;

    await expect(removeAdvisor(auth, "missing@guc.edu.eg")).rejects.toThrow("User does not exist");

    expect(updateUser).not.toHaveBeenCalled();
  });

  it("rejects removal when the user is not an advisor", async () => {
    const user = {
      id: "user-1",
      name: "Normal User",
      email: "user@guc.edu.eg",
      role: "coordinator",
      active: true,
    };

    const findUserByEmail = vi.fn(async () => ({
      user,
    }));

    const updateUser = vi.fn();

    const auth = {
      $context: Promise.resolve({
        internalAdapter: {
          findUserByEmail,
          updateUser,
        },
      }),
    } as unknown as Auth;

    await expect(removeAdvisor(auth, "user@guc.edu.eg")).rejects.toThrow("User is not an advisor");

    expect(updateUser).not.toHaveBeenCalled();
  });

  it("rejects an invalid GUC email", async () => {
    const findUserByEmail = vi.fn();
    const updateUser = vi.fn();

    const auth = {
      $context: Promise.resolve({
        internalAdapter: {
          findUserByEmail,
          updateUser,
        },
      }),
    } as unknown as Auth;

    await expect(removeAdvisor(auth, "advisor@gmail.com")).rejects.toThrow(
      "Invalid advisor GUC email",
    );

    expect(findUserByEmail).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });
});
