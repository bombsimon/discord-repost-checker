import { writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";

import type { Profile } from "../src/stats/request.ts";
import { fetchProfile } from "./discord-profiles.ts";
import { PROFILES_PATH } from "./request-input.ts";

const { values } = parseArgs({
  options: { database: { type: "string", default: "../repost_checker.db" } },
});
const token = process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("DISCORD_TOKEN must be set");
}

const database = new DatabaseSync(values.database, { readOnly: true });
const guild = database
  .prepare("SELECT guild_id AS id FROM reposts WHERE guild_id IS NOT NULL")
  .get();
const users = database
  .prepare("SELECT DISTINCT user_id AS id FROM reposts")
  .all();
database.close();

if (!guild) {
  throw new Error("The database has no links with a server ID");
}

const profiles: Record<string, Profile> = {};

// One at a time to stay clear of rate limits
for (const user of users) {
  const userId = String(user.id);
  const profile = await fetchProfile(String(guild.id), userId, token);

  if (profile !== null) {
    profiles[userId] = profile;
    console.log(`${userId}: ${profile.displayName}`);
  }
}

writeFileSync(PROFILES_PATH, `${JSON.stringify(profiles, null, 2)}\n`);
console.log(`Saved to ${PROFILES_PATH}`);
