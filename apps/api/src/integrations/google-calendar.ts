import {
  auth as googleAuth,
  calendar as calendarApi,
} from "googleapis/build/src/apis/calendar/index.js";
import type { calendar_v3 } from "googleapis";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const calendarScope = "https://www.googleapis.com/auth/calendar.app.created";
export function configuration() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  const key = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!clientId || !clientSecret || !redirectUri || !key || !/^[a-f\d]{64}$/i.test(key))
    return null;
  return { clientId, clientSecret, redirectUri, key: Buffer.from(key, "hex") };
}
export function oauthClient() {
  const config = configuration();
  if (!config) throw new Error("Google Calendar is not configured.");
  return new googleAuth.OAuth2({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.redirectUri,
    transporterOptions: { timeout: 15000, retry: false },
  });
}
export function encrypt(value: string, owner: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", configuration()!.key, iv);
  cipher.setAAD(Buffer.from(owner));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}
export function decrypt(value: string, owner: string) {
  const [iv, tag, data] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !data) throw new Error("Invalid encrypted token.");
  const decipher = createDecipheriv("aes-256-gcm", configuration()!.key, iv);
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
export type ManagedEvent = calendar_v3.Schema$Event & { id: string };
export function googleCalendar(refreshToken: string) {
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: refreshToken });
  const calendar = calendarApi({
    version: "v3",
    auth,
    timeout: 15000,
    retry: false,
  });
  return {
    async createCalendar() {
      const result = await calendar.calendars.insert({
        requestBody: { summary: "Chronos", timeZone: "Africa/Cairo" },
      });
      if (!result.data.id) throw new Error("Calendar ID missing.");
      return result.data.id;
    },
    async list(calendarId: string) {
      const events: calendar_v3.Schema$Event[] = [];
      let pageToken: string | undefined;
      do {
        const result = await calendar.events.list({
          calendarId,
          singleEvents: false,
          showDeleted: false,
          privateExtendedProperty: ["managedBy=chronos"],
          ...(pageToken ? { pageToken } : {}),
        });
        events.push(...(result.data.items ?? []));
        pageToken = result.data.nextPageToken ?? undefined;
      } while (pageToken);
      return events;
    },
    async put(calendarId: string, event: ManagedEvent, exists: boolean) {
      if (exists)
        await calendar.events.update({
          calendarId,
          eventId: event.id,
          requestBody: event,
        });
      else {
        try {
          await calendar.events.insert({ calendarId, requestBody: event });
        } catch (error) {
          if (providerStatus(error) !== 409) throw error;
          // An earlier insert may have succeeded before its response was lost.
          const existing = await calendar.events.get({
            calendarId,
            eventId: event.id,
          });
          if (existing.data.extendedProperties?.private?.managedBy !== "chronos") throw error;
          await calendar.events.update({
            calendarId,
            eventId: event.id,
            requestBody: event,
          });
        }
      }
    },
    async remove(calendarId: string, eventId: string) {
      try {
        await calendar.events.delete({ calendarId, eventId });
      } catch (error) {
        if (![404, 410].includes(providerStatus(error))) throw error;
      }
    },
    async revoke() {
      await auth.revokeToken(refreshToken);
    },
  };
}
export function providerStatus(error: unknown): number {
  return Number(
    (error as { response?: { status?: number }; code?: number })?.response?.status ??
      (error as { code?: number })?.code ??
      0,
  );
}
export function revoked(error: unknown) {
  return (
    providerStatus(error) === 401 ||
    (error as { response?: { data?: { error?: string } } })?.response?.data?.error ===
      "invalid_grant"
  );
}
