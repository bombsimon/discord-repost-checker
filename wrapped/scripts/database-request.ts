import { DatabaseSync } from "node:sqlite";

import {
  type WrappedRequest,
  wrappedRequestSchema,
} from "../src/stats/request.ts";

/** Build the same request as the bot would, from a local copy of its database. */
export function createDatabaseRequest(
  path: string,
  year: number,
  profiles: WrappedRequest["profiles"],
): WrappedRequest {
  const database = new DatabaseSync(path, { readOnly: true });
  const loadHosts = (query: string) =>
    database
      .prepare(query)
      .all()
      .map((row) => row.host);

  try {
    return wrappedRequestSchema.parse({
      schemaVersion: 1,
      year,
      userId: null,
      profiles,
      ignoredHosts: loadHosts("SELECT host FROM ignore_hosts"),
      preserveFullUrlHosts: loadHosts(
        "SELECT host FROM preserve_full_url_hosts",
      ),
      links: database
        .prepare(
          `SELECT url, user_id AS userId, posted_at AS postedAt
           FROM reposts ORDER BY posted_at, rowid`,
        )
        .all(),
    });
  } finally {
    database.close();
  }
}
