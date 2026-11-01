// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { GraduationPlanPage } from "./GraduationPlanPage";
import type { GraduationPlanContext } from "./queries";

const mockMutate = vi.fn();
const mockContext: GraduationPlanContext = {
  student: {
    id: "student123",
    fullName: "Mariam Advising",
    studentId: "64-12345",
    advisor: { id: "adv1", fullName: "Dr. Karim", email: "karim@guc.edu.eg" },
    major: "CS",
    gpa: 2.1,
    completedHours: 112,
    currentSemester: 8,
    academicStanding: "good-academic-standing",
    standardCreditHours: 24,
    allowedCreditHours: 24,
    reductionPercent: 0,
  },
  remainingCourses: [
    {
      code: "CSEN 601",
      name: "Software Engineering",
      creditHours: 4,
      prerequisites: [],
      offeringSeasons: ["winter", "spring"],
    },
    {
      code: "CSEN 701",
      name: "Distributed Systems",
      creditHours: 4,
      prerequisites: ["CSEN 601"],
      offeringSeasons: ["spring"],
    },
  ],
  completedCourses: [],
  currentCourses: [],
  approvedExitExam: {
    courseCode: "CSEN 701",
    reason: "Course not offered before graduation",
    decidedAt: "2026-10-15T10:00:00.000Z",
  },
  approvedCreditHourLimit: null,
  existingPlan: null,
  availableTerms: [
    { name: "Winter 2026", academicYear: "2026/2027", season: "winter" },
    { name: "Spring 2027", academicYear: "2026/2027", season: "spring" },
    { name: "Summer 2027", academicYear: "2026/2027", season: "summer" },
  ],
};

vi.mock("../accounts/session", () => ({
  useAccount: () => ({
    data: { id: "adv1", role: "advisor", fullName: "Dr. Karim" },
    isPending: false,
    isError: false,
  }),
}));

vi.mock("./queries", () => ({
  useGraduationPlanContext: () => ({
    data: mockContext,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateGraduationPlan: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}));

describe("GraduationPlanPage component - Requirement 103", () => {
  beforeEach(() => {
    cleanup();
    mockMutate.mockClear();
  });

  it("renders student details, allowance and remaining courses", () => {
    render(
      <MemoryRouter initialEntries={["/graduation-plan?student=student123"]}>
        <GraduationPlanPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Mariam Advising")).toBeDefined();
    expect(screen.getByText(/GUC ID: 64-12345/)).toBeDefined();
    expect(screen.getByText("Remaining courses")).toBeDefined();
    expect(screen.getByText("CSEN 601")).toBeDefined();
    expect(screen.getByText("Software Engineering")).toBeDefined();
  });

  it("shows approved exit exam notice and checkbox", () => {
    render(
      <MemoryRouter initialEntries={["/graduation-plan?student=student123"]}>
        <GraduationPlanPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Approved Exit Exam: CSEN 701/)).toBeDefined();
    expect(screen.getByLabelText("Replace with Exit Exam")).toBeDefined();
  });

  it("allows assigning a course to a term and submittng the plan", () => {
    render(
      <MemoryRouter initialEntries={["/graduation-plan?student=student123"]}>
        <GraduationPlanPage />
      </MemoryRouter>,
    );

    // Select course CSEN 601 in Term 1 (Winter)
    const select = screen.getByLabelText(/Select course to assign to Winter 2026\/2027/);
    fireEvent.change(select, { target: { value: "CSEN 601" } });

    // Since CSEN 701 is covered by the exit exam, and CSEN 601 is in term 1,
    // all remaining courses are assigned!
    const createButton = screen.getByRole("button", { name: "Create graduation plan" });
    expect(createButton).toBeDefined();

    fireEvent.click(createButton);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        studentUserId: "student123",
        exitExamCourseCode: "CSEN 701",
        terms: expect.arrayContaining([
          expect.objectContaining({
            season: "winter",
            courseCodes: ["CSEN 601"],
          }),
        ]),
      }),
      expect.anything(),
    );
  });
});
