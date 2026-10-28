// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StudentDetailsDrawer } from "./StudentDetailsDrawer";

vi.mock("../session", () => ({
  useAccount: () => ({ data: { role: "administrator" } }),
}));
vi.mock("../queries", () => ({
  useStudentDetails: () => ({
    isPending: false,
    isError: true,
    error: new Error("Student record could not be loaded."),
  }),
  useAdvisingStudentDetails: () => ({ isPending: false, isError: false }),
  useSetAccountStatus: () => ({ isPending: false, isError: false }),
  useAdvisorOptions: () => ({ isPending: false, isError: false, data: [] }),
  useAssignAdvisor: () => ({ isPending: false, isError: false }),
}));
vi.mock("../../advising/queries", () => ({
  useAdvisingStudentDetails: () => ({ isPending: false, isError: false }),
  useMandatoryCourseCandidates: () => ({ isPending: false, isError: false }),
}));
vi.mock("../../advising/components/StudentPreferencesCard", () => ({
  StudentPreferencesCard: () => null,
}));

afterEach(cleanup);

it("announces a student detail failure and clears its busy state", () => {
  const { container } = render(<StudentDetailsDrawer studentId="student-1" onClose={vi.fn()} />);

  expect(screen.getByRole("alert").textContent).toContain("Student record could not be loaded.");
  expect(container.querySelector("#drawerPanel")?.getAttribute("aria-busy")).toBe("false");
});
