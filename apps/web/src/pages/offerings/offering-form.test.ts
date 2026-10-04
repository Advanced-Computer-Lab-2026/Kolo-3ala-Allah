import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { createOffering, type OfferingDetail } from "./queries";
import {
  createOfferingErrorMessage,
  eligibleGroupKey,
  emptyOfferingForm,
  emptySlotRow,
  removeSlotRow,
  slotCapacityPreview,
  toCreateOfferingBody,
  toggleEligibleGroup,
  type OfferingFormValues,
  type SlotRow,
} from "./offering-form";

const termId = "c31000000000000000000001";

const slot = (change: Partial<SlotRow> = {}): SlotRow => ({
  ...emptySlotRow("lecture"),
  groupNumber: "1",
  day: "0",
  startTime: "08:30",
  endTime: "10:00",
  room: "H1",
  maximumCapacity: "120",
  ...change,
});

const validValues = (): OfferingFormValues => ({
  academicTermId: termId,
  courseCode: "CSEN 501",
  instructors: "Dr. Networks\n  Eng. Labs  \n\nDr. Networks",
  eligibleGroups: ["CS:5", "DMET:5"],
  published: true,
  slots: [
    slot(),
    slot({
      component: "tutorial",
      groupNumber: " 4 ",
      day: "1",
      room: " C3.204 ",
      maximumCapacity: "25",
    }),
    slot({
      component: "lab",
      groupNumber: "2",
      day: "4",
      startTime: "13:00",
      endTime: "14:30",
      maximumCapacity: "20",
    }),
  ],
});

afterEach(() => vi.restoreAllMocks());

describe("offering form defaults", () => {
  it("starts with the selected term, no course, draft status and one lecture row", () => {
    const values = emptyOfferingForm(termId);
    expect(values).toMatchObject({
      academicTermId: termId,
      courseCode: "",
      instructors: "",
      eligibleGroups: [],
      published: false,
    });
    expect(values.slots).toHaveLength(1);
    expect(values.slots[0]).toMatchObject({ component: "lecture", groupNumber: "1" });
  });

  it("does not expose system-owned capacity fields as editable row state", () => {
    const row = emptySlotRow("lab");
    expect(row).not.toHaveProperty("assignedStudentCount");
    expect(row).not.toHaveProperty("remainingCapacity");
    expect(row).not.toHaveProperty("sessionNumber");
  });
});

describe("group rows", () => {
  it("adds rows with unique keys and the chosen type", () => {
    const lecture = emptySlotRow("lecture");
    const tutorial = emptySlotRow("tutorial");
    const lab = emptySlotRow("lab");
    expect(new Set([lecture.key, tutorial.key, lab.key]).size).toBe(3);
    expect([lecture.component, tutorial.component, lab.component]).toEqual([
      "lecture",
      "tutorial",
      "lab",
    ]);
  });

  it("removes only the selected row", () => {
    const rows = [slot(), slot(), slot()];
    expect(removeSlotRow(rows, rows[1]!.key)).toEqual([rows[0], rows[2]]);
  });

  it("previews zero assigned students and remaining capacity equal to the maximum", () => {
    expect(slotCapacityPreview({ maximumCapacity: "40" })).toEqual({
      assignedStudentCount: 0,
      remainingCapacity: 40,
    });
    expect(slotCapacityPreview({ maximumCapacity: "" }).remainingCapacity).toBeNull();
    expect(slotCapacityPreview({ maximumCapacity: "0" }).remainingCapacity).toBeNull();
    expect(slotCapacityPreview({ maximumCapacity: "2.5" }).remainingCapacity).toBeNull();
  });
});

describe("eligible major/semester groups", () => {
  it("toggles a group on and off", () => {
    const key = eligibleGroupKey("CS", 5);
    expect(key).toBe("CS:5");
    const selected = toggleEligibleGroup([], key);
    expect(selected).toEqual(["CS:5"]);
    expect(toggleEligibleGroup(selected, key)).toEqual([]);
  });
});

