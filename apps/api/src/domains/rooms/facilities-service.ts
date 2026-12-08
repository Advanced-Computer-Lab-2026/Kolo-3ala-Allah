import { Room } from "./model.js";

export const predefinedRoomFacilities = Object.freeze([
  "Whiteboard",
  "Projector",
  "Computers",
  "Wi-Fi",
  "Power outlets",
  "Air conditioning",
  "Video conferencing",
  "Wheelchair access",
]);
export function mergeRoomFacilities(existing: readonly string[]) {
  const choices = new Map<string, string>();
  for (const value of [...predefinedRoomFacilities, ...[...existing].sort()]) {
    const trimmed = value.trim(),
      key = trimmed.toLowerCase();
    if (key && !choices.has(key)) choices.set(key, trimmed);
  }
  return [...choices.values()];
}
export async function getRoomFacilities() {
  const values = await Room.distinct("facilities");
  return {
    options: mergeRoomFacilities(
      values.filter((value): value is string => typeof value === "string"),
    ),
  };
}
