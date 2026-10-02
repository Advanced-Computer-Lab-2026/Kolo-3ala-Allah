import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { notificationQuerySchema } from "./contract.js";
import { notificationIdSchema } from "./cursor.js";
import { createNotificationService } from "./service.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";

export function notificationsRouter(auth: Auth, service = createNotificationService()) {
  const router = Router();
  router.use("/notifications", requireAuth(auth));
  router.get("/notifications", async (req, res) => {
    const parsed = notificationQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid notification filters or pagination." });
      return;
    }
    res.json(await service.listOwn(res.locals.user.id, parsed.data));
  });
  router.get("/notifications/unread-count", async (_req, res) => {
    res.json({ unreadCount: await service.countOwnUnread(res.locals.user.id) });
  });
  router.patch("/notifications/:notificationId/read", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = notificationIdSchema.safeParse(req.params.notificationId);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid notification ID." });
      return;
    }
    const notification = await service.markOwnRead(res.locals.user.id, parsed.data);
    if (!notification) {
      res.status(404).json({ message: "Notification not found." });
      return;
    }
    res.json(notification);
  });
  return router;
}
