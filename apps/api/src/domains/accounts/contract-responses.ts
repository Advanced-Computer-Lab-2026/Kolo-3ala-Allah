import { z } from "zod";

export const json = (schema: z.ZodType) => ({ "application/json": { schema } });

export const accountErrorResponses = {
  400: {
    description: "Invalid request or OTP",
    content: json(z.object({ message: z.string(), code: z.string().optional() })),
  },
  401: { description: "Unauthenticated or inactive account" },
  403: { description: "Untrusted request origin or exhausted OTP attempts" },
  429: { description: "Too many attempts" },
  500: { description: "Service unavailable" },
};
