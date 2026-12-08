import { z } from "zod";

export const timetableConflictSchema = z.object({
  reservationId: z.string(),
  roomId: z.string(),
  roomCode: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
});
export const roomMutationErrorSchema = z.object({
  message: z.string(),
  conflicts: z.array(timetableConflictSchema).optional(),
});
export type TimetableConflict = z.infer<typeof timetableConflictSchema>;
