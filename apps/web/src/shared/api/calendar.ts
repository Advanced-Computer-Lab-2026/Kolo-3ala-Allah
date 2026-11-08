import { apiClient } from "./client";
export async function calendarStatus() {
  const { data, error } = await apiClient.GET("/api/calendar/google/status");
  if (error || !data) throw new Error(error?.message ?? "Could not load Google Calendar status.");
  return data;
}
export async function calendarAction(action: "connect" | "sync" | "disconnect") {
  if (action === "connect") {
    const { data, error } = await apiClient.POST("/api/calendar/google/connect");
    if (error || !data) throw new Error(error?.message ?? "Could not connect Google Calendar.");
    window.location.assign(data.url);
    return "Opening Google authorization…";
  }
  if (action === "sync") {
    const { data, error } = await apiClient.POST("/api/calendar/google/sync");
    if (error || !data)
      throw new Error(error?.message ?? "Could not synchronize. Retry Sync safely.");
    return `Schedule synchronized: ${data.created} created, ${data.updated} updated, ${data.removed} removed.`;
  }
  const { data, error } = await apiClient.POST("/api/calendar/google/disconnect");
  if (error || !data) throw new Error(error?.message ?? "Could not disconnect Google Calendar.");
  return "Disconnected. Existing events remain in Google Calendar.";
}
