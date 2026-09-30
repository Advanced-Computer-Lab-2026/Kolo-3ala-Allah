import type { Auth } from "../../infrastructure/auth.js";
import { roles } from "../accounts/policy.js";
import { Notification } from "./model.js";
import { notifications } from "./service.js";

export async function provisionDemoNotifications(auth: Auth, mode: "create" | "delete") {
  const context = await auth.$context;
  for (const role of roles) {
    const found = await context.internalAdapter.findUserByEmail(
      `chronos.${role}@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
    );
    if (!found || (found.user as { seedTag?: string }).seedTag !== "chronos-auth-demo-v1") continue;
    if (mode === "delete") {
      await Notification.deleteOne({
        recipientUserId: found.user.id,
        eventId: "chronos-demo-welcome-v1",
      });
      continue;
    }
    await notifications.publish({
      eventId: "chronos-demo-welcome-v1",
      recipientUserId: found.user.id,
      type: "account.demo-welcome",
      title: "Welcome to your Chronos workspace",
      body: "Your university profile and notifications are now together. Open your profile to review your account details.",
      occurredAt: new Date().toISOString(),
      actionUrl: "/profile",
      source: { area: "accounts", entityId: found.user.id },
    });
  }
}
