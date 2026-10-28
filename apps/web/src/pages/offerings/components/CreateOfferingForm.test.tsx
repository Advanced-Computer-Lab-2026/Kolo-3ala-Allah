// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CreateOfferingForm } from "./CreateOfferingForm";

const mutate = vi.fn();
vi.mock("../../courses/queries", () => ({
  useCourses: () => ({ data: [{ id: "course", code: "CSEN 101", name: "Introduction" }] }),
}));
vi.mock("../queries", () => ({ useCreateOffering: () => ({ mutate, isPending: false }) }));

afterEach(cleanup);

it("directs an invalid group to its field and retains entered values", async () => {
  render(<CreateOfferingForm terms={[]} defaultTermId="term" onCreated={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Catalogue course"), { target: { value: "CSEN 101" } });
  fireEvent.change(screen.getByLabelText("Instructors"), { target: { value: "Dr. Example" } });
  fireEvent.click(screen.getByRole("button", { name: "CS semester 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Create offering" }));
  const day = screen.getByLabelText("Day");
  expect(screen.getByRole("alert").textContent).toContain("Group row 1: choose a day");
  expect(day.getAttribute("aria-describedby")).toBe("offering-validation-error");
  await waitFor(() => expect(document.activeElement).toBe(day));
  expect((screen.getByLabelText("Instructors") as HTMLTextAreaElement).value).toBe("Dr. Example");
  fireEvent.change(day, { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Create offering" }));
  expect(screen.getByRole("alert").textContent).toContain("enter start and end times");
  expect(mutate).not.toHaveBeenCalled();
});
