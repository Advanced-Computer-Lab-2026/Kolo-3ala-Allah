// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoursesPage } from "./CoursesPage";
import type { CourseCatalogueEntry } from "./course-form";

const { account, createMutation, deleteMutation, updateMutation, coursesQuery } = vi.hoisted(
  () => ({
    account: vi.fn(),
    createMutation: { mutate: vi.fn(), isPending: false },
    deleteMutation: { mutate: vi.fn(), isPending: false },
    updateMutation: { mutate: vi.fn(), isPending: false },
    coursesQuery: vi.fn(),
  }),
);

vi.mock("../accounts/session", () => ({ useAccount: account }));
vi.mock("./queries", () => ({
  useCourses: coursesQuery,
  useCreateCourse: () => createMutation,
  useDeleteCourse: () => deleteMutation,
  useUpdateCourse: () => updateMutation,
}));

const firstCourse: CourseCatalogueEntry = {
  id: "c31000000000000000000001",
  code: "CSEN 102",
  name: "Introduction to Computer Science",
  creditHours: 6,
  courseType: "core",
  faculty: "MET",
  majors: ["CS", "DMET"],
  recommendedSemesters: [1],
  offeringSeasons: ["winter"],
  prerequisites: [],
  requiredSessions: { lecture: 1, tutorial: 1, lab: 1 },
};

const secondCourse: CourseCatalogueEntry = {
  ...firstCourse,
  id: "c31000000000000000000002",
  code: "CSEN 901",
  name: "Advanced Artificial Intelligence",
  creditHours: 4,
  courseType: "elective",
  majors: ["CS"],
  recommendedSemesters: [9, 10],
  offeringSeasons: ["winter", "spring"],
  prerequisites: ["CSEN 102"],
};

describe("CoursesPage course form", () => {
  beforeEach(() => {
    account.mockReturnValue({ data: { role: "administrator" } });
    coursesQuery.mockReturnValue({
      data: [firstCourse, secondCourse],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    createMutation.mutate.mockReset();
    deleteMutation.mutate.mockReset();
    updateMutation.mutate.mockReset();
  });

  afterEach(cleanup);

  it("loads the selected course when editing from an open create form", () => {
    render(<CoursesPage />);

    fireEvent.click(screen.getByRole("button", { name: "Create Course" }));
    fireEvent.change(screen.getByLabelText(/Course Code/), { target: { value: "DRAFT 999" } });
    fireEvent.change(screen.getByLabelText(/Course Name/), {
      target: { value: "Unsubmitted draft" },
    });

    const courseCards = screen.getAllByRole("article");
    const secondCard = courseCards[1];
    if (!secondCard) throw new Error("Expected a second course card.");
    fireEvent.click(within(secondCard).getByRole("button", { name: "View course details" }));

    const details = screen.queryByRole("dialog");
    if (!details) throw new Error("Expected the course details dialog to open.");
    fireEvent.click(within(details).getByRole("button", { name: "Edit course CSEN 901" }));

    expect(screen.getByRole("heading", { name: "Update CSEN 901 in Catalogue" })).toBeTruthy();
    expect((screen.getByLabelText(/Course Code/) as HTMLInputElement).value).toBe("CSEN 901");
    expect((screen.getByLabelText(/Course Name/) as HTMLInputElement).value).toBe(
      "Advanced Artificial Intelligence",
    );
    expect((screen.getByLabelText(/Credit Hours/) as HTMLInputElement).value).toBe("4");
  });
});
