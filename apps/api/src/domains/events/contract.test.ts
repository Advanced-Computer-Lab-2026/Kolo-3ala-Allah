import { describe, expect, it } from "vitest";
import { createEventSchema, eventIdSchema, eventSchema, updateEventSchema } from "./contract.js";

const id = "507f1f77bcf86cd799439011";
const title = "Advising workshop";
const timestamp = "2026-12-11T09:00:00.000Z";

describe("event contracts", () => {
  it("trims creation input", () => {
    expect(
      createEventSchema.parse({ title: ` ${title} `, description: " Workshop details " }),
    ).toEqual({ title, description: "Workshop details" });
  });

  it("defaults an omitted creation description to an empty string", () => {
    expect(createEventSchema.parse({ title })).toEqual({ title, description: "" });
  });

  it("requires a title on creation", () => {
    expect(createEventSchema.safeParse({}).success).toBe(false);
  });

  it.each(["", " \t ", "a".repeat(101), 42, null])("rejects invalid titles (%j)", (value) => {
    expect(createEventSchema.safeParse({ title: value }).success).toBe(false);
    expect(updateEventSchema.safeParse({ title: value }).success).toBe(false);
  });

  it.each(["a".repeat(2001), 42, null])("rejects invalid descriptions (%j)", (description) => {
    expect(createEventSchema.safeParse({ title, description }).success).toBe(false);
    expect(updateEventSchema.safeParse({ description }).success).toBe(false);
  });

  it.each(["ownerUserId", "id", "_id", "createdAt", "updatedAt", "unexpected"])(
    "rejects %s in creation and edit input",
    (field) => {
      expect(createEventSchema.safeParse({ title, [field]: "client value" }).success).toBe(false);
      expect(updateEventSchema.safeParse({ title, [field]: "client value" }).success).toBe(false);
    },
  );

  it("trims updates and leaves omitted fields out of the parsed result", () => {
    expect(updateEventSchema.parse({ title: ` ${title} ` })).toStrictEqual({ title });
    expect(updateEventSchema.parse({ description: " Updated details " })).toStrictEqual({
      description: "Updated details",
    });
    expect(updateEventSchema.parse({ title, description: " " })).toStrictEqual({
      title,
      description: "",
    });
  });

  it("rejects an update without a supplied value", () => {
    expect(updateEventSchema.safeParse({}).success).toBe(false);
    expect(updateEventSchema.safeParse({ title: undefined, description: undefined }).success).toBe(
      false,
    );
  });

  it("accepts a serialized MongoDB identifier", () => {
    expect(eventIdSchema.parse({ eventId: id })).toEqual({ eventId: id });
  });

  it.each(["507f1f77bcf86cd79943901", "z".repeat(24), 42])(
    "rejects invalid IDs (%j)",
    (eventId) => {
      expect(eventIdSchema.safeParse({ eventId }).success).toBe(false);
    },
  );

  it("validates serialized event responses with UTC timestamps", () => {
    const event = {
      id,
      title,
      description: "",
      ownerUserId: "advisor-user",
      startsAt: null,
      endsAt: timestamp,
      attendeeCount: 0,
      presentCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    expect(eventSchema.parse(event)).toEqual(event);
    expect(eventSchema.safeParse({ ...event, createdAt: new Date(timestamp) }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, updatedAt: "2026-12-11T09:00:00" }).success).toBe(
      false,
    );
  });
});
