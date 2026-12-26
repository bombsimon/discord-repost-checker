import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";

import { fetchProfile } from "../scripts/discord-profiles.ts";

const USER = { username: "asa", global_name: "Åsa", avatar: "user-hash" };

function mockDiscord(context: TestContext, responses: Record<string, object>) {
  context.mock.method(globalThis, "fetch", async (url: string) => {
    const body = responses[url.replace("https://discord.com/api/v10", "")];

    return body ? Response.json(body) : new Response(null, { status: 404 });
  });
}

test("prefers the nickname and avatar from the server", async (context) => {
  mockDiscord(context, {
    "/guilds/7/members/1": { nick: "Åsis", avatar: "guild-hash", user: USER },
  });

  assert.deepEqual(await fetchProfile("7", "1", "token"), {
    displayName: "Åsis",
    avatarUrl:
      "https://cdn.discordapp.com/guilds/7/users/1/avatars/guild-hash.png?size=512",
  });
});

test("falls back to the user for those who left the server", async (context) => {
  mockDiscord(context, { "/users/1": USER });

  assert.deepEqual(await fetchProfile("7", "1", "token"), {
    displayName: "Åsa",
    avatarUrl: "https://cdn.discordapp.com/avatars/1/user-hash.png?size=512",
  });
});

test("deleted users have no profile", async (context) => {
  mockDiscord(context, {});

  assert.equal(await fetchProfile("7", "1", "token"), null);
});
