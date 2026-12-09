import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "../accounts/model.js";
import { Club } from "./model.js";
import { assignClubHeadSchema, createClubSchema, clubSchema } from "./contract.js";
import { z } from "zod";
import { withCourseCatalogueMutation } from "../courses/mutation.js";

export class ClubError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
function view(record: any): z.infer<typeof clubSchema> {
  return {
    id: record._id.toString(),
    name: record.name,
    description: record.description ?? "",
    clubHeadUserId: record.clubHeadUserId ?? null,
    clubHeadName: record.clubHeadName ?? null,
    clubHeadStudentId: record.clubHeadStudentId ?? null,
  };
}
export const clubService = {
  async list() {
    await Club.init();
    return (await Club.find().sort({ name: 1 }).lean()).map(view);
  },
  async myClub(userId: string) {
    const profile = await StudentProfile.findOne({ userId, enrollmentStatus: "active" })
      .select("_id")
      .lean();
    if (!profile) return null;
    const record = await Club.findOne({ clubHeadUserId: userId }).lean();
    return record ? view(record) : null;
  },
  async create(input: unknown) {
    const parsed = createClubSchema.parse(input);
    try {
      return view(await Club.create(parsed));
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ClubError(409, "A club with that name already exists.");
      throw error;
    }
  },
  async assign(clubId: string, input: unknown) {
    const { studentId } = assignClubHeadSchema.parse(input);
    if (!Types.ObjectId.isValid(clubId)) throw new ClubError(404, "Club not found.");
    try {
      return await withCourseCatalogueMutation(async (session) => {
        const profile = await StudentProfile.findOne({ studentId, enrollmentStatus: "active" })
          .session(session)
          .lean();
        if (!profile) throw new ClubError(404, "Active student not found.");
        const targetClub = await Club.findById(clubId).session(session).lean();
        if (!targetClub) throw new ClubError(404, "Club not found.");
        const student = await AccountIdentity.findOneAndUpdate(
          {
            _id: profile.userId,
            role: { $in: ["normal-student", "advising-student"] },
            active: true,
          },
          {
            $inc: { clubHeadEligibilityVersion: 1 },
            $set: { clubHeadClubId: clubId, clubHeadClubName: targetClub.name },
          },
          { session, returnDocument: "after" },
        )
          .select("name")
          .lean();
        if (!student) throw new ClubError(404, "Active student account not found.");
        const updated = await Club.findByIdAndUpdate(
          clubId,
          {
            $set: {
              clubHeadUserId: profile.userId,
              clubHeadName: student.name ?? "",
              clubHeadStudentId: studentId,
            },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!updated) throw new ClubError(404, "Club not found.");
        return view(updated);
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ClubError(409, "This student is already a club head.");
      throw error;
    }
  },
  async removeHead(clubId: string) {
    if (!Types.ObjectId.isValid(clubId)) throw new ClubError(404, "Club not found.");
    return withCourseCatalogueMutation(async (session) => {
      const previous = await Club.findById(clubId).session(session).lean();
      if (!previous) throw new ClubError(404, "Club not found.");
      if (previous.clubHeadUserId)
        await AccountIdentity.updateOne(
          { _id: previous.clubHeadUserId, clubHeadClubId: clubId },
          {
            $inc: { clubHeadEligibilityVersion: 1 },
            $unset: { clubHeadClubId: 1, clubHeadClubName: 1 },
          },
          { session },
        );
      const updated = await Club.findByIdAndUpdate(
        clubId,
        { $set: { clubHeadUserId: null, clubHeadName: null, clubHeadStudentId: null } },
        { session, returnDocument: "after" },
      ).lean();
      return view(updated!);
    });
  },
  async claimHead(userId: string, session: import("mongoose").ClientSession) {
    const club = await Club.findOne({ clubHeadUserId: userId }).session(session).lean();
    if (!club) return null;
    const profile = await StudentProfile.findOne({ userId, enrollmentStatus: "active" })
      .session(session)
      .lean();
    if (!profile) return null;
    const user = await AccountIdentity.findOneAndUpdate(
      { _id: userId, role: { $in: ["normal-student", "advising-student"] }, active: true },
      { $inc: { clubHeadEligibilityVersion: 1 } },
      { session, returnDocument: "after" },
    )
      .select("name email role active")
      .lean();
    if (!user?.name || !user.email) return null;
    return { id: userId, name: user.name, email: user.email, role: user.role!, active: true };
  },
};