describe("toCreateOfferingBody", () => {
  it("builds the request with only editable fields", () => {
    const result = toCreateOfferingBody(validValues());
    expect(result).toEqual({
      body: {
        academicTermId: termId,
        courseCode: "CSEN 501",
        instructors: ["Dr. Networks", "Eng. Labs"],
        eligibleGroups: [
          { major: "CS", semester: 5 },
          { major: "DMET", semester: 5 },
        ],
        published: true,
        slots: [
          {
            component: "lecture",
            groupNumber: "1",
            day: 0,
            startTime: "08:30",
            endTime: "10:00",
            room: "H1",
            maximumCapacity: 120,
          },
          {
            component: "tutorial",
            groupNumber: "4",
            day: 1,
            startTime: "08:30",
            endTime: "10:00",
            room: "C3.204",
            maximumCapacity: 25,
          },
          {
            component: "lab",
            groupNumber: "2",
            day: 4,
            startTime: "13:00",
            endTime: "14:30",
            room: "H1",
            maximumCapacity: 20,
          },
        ],
      },
    });
    if ("body" in result)
      for (const built of result.body.slots) {
        expect(built).not.toHaveProperty("assignedStudentCount");
        expect(built).not.toHaveProperty("remainingCapacity");
      }
  });

  it("sends a draft status when not published", () => {
    const result = toCreateOfferingBody({ ...validValues(), published: false });
    expect("body" in result && result.body.published).toBe(false);
  });

  it.each<[string, (values: OfferingFormValues) => OfferingFormValues, string]>([
    ["no term", (v) => ({ ...v, academicTermId: "" }), "Select an academic term."],
    ["no course", (v) => ({ ...v, courseCode: " " }), "Select a catalogue course."],
    ["no instructors", (v) => ({ ...v, instructors: " \n " }), "Assign at least one instructor."],
    [
      "no eligible groups",
      (v) => ({ ...v, eligibleGroups: [] }),
      "Add at least one eligible major/semester group.",
    ],
    ["no groups", (v) => ({ ...v, slots: [] }), "Add at least one lecture, tutorial or lab group."],
    [
      "a blank group number",
      (v) => ({ ...v, slots: [slot({ groupNumber: " " })] }),
      "Group row 1: group number is required.",
    ],
    ["no day", (v) => ({ ...v, slots: [slot({ day: "" })] }), "Group row 1: choose a day."],
    [
      "a missing time",
      (v) => ({ ...v, slots: [slot(), slot({ endTime: "" })] }),
      "Group row 2: enter start and end times.",
    ],
    [
      "an end time before the start time",
      (v) => ({ ...v, slots: [slot({ startTime: "10:00", endTime: "09:00" })] }),
      "Group row 1: the end time must follow the start time.",
    ],
    [
      "equal start and end times",
      (v) => ({ ...v, slots: [slot({ startTime: "10:00", endTime: "10:00" })] }),
      "Group row 1: the end time must follow the start time.",
    ],
    [
      "a blank room",
      (v) => ({ ...v, slots: [slot({ room: " " })] }),
      "Group row 1: room is required.",
    ],
    [
      "a zero capacity",
      (v) => ({ ...v, slots: [slot({ maximumCapacity: "0" })] }),
      "Group row 1: maximum capacity must be a whole number of at least 1.",
    ],
    [
      "a fractional capacity",
      (v) => ({ ...v, slots: [slot({ maximumCapacity: "1.5" })] }),
      "Group row 1: maximum capacity must be a whole number of at least 1.",
    ],
    [
      "a missing capacity",
      (v) => ({ ...v, slots: [slot({ maximumCapacity: "" })] }),
      "Group row 1: maximum capacity must be a whole number of at least 1.",
    ],
  ])("rejects %s", (_label, change, error) => {
    expect(toCreateOfferingBody(change(validValues()))).toEqual({ error });
  });
});

describe("createOfferingErrorMessage", () => {
  it("explains permission, duplicate, validation and generic failures", () => {
    expect(createOfferingErrorMessage(403)).toBe(
      "Only administrators can create course offerings.",
    );
    expect(createOfferingErrorMessage(409)).toBe(
      "This course already has an offering in the selected academic term.",
    );
    expect(createOfferingErrorMessage(400, "Room is required.")).toBe("Room is required.");
    expect(createOfferingErrorMessage(500)).toBe(
      "Could not create the course offering. Please verify the information and try again.",
    );
  });
});

describe("createOffering", () => {
  const body = () => {
    const result = toCreateOfferingBody(validValues());
    if (!("body" in result)) throw new Error(result.error);
    return result.body;
  };

  it("posts the offering through the generated API client", async () => {
    const created = { id: "offering-1", academicTermId: termId } as OfferingDetail;
    const post = vi.spyOn(apiClient, "POST").mockResolvedValue({
      data: created,
      error: undefined,
      response: new Response(null, { status: 201 }),
    } as never);
    await expect(createOffering(body())).resolves.toBe(created);
    expect(post).toHaveBeenCalledWith("/api/offerings", { body: body() });
  });

  it("surfaces the server's conflict message", async () => {
    vi.spyOn(apiClient, "POST").mockResolvedValue({
      data: undefined,
      error: { message: "This course already has an offering in the selected academic term." },
      response: new Response(null, { status: 409 }),
    } as never);
    await expect(createOffering(body())).rejects.toThrow(
      "This course already has an offering in the selected academic term.",
    );
  });

  it("surfaces the server's validation message", async () => {
    vi.spyOn(apiClient, "POST").mockResolvedValue({
      data: undefined,
      error: { message: "The selected course does not exist in the course catalogue." },
      response: new Response(null, { status: 400 }),
    } as never);
    await expect(createOffering(body())).rejects.toThrow(
      "The selected course does not exist in the course catalogue.",
    );
  });
});
