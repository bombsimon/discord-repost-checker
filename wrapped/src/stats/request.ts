import { z } from "zod";

const profileSchema = z.object({
  displayName: z.string().min(1),
  // The renderer fetches this, so don't let requests point it anywhere else
  avatarUrl: z
    .url({ protocol: /^https$/, hostname: /^cdn\.discordapp\.com$/ })
    .nullable(),
});

const linkSchema = z.object({
  url: z.url(),
  // Discord IDs exceed the safe integer range in JavaScript
  userId: z.string(),
  // Local time where the bot runs, without a time zone
  postedAt: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
});

/** What the bot sends: its raw data and whose year to summarize. */
export const wrappedRequestSchema = z.object({
  schemaVersion: z.literal(1),
  year: z.int(),
  /** Leave as null to summarize the whole server. */
  userId: z.string().nullable(),
  profiles: z.record(z.string(), profileSchema),
  ignoredHosts: z.array(z.string()),
  preserveFullUrlHosts: z.array(z.string()),
  /** All links from all years in the order they were posted. */
  links: z.array(linkSchema),
});

export type Profile = z.infer<typeof profileSchema>;
export type Link = z.infer<typeof linkSchema>;
export type WrappedRequest = z.infer<typeof wrappedRequestSchema>;
