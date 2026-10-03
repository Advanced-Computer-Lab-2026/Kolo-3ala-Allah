import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { createTerm } from "./queries";
import {
  cairoLocalToInstant,
  canCreateTerms,
  createTermErrorMessage,
  deadlineFields,
  termPeriodFields,
  toCreateTermBody,
  type TermFormValues,
} from "./term-form";

const values: TermFormValues = {
  name: " Winter 2027 ",
  academicYear: "2027/2028",
  season: "winter",
  startsAt: "2027-09-19T00:00",
  endsAt: "2028-02-01T00:00",
  teachingStartsAt: "2027-09-26T00:00",
  teachingEndsAt: "2028-01-15T00:00",
  advisingDeadline: "2027-10-15T23:59",
  swapDeadline: "2027-10-10T23:59",
};
const body = {
  name: "Winter 2027",
  academicYear: "2027/2028",
  season: "winter",
  startsAt: "2027-09-18T21:00:00.000Z",
  endsAt: "2028-01-31T22:00:00.000Z",
  teachingStartsAt: "2027-09-25T21:00:00.000Z",
  teachingEndsAt: "2028-01-14T22:00:00.000Z",
  advisingDeadline: "2027-10-15T20:59:00.000Z",
  swapDeadline: "2027-10-10T20:59:00.000Z",
} as const;

afterEach(() => vi.restoreAllMocks());

describe("academic term form", () => {
  it("is offered to administrators only", () => {
    expect(canCreateTerms("administrator")).toBe(true);
    for (const role of ["normal-student", "advising-student", "advisor", "coordinator", undefined])
      expect(canCreateTerms(role)).toBe(false);
  });

  it("asks for all six REQ-16 dates", () => {
    expect([...termPeriodFields, ...deadlineFields].map((field) => field.name)).toEqual([
      "startsAt",
      "endsAt",
      "teachingStartsAt",
      "teachingEndsAt",
      "advisingDeadline",
      "swapDeadline",
    ]);
  });

  it("interprets entered times in Cairo across summer and winter offsets", () => {
    expect(cairoLocalToInstant("2027-10-15T23:59")).toBe("2027-10-15T20:59:00.000Z");
    expect(cairoLocalToInstant("2028-01-15T00:00")).toBe("2028-01-14T22:00:00.000Z");
    expect(cairoLocalToInstant("2027-02-30T10:00")).toBeNull();
    expect(cairoLocalToInstant("")).toBeNull();
  });

  it("builds the create request body", () => {
    expect(toCreateTermBody(values)).toEqual({ body });
  });

  it.each([
    [{ name: " " }, "Enter the term name, academic year and season."],
    [{ season: "autumn" }, "Enter the term name, academic year and season."],
    [{ swapDeadline: "" }, "Enter a valid normal-student whole-schedule swap deadline."],
    [{ endsAt: "2027-09-19T00:00" }, "The term must start before it ends."],
    [{ teachingEndsAt: "2027-09-26T00:00" }, "Teaching must start before it ends."],
    [{ teachingEndsAt: "2028-03-01T00:00" }, "Teaching dates must fall within the term."],
  ])("rejects incomplete or misordered input %o", (override, error) => {
    expect(toCreateTermBody({ ...values, ...override })).toEqual({ error });
  });

  it("explains rejected requests", () => {
    expect(createTermErrorMessage(403)).toBe("Only administrators can create academic terms.");
    expect(createTermErrorMessage(409, "A term already exists.")).toBe("A term already exists.");
    expect(createTermErrorMessage(400)).toBe("Check the term details and try again.");
    expect(createTermErrorMessage(500)).toBe(
      "Could not create the academic term. Please try again.",
    );
  });
});

describe("createTerm request", () => {
  it("posts the body to the typed terms endpoint", async () => {
    const created = { id: "term", timezone: "Africa/Cairo" as const, ...body };
    const post = vi.spyOn(apiClient, "POST").mockResolvedValue({
      data: created,
      response: new Response(null, { status: 201 }),
    } as never);
    await expect(createTerm(body)).resolves.toEqual(created);
    expect(post).toHaveBeenCalledWith("/api/terms", { body });
  });

  it("surfaces the server's validation or conflict message", async () => {
    vi.spyOn(apiClient, "POST").mockResolvedValue({
      error: { message: "A term already exists for this academic year and season." },
      response: new Response(null, { status: 409 }),
    } as never);
    await expect(createTerm(body)).rejects.toThrow(
      "A term already exists for this academic year and season.",
    );
  });
});
