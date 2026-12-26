import { existsSync, readFileSync } from "node:fs";

import { createMockRequest } from "../src/stats/mock-request.ts";
import type { WrappedRequest } from "../src/stats/request.ts";
import { createDatabaseRequest } from "./database-request.ts";

export const PROFILES_PATH = "profiles.json";

/** Command line options for choosing which data to use. */
export const INPUT_OPTIONS = {
  database: { type: "string" },
  profiles: { type: "string", default: PROFILES_PATH },
  year: { type: "string", default: String(new Date().getFullYear()) },
} as const;

type InputValues = { database?: string; profiles: string; year: string };

/** Uses fake data unless there is a database. */
export function createRequest(values: InputValues): WrappedRequest {
  if (!values.database) {
    return createMockRequest();
  }

  const profiles = existsSync(values.profiles)
    ? JSON.parse(readFileSync(values.profiles, "utf8"))
    : {};

  return createDatabaseRequest(values.database, Number(values.year), profiles);
}
