// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoursesPage } from "./CoursesPage";
import type { CourseCatalogueEntry } from "./course-form";

const { account, createMutation, deleteMutation, updateMutation, coursesQuery } = vi.hoisted(
  () => ({
    account: vi.fn(),
    createMutation: { mutate: vi.fn(), isPending: false },
    deleteMutation: { mutate: vi.fn(), isPending: false, isError: false, error: new Error("") },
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
    deleteMutation.isError = false;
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
    fireEvent.click(
      within(secondCard).getByRole("button", { name: "View course details CSEN 901" }),
    );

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
  it("exposes choices and searches prerequisites by name", () => {
    render(<CoursesPage />);
    fireEvent.click(screen.getByRole("button", { name: "Create Course" }));
    const choices = within(screen.getByRole("group", { name: "Course type" }));
    const core = choices.getByRole("button", { name: "core", pressed: true });
    expect(core).toBeTruthy();
    fireEvent.click(choices.getByRole("button", { name: "elective", pressed: false }));
    expect(choices.getByRole("button", { name: "elective", pressed: true })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Search by course code or name"), {
      target: { value: "artificial intelligence" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /CSEN 901 · Advanced Artificial Intelligence/ }),
    );
    expect(screen.getByRole("button", { name: /Remove prerequisite CSEN 901/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Remove prerequisite CSEN 901/ }));
    expect(screen.queryByRole("button", { name: /Remove prerequisite CSEN 901/ })).toBeNull();
  });

  it("opens course details with focus and restores the trigger on Escape", () => {
    render(<CoursesPage />);
    const trigger = screen.getByRole("button", { name: "View course details CSEN 102" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    expect(document.activeElement?.id).toBe("course-details-heading");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps a failed deletion visible in the confirmation and cancels without another mutation", () => {
    const view = render(<CoursesPage />);
    const open = () =>
      fireEvent.click(screen.getByRole("button", { name: "Delete course CSEN 102" }));
    open();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(deleteMutation.mutate).not.toHaveBeenCalled();
    open();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Delete course" }),
    );
    expect(deleteMutation.mutate).toHaveBeenCalledOnce();
    deleteMutation.isError = true;
    deleteMutation.error = new Error("Course is in use.");
    view.rerender(<CoursesPage />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("alert").textContent).toBe("Course is in use.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(deleteMutation.mutate).toHaveBeenCalledOnce();
  });
});
