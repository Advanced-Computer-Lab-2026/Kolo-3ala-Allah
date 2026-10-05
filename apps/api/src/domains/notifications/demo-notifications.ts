import type { Auth } from "../../infrastructure/auth.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { Notification } from "./model.js";
import { notifications } from "./service.js";

export async function provisionDemoNotifications(auth: Auth, mode: "create" | "delete") {
  for (const { user } of await getTaggedDemoUsers(auth)) {
    if (mode === "delete") {
      await Notification.deleteOne({
        recipientUserId: user.id,
        eventId: "chronos-demo-welcome-v1",
      });
      continue;
    }
    await notifications.publish({
      eventId: "chronos-demo-welcome-v1",
      recipientUserId: user.id,
      type: "account.demo-welcome",
      title: "Welcome to your Chronos workspace",
      body: "Your university profile and notifications are now together. Open your profile to review your account details.",
      occurredAt: new Date().toISOString(),
      actionUrl: "/profile",
      source: { area: "accounts", entityId: user.id },
    });
  }
}
