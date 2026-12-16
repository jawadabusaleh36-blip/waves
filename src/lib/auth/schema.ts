import { z } from "zod";

const signInEventSchema = z.object({
  at: z.string(),
  ok: z.boolean(),
  ip: z.string(),
  agent: z.string(),
});

export const authSettingsSchema = z.object({
  /** scrypt hash set from the dashboard; null means ADMIN_PASSWORD is used. */
  passwordHash: z.string().nullable(),
  passwordChangedAt: z.string().nullable(),
  /** Random key that signs sessions (unless ADMIN_SESSION_SECRET is set). */
  secret: z.string().min(32),
  /** Bumped to invalidate every existing session. */
  epoch: z.number().int().min(0),
  sessionDays: z.union([z.literal(1), z.literal(7), z.literal(30)]),
  /** Newest first. */
  events: z.array(signInEventSchema),
});

export type SignInEvent = z.infer<typeof signInEventSchema>;
export type AuthSettings = z.infer<typeof authSettingsSchema>;
