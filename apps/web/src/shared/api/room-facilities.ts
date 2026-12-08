import { apiClient } from "./client";
import type { paths } from "./schema";

export type RoomFacilityOptions =
  paths["/api/rooms/facilities"]["get"]["responses"][200]["content"]["application/json"];
export async function getRoomFacilities(signal?: AbortSignal): Promise<RoomFacilityOptions> {
  const { data, error } = await apiClient.GET("/api/rooms/facilities", signal ? { signal } : {});
  if (error || !data || !Array.isArray(data.options))
    throw new Error("Could not load facility choices.");
  return data;
}
