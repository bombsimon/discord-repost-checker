import { type Post, repostedOtherUserId, resolvePosts } from "./posts.ts";
import { mostCommon, percentage, rank } from "./ranking.ts";
import type { Profile, WrappedRequest } from "./request.ts";
import { pickTitle, type Title } from "./title.ts";

export type UserCount = { id: string; displayName: string; count: number };
export type DomainCount = { domain: string; count: number };
export type LinkCount = { url: string; count: number };

type Summary = {
  year: number;
  totals: {
    links: number;
    activeDays: number;
    longestStreak: number;
    reposts: number;
    repostPercentage: number;
  };
  topDomains: DomainCount[];
  linksPerMonth: number[];
  /** Zero based, starting on Monday. */
  favouriteWeekday: number;
  favouriteHour: number;
};

export type UserWrapped = Summary & {
  kind: "user";
  user: Profile & { id: string };
  /** The link first posted by this user that others reposted the most. */
  mostRepostedLink: LinkCount | null;
  repostedByOthers: number;
  mostRepostedUser: UserCount | null;
  title: Title;
};

export type ServerWrapped = Summary & {
  kind: "server";
  activeUsers: number;
  mostRepostedLink: LinkCount | null;
  topLinkers: UserCount[];
  topReposters: UserCount[];
};

export type Wrapped = UserWrapped | ServerWrapped;

const TOP_LIST_SIZE = 5;

function longestStreak(activeDays: Set<number>): number {
  let longest = 0;

  for (const day of activeDays) {
    if (activeDays.has(day - 1)) {
      continue;
    }

    let length = 1;

    while (activeDays.has(day + length)) {
      length += 1;
    }

    longest = Math.max(longest, length);
  }

  return longest;
}

function summarize(year: number, posts: Post[]): Summary {
  const activeDays = new Set(posts.map((post) => post.day));
  const reposts = posts.filter((post) => post.originalPosterId !== null).length;
  const linksPerMonth = Array.from(
    { length: 12 },
    (_, month) => posts.filter((post) => post.month === month).length,
  );

  return {
    year,
    totals: {
      links: posts.length,
      activeDays: activeDays.size,
      longestStreak: longestStreak(activeDays),
      reposts,
      repostPercentage: percentage(reposts, posts.length),
    },
    topDomains: rank(posts.map((post) => post.domain))
      .slice(0, TOP_LIST_SIZE)
      .map(({ value, count }) => ({ domain: value, count })),
    linksPerMonth,
    favouriteWeekday: mostCommon(posts.map((post) => post.weekday)) ?? 0,
    favouriteHour: mostCommon(posts.map((post) => post.hour)) ?? 0,
  };
}

function mostCommonLink(posts: Post[]): LinkCount | null {
  const top = rank(posts.map((post) => post.normalizedUrl))[0];

  return top ? { url: top.value, count: top.count } : null;
}

/** Calculate the stats for a video, or null if there were no links during the year. */
export function calculateWrapped(request: WrappedRequest): Wrapped | null {
  const { year, userId, profiles } = request;
  const serverPosts = resolvePosts(request).filter(
    (post) => post.year === year,
  );
  const profileFor = (id: string): Profile =>
    profiles[id] ?? {
      displayName: `Användare ${id.slice(-4)}`,
      avatarUrl: null,
    };
  const rankUsers = (ids: string[]): UserCount[] =>
    rank(ids)
      .slice(0, TOP_LIST_SIZE)
      .map(({ value, count }) => ({
        id: value,
        displayName: profileFor(value).displayName,
        count,
      }));

  if (userId === null) {
    if (serverPosts.length === 0) {
      return null;
    }

    const reposts = serverPosts.filter(
      (post) => post.originalPosterId !== null,
    );

    return {
      kind: "server",
      ...summarize(year, serverPosts),
      activeUsers: new Set(serverPosts.map((post) => post.userId)).size,
      mostRepostedLink: mostCommonLink(reposts),
      topLinkers: rankUsers(serverPosts.map((post) => post.userId)),
      topReposters: rankUsers(reposts.map((post) => post.userId)),
    };
  }

  const posts = serverPosts.filter((post) => post.userId === userId);

  if (posts.length === 0) {
    return null;
  }

  const repostsOfUser = serverPosts.filter(
    (post) => repostedOtherUserId(post) === userId,
  );
  const repostedUserIds = posts
    .map(repostedOtherUserId)
    .filter((id) => id !== null);

  return {
    kind: "user",
    ...summarize(year, posts),
    user: { id: userId, ...profileFor(userId) },
    mostRepostedLink: mostCommonLink(repostsOfUser),
    repostedByOthers: repostsOfUser.length,
    mostRepostedUser: rankUsers(repostedUserIds)[0] ?? null,
    title: pickTitle(userId, posts, serverPosts),
  };
}
