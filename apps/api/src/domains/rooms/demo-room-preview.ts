import { listTeachingRoomNamingRecords } from "../offerings/room-labels.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { cleanDemoRoomLabel } from "../../infrastructure/demo-room-labels.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";

/** A read-only preparation report, deliberately without an apply operation. */
export async function previewDemoRoomNames() {
  const offerings = await listTeachingRoomNamingRecords();
  const tagged = offerings.filter((record) => record.seedTag === demoSeedTag);
  const key = (value: string) => value.trim().toLowerCase();
  const demoLabels = new Set(
    tagged.flatMap((record) => record.slots.map((slot) => key(cleanDemoRoomLabel(slot.room)))),
  );
  const changes = tagged.flatMap((record) =>
    record.slots.flatMap((slot) => {
      const after = cleanDemoRoomLabel(slot.room);
      return after === slot.room
        ? []
        : [
            {
              offeringId: record.offeringId,
              academicTermId: record.academicTermId,
              courseCode: record.courseCode,
              revision: record.revision,
              slotId: slot.id,
              groupNumber: slot.groupNumber,
              component: slot.component,
              day: slot.day,
              startTime: slot.startTime,
              endTime: slot.endTime,
              before: slot.room,
              after,
            },
          ];
    }),
  );
  const untouchedNonDemoLabels = offerings
    .filter((record) => record.seedTag !== demoSeedTag)
    .flatMap((record) =>
      record.slots.flatMap((slot) =>
        cleanDemoRoomLabel(slot.room) === slot.room
          ? []
          : [
              {
                offeringId: record.offeringId,
                courseCode: record.courseCode,
                slotId: slot.id,
                label: slot.room,
              },
            ],
      ),
    );
  const rooms = await Room.find({}).select("code aliases revision active").sort({ _id: 1 }).lean();
  const relevant = rooms.filter((room) =>
    [room.code, ...room.aliases].some((label) => demoLabels.has(key(cleanDemoRoomLabel(label)))),
  );
  const catalogueCandidates = relevant.map((room) => ({
    roomId: room._id.toString(),
    revision: room.revision,
    active: room.active,
    before: { code: room.code, aliases: room.aliases },
    proposed: {
      code: cleanDemoRoomLabel(room.code),
      aliases: [
        ...new Map(
          [room.code, ...room.aliases].map((label) => {
            const cleaned = cleanDemoRoomLabel(label);
            return [key(cleaned), cleaned] as const;
          }),
        ).values(),
      ],
    },
    // Catalogue rows have no seedTag. A label relationship is not proof of ownership.
    requiresOwnershipReview: true,
  }));
  const claims = new Map<string, Set<string>>();
  for (const room of catalogueCandidates)
    for (const label of [room.proposed.code, ...room.proposed.aliases]) {
      const ids = claims.get(key(label)) ?? new Set<string>();
      ids.add(room.roomId);
      claims.set(key(label), ids);
    }
  // Also include unrelated catalogue claims that would collide with a proposed alias.
  for (const room of rooms)
    for (const label of [room.code, ...room.aliases]) {
      const ids = claims.get(key(cleanDemoRoomLabel(label)));
      if (ids) ids.add(room._id.toString());
    }
  const duplicateCatalogueClaims = [...claims]
    .filter(([, ids]) => ids.size > 1)
    .map(([canonicalLabel, ids]) => ({ canonicalLabel, roomIds: [...ids].sort() }));
  const ids = new Set([
    ...relevant.map((room) => room._id.toString()),
    ...duplicateCatalogueClaims.flatMap((group) => group.roomIds),
  ]);
  const [reservationRefs, blockRefs] = ids.size
    ? await Promise.all([
        RoomReservation.aggregate<{ _id: string; count: number }>([
          { $match: { roomId: { $in: [...ids] } } },
          { $group: { _id: "$roomId", count: { $sum: 1 } } },
        ]),
        RoomBlock.aggregate<{ _id: string; count: number }>([
          { $match: { roomId: { $in: [...ids] } } },
          { $group: { _id: "$roomId", count: { $sum: 1 } } },
        ]),
      ])
    : [[], []];
  return {
    mode: "preview-only" as const,
    generatedAt: new Date().toISOString(),
    demoSeedTag,
    applyAvailable: false,
    summary: {
      scannedOfferings: offerings.length,
      taggedDemoOfferings: tagged.length,
      proposedSlotChanges: changes.length,
      catalogueCandidates: catalogueCandidates.length,
      duplicateCatalogueClaims: duplicateCatalogueClaims.length,
      untouchedNonDemoLabels: untouchedNonDemoLabels.length,
    },
    changes,
    catalogueCandidates,
    duplicateCatalogueClaims,
    untouchedNonDemoLabels,
    references: [...ids].sort().map((roomId) => ({
      roomId,
      reservations: reservationRefs.find((record) => record._id === roomId)?.count ?? 0,
      blocks: blockRefs.find((record) => record._id === roomId)?.count ?? 0,
    })),
    invalidEmptyNames: changes
      .filter((change) => !change.after)
      .map((change) => ({ offeringId: change.offeringId, slotId: change.slotId })),
    pendingValidation: [
      "Lecture-hall inventory and lesson reassignment are deferred to Steps 2–3.",
      "Physical-room, cross-term, capacity, facility and reservation conflicts have not been resolved by this preview.",
      "Catalogue ownership, duplicate records and historical references require reconciliation before any write.",
      "Do not apply suffix-only changes independently of the validated Step 3 migration.",
    ],
  };
}
