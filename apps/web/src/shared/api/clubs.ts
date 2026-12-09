import { apiClient } from "./client";
import type { paths } from "./schema";

export type Club =
  paths["/api/clubs"]["get"]["responses"][200]["content"]["application/json"][number];
export type MyClub = NonNullable<
  paths["/api/clubs/my"]["get"]["responses"][200]["content"]["application/json"]
>;
export async function getMyClub(signal?: AbortSignal) {
  const { data, response } = await apiClient.GET("/api/clubs/my", signal ? { signal } : {});
  if (!response.ok || data === undefined) throw new Error("Could not load club assignment.");
  return data;
}
export async function listClubs(signal?: AbortSignal) {
  const { data, response } = await apiClient.GET("/api/clubs", signal ? { signal } : {});
  if (!response.ok || !data) throw new Error("Could not load clubs.");
  return data;
}
export async function createClub(body: { name: string; description: string }) {
  const { data, response } = await apiClient.POST("/api/clubs", { body });
  if (!response.ok || !data) throw new Error("Could not create club.");
  return data;
}
export async function assignClubHead(clubId: string, studentId: string) {
  const { data, response } = await apiClient.PUT("/api/clubs/{clubId}/head", {
    params: { path: { clubId } },
    body: { studentId },
  });
  if (!response.ok || !data) throw new Error("Could not assign club head.");
  return data;
}
export async function removeClubHead(clubId: string) {
  const { data, response } = await apiClient.DELETE("/api/clubs/{clubId}/head", {
    params: { path: { clubId } },
  });
  if (!response.ok || !data) throw new Error("Could not remove club head.");
  return data;
}
