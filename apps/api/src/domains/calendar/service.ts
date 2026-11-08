import type { AuthorizationFailure } from "./contract.js";
import type { Auth as GoogleAuth } from "googleapis";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { CalendarConnection } from "./model.js";
import { buildEvents } from "./events.js";
import {
  configuration,
  oauthClient,
  calendarScope,
  encrypt,
  decrypt,
  googleCalendar,
  revoked,
  providerStatus,
} from "../../integrations/google-calendar.js";
import { getProcessedScheduleExport, ScheduleExportError } from "../schedules/export-service.js";
import { getAcademicTerm } from "../terms/service.js";
import type { CurrentAccount } from "../accounts/service.js";

export class CalendarError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export class CalendarAuthorizationError extends CalendarError {
  constructor(public reason: AuthorizationFailure) {
    super(400, "Google authorization could not be completed.");
  }
}
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const defaults = {
  model: CalendarConnection,
  getSchedule: getProcessedScheduleExport,
  getTerm: getAcademicTerm,
  provider: googleCalendar,
  oauth: oauthClient,
};
export function createCalendarIntegration(overrides: Partial<typeof defaults> = {}) {
  const deps = { ...defaults, ...overrides };
  function configured() {
    if (!configuration())
      throw new CalendarError(
        503,
        "Google Calendar is not configured. Contact your administrator.",
      );
  }
  async function getSyncSchedule(user: CurrentAccount) {
    try {
      return await deps.getSchedule(user);
    } catch (error) {
      if (error instanceof ScheduleExportError && error.status === 409)
        throw new CalendarError(
          409,
          "Google Calendar sync requires a validated, processed schedule. Review-ready drafts cannot be synced.",
        );
      throw error;
    }
  }
  async function locked<T>(id: string, action: (renew: () => Promise<void>) => Promise<T>) {
    const lock = randomUUID();
    const renew = async () => {
      const result = await deps.model.updateOne(
        { _id: id, lock, lockUntil: { $gt: new Date() } },
        { $set: { lockUntil: new Date(Date.now() + 600000) } },
      );
      if (!result.matchedCount)
        throw new CalendarError(409, "Calendar operation expired. Please retry.");
    };
    await deps.model
      .updateOne({ _id: id }, { $setOnInsert: { _id: id } }, { upsert: true })
      .catch((error) => {
        if (error.code !== 11000) throw error;
      });
    const record = await deps.model.findOneAndUpdate(
      { _id: id, $or: [{ lockUntil: { $exists: false } }, { lockUntil: { $lt: new Date() } }] },
      { $set: { lock, lockUntil: new Date(Date.now() + 600000) } },
    );
    if (!record)
      throw new CalendarError(
        409,
        "A calendar operation is already running. Please retry shortly.",
      );
    try {
      return await action(renew);
    } finally {
      await deps.model.updateOne({ _id: id, lock }, { $unset: { lock: 1, lockUntil: 1 } });
    }
  }
  return {
    async status(user: CurrentAccount) {
      const record = await deps.model.findById(user.id).lean();
      return {
        configured: Boolean(configuration()),
        connected: Boolean(record?.refreshToken),
        lastSyncedAt: record?.lastSyncedAt?.toISOString() ?? null,
      };
    },
    async connect(user: CurrentAccount, sessionId: string) {
      configured();
      return locked(user.id, async () => {
        const state = randomBytes(32).toString("base64url");
        const verifier = randomBytes(32).toString("base64url");
        await deps.model.updateOne(
          { _id: user.id },
          {
            $set: {
              stateHash: hash(state),
              browserHash: hash(sessionId),
              verifier: encrypt(verifier, user.id),
              stateExpiresAt: new Date(Date.now() + 600000),
            },
          },
        );
        return {
          url: deps.oauth().generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            include_granted_scopes: true,
            // Google OIDC requires email or profile alongside openid, including on a first grant.
            scope: ["openid", "email", calendarScope],
            state,
            code_challenge: createHash("sha256").update(verifier).digest("base64url"),
            code_challenge_method: "S256" as GoogleAuth.CodeChallengeMethod,
          }),
        };
      });
    },
    async callback(
      user: CurrentAccount,
      sessionId: string,
      input: { state: string; code?: string | undefined; error?: string | undefined },
    ) {
      configured();
      return locked(user.id, async () => {
        // Atomically consume the short-lived state before exchanging the authorization code.
        const record = await deps.model
          .findOneAndUpdate(
            {
              _id: user.id,
              stateHash: hash(input.state),
              browserHash: hash(sessionId),
              stateExpiresAt: { $gt: new Date() },
            },
            { $unset: { stateHash: 1, browserHash: 1, verifier: 1, stateExpiresAt: 1 } },
          )
          .lean();
        if (!record?.verifier) throw new CalendarAuthorizationError("invalid-state");
        if (input.error || !input.code) throw new CalendarAuthorizationError("cancelled");
        const auth = deps.oauth();
        let tokens: GoogleAuth.Credentials;
        try {
          ({ tokens } = await auth.getToken({
            code: input.code,
            codeVerifier: decrypt(record.verifier, user.id),
          }));
        } catch (error) {
          const code = (error as { response?: { data?: { error?: string } } })?.response?.data
            ?.error;
          if (code === "invalid_grant") throw new CalendarAuthorizationError("code-expired");
          if (
            ["invalid_client", "unauthorized_client", "redirect_uri_mismatch"].includes(code ?? "")
          )
            throw new CalendarAuthorizationError("configuration");
          throw new CalendarAuthorizationError("provider-unavailable");
        }
        // The token response's scope field may be omitted. Verify the actual access token's grant.
        if (!tokens.access_token) throw new CalendarAuthorizationError("provider-unavailable");
        let grant: GoogleAuth.TokenInfo;
        try {
          grant = await auth.getTokenInfo(tokens.access_token);
        } catch {
          throw new CalendarAuthorizationError("provider-unavailable");
        }
        if (grant.aud !== configuration()!.clientId)
          throw new CalendarAuthorizationError("identity-verification");
        if (!grant.scopes.includes(calendarScope))
          throw new CalendarAuthorizationError("missing-permission");
        if (!tokens.refresh_token) throw new CalendarAuthorizationError("offline-access");
        if (!tokens.id_token) throw new CalendarAuthorizationError("identity-verification");
        let subject: string | undefined;
        try {
          const ticket = await auth.verifyIdToken({
            idToken: tokens.id_token,
            audience: configuration()!.clientId,
          });
          subject = ticket.getPayload()?.sub;
        } catch {
          throw new CalendarAuthorizationError("identity-verification");
        }
        if (!subject) throw new CalendarAuthorizationError("identity-verification");
        await deps.model.updateOne(
          { _id: user.id },
          {
            $set: { refreshToken: encrypt(tokens.refresh_token, user.id), subject },
            ...(record.subject === subject ? {} : { $unset: { calendarId: 1, lastSyncedAt: 1 } }),
          },
        );
      });
    },
    async sync(user: CurrentAccount) {
      configured();
      return locked(user.id, async (renew) => {
        const record = await deps.model.findById(user.id).lean();
        if (!record?.refreshToken) throw new CalendarError(409, "Connect Google Calendar first.");
        const processed = await getSyncSchedule(user);
        const term = await deps.getTerm(processed.schedule.term.id);
        if (!term) throw new CalendarError(409, "Teaching dates are unavailable.");
        const events = buildEvents(processed, term);
        const provider = deps.provider(decrypt(record.refreshToken, user.id));
        try {
          let calendarId = record.calendarId;
          if (!calendarId) {
            await renew();
            calendarId = await provider.createCalendar();
            await deps.model.updateOne({ _id: user.id }, { $set: { calendarId } });
          }
          let existing: Awaited<ReturnType<typeof provider.list>>;
          try {
            existing = await provider.list(calendarId);
          } catch (error) {
            if (providerStatus(error) === 404) {
              await deps.model.updateOne(
                { _id: user.id },
                { $unset: { calendarId: 1, lastSyncedAt: 1 } },
              );
              throw new CalendarError(
                409,
                "The Chronos calendar was removed or is inaccessible. Sync again to create a new calendar.",
              );
            }
            throw error;
          }
          let updated = 0;
          let created = 0;
          let removed = 0;
          // Complete all upserts before removing old events. Partial failures remain retryable.
          for (const event of events) {
            await renew();
            const exists = existing.some((item) => item.id === event.id);
            await provider.put(calendarId, event, exists);
            if (exists) updated++;
            else created++;
          }
          // Recheck the revision before destructive reconciliation if the schedule changed during I/O.
          const current = await getSyncSchedule(user);
          if (
            current.schedule.id !== processed.schedule.id ||
            current.schedule.revision !== processed.schedule.revision ||
            current.schedule.updatedAt !== processed.schedule.updatedAt
          )
            throw new CalendarError(
              409,
              "Your schedule changed during synchronization. Sync again.",
            );
          for (const event of existing) {
            if (event.id && !events.some((item) => item.id === event.id)) {
              await renew();
              await provider.remove(calendarId, event.id);
              removed++;
            }
          }
          const syncedAt = new Date();
          await deps.model.updateOne({ _id: user.id }, { $set: { lastSyncedAt: syncedAt } });
          return { created, updated, removed, syncedAt: syncedAt.toISOString() };
        } catch (error) {
          if (error instanceof CalendarError) throw error;
          if (revoked(error)) {
            await deps.model.updateOne({ _id: user.id }, { $unset: { refreshToken: 1 } });
            throw new CalendarError(409, "Google access expired or was revoked. Connect again.");
          }
          throw new CalendarError(
            502,
            "Google synchronization stopped. Some events may have changed. Retry Sync safely; existing events will be updated.",
          );
        }
      });
    },
    async disconnect(user: CurrentAccount) {
      configured();
      return locked(user.id, async () => {
        const record = await deps.model.findById(user.id).lean();
        if (record?.refreshToken) {
          try {
            await deps.provider(decrypt(record.refreshToken, user.id)).revoke();
          } catch (error) {
            if (
              !revoked(error) &&
              (error as { response?: { data?: { error?: string } } })?.response?.data?.error !==
                "invalid_token"
            )
              throw new CalendarError(502, "Google could not revoke access. Retry disconnect.");
          }
        }
        // Keep the calendar identity for reconnecting the same Google account; events remain in Google.
        await deps.model.updateOne(
          { _id: user.id },
          {
            $unset: {
              refreshToken: 1,
              stateHash: 1,
              browserHash: 1,
              verifier: 1,
              stateExpiresAt: 1,
            },
          },
        );
        return { disconnected: true as const };
      });
    },
  };
}
export const calendarIntegration = createCalendarIntegration();
