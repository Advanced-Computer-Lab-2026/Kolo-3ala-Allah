import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Event } from "./model.js";

let mongo: MongoMemoryServer | undefined;
const ownerUserId = "advisor-user";

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Event.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe("event model", () => {
  it("requires a nonblank title and an owner", async () => {
    await expect(Event.create({ ownerUserId })).rejects.toHaveProperty("errors.title");
    await expect(Event.create({ title: " ", ownerUserId })).rejects.toHaveProperty("errors.title");
    await expect(Event.create({ title: "Workshop" })).rejects.toHaveProperty("errors.ownerUserId");
  });

  it("indexes ownership and stores multiple events with the same owner and title", async () => {
    const first = await Event.create({ title: " Workshop ", ownerUserId });
    const second = await Event.create({ title: "Workshop", description: " Details ", ownerUserId });

    expect(first.description).toBe("");
    expect(second.description).toBe("Details");
    expect(first.title).toBe("Workshop");
    expect(await Event.collection.indexes()).toContainEqual(
      expect.objectContaining({ key: { ownerUserId: 1 } }),
    );
    expect(await Event.find({ ownerUserId }).distinct("_id")).toEqual(
      expect.arrayContaining([first._id, second._id]),
    );
  });

  it("sets creation and update timestamps and preserves creation time on edits", async () => {
    const createdAt = new Date("2026-12-11T09:00:00.000Z");
    const updatedAt = new Date("2026-12-11T10:00:00.000Z");
    const now = vi.spyOn(mongoose, "now").mockReturnValue(createdAt);
    try {
      const event = await Event.create({ title: "Advising session", ownerUserId });
      expect(event.createdAt).toEqual(createdAt);
      expect(event.updatedAt).toEqual(createdAt);

      now.mockReturnValue(updatedAt);
      event.title = "Advising workshop";
      await event.save();

      const stored = await Event.findById(event.id).lean();
      expect(stored).toMatchObject({ createdAt, updatedAt });
    } finally {
      now.mockRestore();
    }
  });
});
