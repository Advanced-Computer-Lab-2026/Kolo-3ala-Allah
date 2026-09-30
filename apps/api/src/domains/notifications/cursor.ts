import { z } from "zod";

export const notificationIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const cursorSchema = z.object({ createdAt: z.iso.datetime(), id: notificationIdSchema }).strict();
export type NotificationCursor = z.infer<typeof cursorSchema>;
export function encodeCursor(cursor: NotificationCursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}
export function decodeCursor(value: string): NotificationCursor | null {
  try {
    if (!/^[A-Za-z\d_-]+$/.test(value)) return null;
    const parsed = cursorSchema.safeParse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8")),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
