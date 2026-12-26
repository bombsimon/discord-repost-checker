import type { Link, WrappedRequest } from "./request.ts";

const YEAR = 2026;
const LINK_COUNT = 1500;
const DAYS_OF_HISTORY = 500;
const MILLISECONDS_PER_MINUTE = 60 * 1000;
const USERS = [
  ["100000000000000001", "Åsa Exempelsson"],
  ["100000000000000002", "Bertil 🦆"],
  ["100000000000000003", "xX_Cesar_Xx"],
  ["100000000000000004", "Doris"],
  ["100000000000000005", "Ett Väldigt Långt Namn På Trettiotvå"],
] as const;
const HOSTS = [
  "www.svt.se",
  "www.youtube.com",
  "www.aftonbladet.se",
  "github.com",
  "www.reddit.com",
  "en.wikipedia.org",
  "omni.se",
  "a-surprisingly-long-subdomain.example.com",
] as const;

/** Mulberry32, since the built-in random generator can't be seeded. */
function createRandom(seed: number): (limit: number) => number {
  let state = seed;

  return (limit) => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

    return ((value ^ (value >>> 14)) >>> 0) % limit;
  };
}

/** Deterministic fake data, for developing without a copy of the real database. */
export function createMockRequest(): WrappedRequest {
  const random = createRandom(42);
  // Lower values are more likely, which gives lists a clear ranking
  const skewedRandom = (limit: number) =>
    Math.min(random(limit), random(limit));
  const endOfYear = Date.UTC(YEAR + 1, 0, 1);

  const links = Array.from({ length: LINK_COUNT }, (): Link => {
    const [userId] = USERS[skewedRandom(USERS.length)]!;
    const host = HOSTS[skewedRandom(HOSTS.length)]!;
    const article = skewedRandom(1200);
    const path =
      host === "www.youtube.com" ? `watch?v=${article}` : `artikel/${article}`;
    const minutesAgo = 1 + random(DAYS_OF_HISTORY * 24 * 60);
    const postedAt = new Date(endOfYear - minutesAgo * MILLISECONDS_PER_MINUTE);

    return {
      url: `https://${host}/${path}`,
      userId,
      postedAt: postedAt.toISOString().slice(0, 19).replace("T", " "),
    };
  });

  return {
    schemaVersion: 1,
    year: YEAR,
    userId: null,
    profiles: Object.fromEntries(
      USERS.map(([id, displayName]) => [id, { displayName, avatarUrl: null }]),
    ),
    ignoredHosts: [],
    preserveFullUrlHosts: ["www.youtube.com"],
    links: links.sort((left, right) =>
      left.postedAt.localeCompare(right.postedAt),
    ),
  };
}
