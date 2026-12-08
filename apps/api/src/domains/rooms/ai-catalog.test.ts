import { describe, expect, it } from "vitest";
import { getChronosOperationCatalog, findAllowedOperation } from "../ai/tools/operation-catalog.js";

describe("room endpoint AI catalogue compatibility", () => {
  it("maps all room operations to staff without making unreviewed chatbot workflows executable", () => {
    const operations = getChronosOperationCatalog().filter(
      (operation) => operation.path === "/api/rooms" || operation.path.startsWith("/api/rooms/"),
    );
    expect(operations).toHaveLength(8);
    for (const operation of operations) {
      expect(operation.allowedRoles).toEqual(["coordinator", "administrator"]);
      expect(operation.requirementIds).toEqual([]);
      expect(operation.chatExecutable).toBe(false);
      const path = operation.path.replace("{roomId}", "c31000000000000000000099");
      for (const role of [
        "normal-student",
        "advising-student",
        "advisor",
        "coordinator",
        "administrator",
      ] as const)
        expect(findAllowedOperation(role, operation.method, path)).toBeNull();
    }
  });
});
