import assert from "node:assert/strict";
import { test } from "node:test";

import { createMockRequest } from "../src/stats/mock-request.ts";
import {
  type WrappedRequest,
  wrappedRequestSchema,
} from "../src/stats/request.ts";
import {
  calculateWrapped,
  type ServerWrapped,
  type UserWrapped,
} from "../src/stats/wrapped.ts";

const ARTICLE = "https://svt.se/a";

type Row = [userId: string, postedAt: string, url: string];

function createRequest(
  rows: Row[],
  overrides: Partial<WrappedRequest> = {},
): WrappedRequest {
  return wrappedRequestSchema.parse({
    schemaVersion: 1,
    year: 2026,
    userId: null,
    profiles: {},
    ignoredHosts: [],
    preserveFullUrlHosts: [],
    links: rows.map(([userId, postedAt, url]) => ({ userId, postedAt, url })),
    ...overrides,
  });
}

function userWrapped(request: WrappedRequest, userId: string): UserWrapped {
  const wrapped = calculateWrapped({ ...request, userId });
  assert(wrapped?.kind === "user");

  return wrapped;
}

function serverWrapped(request: WrappedRequest): ServerWrapped {
  const wrapped = calculateWrapped({ ...request, userId: null });
  assert(wrapped?.kind === "server");

  return wrapped;
}

test("originals from earlier years make later posts reposts", () => {
  const request = createRequest([
    ["1", "2025-12-31 23:59:59", ARTICLE],
    ["2", "2026-01-01 00:00:00", ARTICLE],
  ]);
  const reposter = userWrapped(request, "2");

  assert.equal(reposter.totals.links, 1);
  assert.equal(reposter.totals.reposts, 1);
  assert.equal(reposter.totals.repostPercentage, 100);
  assert.equal(reposter.mostRepostedUser?.id, "1");
  assert.equal(calculateWrapped({ ...request, userId: "1" }), null);
});

test("query strings only matter for hosts preserving the full URL", () => {
  const rows: Row[] = [
    ["1", "2026-01-01 10:00:00", "https://youtube.com/watch?v=1"],
    ["2", "2026-01-02 10:00:00", "https://youtube.com/watch?v=2#top"],
  ];
  const preserveFullUrlHosts = ["youtube.com"];

  assert.equal(serverWrapped(createRequest(rows)).totals.reposts, 1);
  assert.equal(
    serverWrapped(createRequest(rows, { preserveFullUrlHosts })).totals.reposts,
    0,
  );
});

test("sharing a prefix is not a repost", () => {
  const request = createRequest([
    ["1", "2026-01-01 10:00:00", "https://svt.se/a"],
    ["2", "2026-01-02 10:00:00", "https://svt.se/abc"],
  ]);

  assert.equal(serverWrapped(request).totals.reposts, 0);
});

test("ignored hosts count as links but never as reposts", () => {
  const request = createRequest(
    [
      ["1", "2026-01-01 10:00:00", ARTICLE],
      ["2", "2026-01-02 10:00:00", ARTICLE],
    ],
    { ignoredHosts: ["svt.se"] },
  );
  const server = serverWrapped(request);

  assert.equal(server.totals.links, 2);
  assert.equal(server.totals.reposts, 0);
  assert.equal(server.mostRepostedLink, null);
  assert.deepEqual(server.topReposters, []);
});

test("self reposts are not attributed to others", () => {
  const request = createRequest([
    ["1", "2026-01-01 10:00:00", ARTICLE],
    ["1", "2026-01-02 10:00:00", ARTICLE],
    ["2", "2026-01-03 10:00:00", ARTICLE],
  ]);
  const originalPoster = userWrapped(request, "1");

  assert.equal(originalPoster.totals.reposts, 1);
  assert.equal(originalPoster.mostRepostedUser, null);
  assert.equal(originalPoster.repostedByOthers, 1);
  assert.equal(originalPoster.mostRepostedLink?.count, 1);
  assert.equal(serverWrapped(request).mostRepostedLink?.count, 2);
});

test("streaks continue across month boundaries", () => {
  const request = createRequest([
    ["1", "2026-01-30 10:00:00", "https://svt.se/1"],
    ["1", "2026-01-31 00:00:00", "https://svt.se/2"],
    ["1", "2026-01-31 23:59:59", "https://svt.se/3"],
    ["1", "2026-02-01 10:00:00", "https://svt.se/4"],
    ["1", "2026-02-03 10:00:00", "https://svt.se/5"],
  ]);
  const user = userWrapped(request, "1");

  assert.equal(user.totals.activeDays, 4);
  assert.equal(user.totals.longestStreak, 3);
  assert.deepEqual(user.linksPerMonth.slice(0, 3), [3, 2, 0]);
});

test("ties are stable", () => {
  const request = createRequest([
    // A Tuesday followed by a Monday
    ["2", "2026-01-06 20:00:00", "https://www.b.se/"],
    ["1", "2026-01-12 08:00:00", "https://a.se/"],
  ]);
  const server = serverWrapped(request);

  assert.deepEqual(
    server.topDomains.map(({ domain }) => domain),
    ["a.se", "b.se"],
  );
  assert.equal(server.topLinkers[0]?.id, "1");
  assert.equal(server.favouriteWeekday, 0);
  assert.equal(server.favouriteHour, 8);
});

test("no links gives no stats", () => {
  assert.equal(calculateWrapped(createRequest([])), null);
  assert.equal(calculateWrapped(createRequest([], { userId: "1" })), null);
});

test("titles prefer server records over personal habits", () => {
  const request = createRequest([
    ["1", "2026-01-01 10:00:00", ARTICLE],
    ["1", "2026-01-01 11:00:00", "https://svt.se/b"],
    ["1", "2026-01-01 12:00:00", "https://svt.se/c"],
    ["2", "2026-01-02 02:00:00", ARTICLE],
    ["3", "2026-01-02 03:00:00", "https://svt.se/d"],
  ]);

  assert.equal(userWrapped(request, "1").title, "link_machine");
  assert.equal(userWrapped(request, "2").title, "repost_king");
  assert.equal(userWrapped(request, "3").title, "night_owl");
});

test("malformed links are rejected", () => {
  assert.throws(() => createRequest([["1", "2026-01-01 10:00:00", "nope"]]));
  assert.throws(() => createRequest([["1", "yesterday", ARTICLE]]));
});

test("mock data is a valid request", () => {
  const request = wrappedRequestSchema.parse(createMockRequest());

  assert.ok(serverWrapped(request).totals.reposts > 0);
});
