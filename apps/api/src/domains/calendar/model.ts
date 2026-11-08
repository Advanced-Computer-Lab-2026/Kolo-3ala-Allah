import { Schema, model } from "mongoose";

const schema = new Schema({
  _id: { type: String, required: true },
  refreshToken: String,
  subject: String,
  calendarId: String,
  lastSyncedAt: Date,
  stateHash: String,
  browserHash: String,
  verifier: String,
  stateExpiresAt: Date,
  lock: String,
  lockUntil: Date,
});
export const CalendarConnection = model("CalendarConnection", schema);
