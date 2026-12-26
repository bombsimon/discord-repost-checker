import type { WrappedRequest } from "./request.ts";

export type Post = {
  userId: string;
  year: number;
  /** Zero based, starting on January. */
  month: number;
  /** Zero based, starting on Monday. */
  weekday: number;
  hour: number;
  /** Days since the Unix epoch. */
  day: number;
  domain: string;
  normalizedUrl: string;
  /** Who first posted the URL, set only when this post is a repost. */
  originalPosterId: string | null;
};

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function normalizeUrl(url: URL, preserveFullUrl: boolean): string {
  if (preserveFullUrl) {
    return url.href;
  }

  const normalized = new URL(url);
  normalized.search = "";
  normalized.hash = "";

  return normalized.href;
}

/**
 * Resolve reposts over all time, so that something first posted in an earlier year still
 * counts as a repost. Links to ignored hosts count as links but never as reposts.
 */
export function resolvePosts(request: WrappedRequest): Post[] {
  const ignoredHosts = new Set(request.ignoredHosts);
  const preserveFullUrlHosts = new Set(request.preserveFullUrlHosts);
  const originalPosterIds = new Map<string, string>();

  return request.links.map(({ url: rawUrl, userId, postedAt }) => {
    const url = new URL(rawUrl);
    const normalizedUrl = normalizeUrl(
      url,
      preserveFullUrlHosts.has(url.hostname),
    );
    let originalPosterId: string | null = null;

    if (!ignoredHosts.has(url.hostname)) {
      originalPosterId = originalPosterIds.get(normalizedUrl) ?? null;

      if (originalPosterId === null) {
        originalPosterIds.set(normalizedUrl, userId);
      }
    }

    // Reading local time as UTC avoids shifts from the time zone of the renderer
    const date = new Date(`${postedAt.replace(" ", "T")}Z`);

    return {
      userId,
      year: date.getUTCFullYear(),
      month: date.getUTCMonth(),
      weekday: (date.getUTCDay() + 6) % 7,
      hour: date.getUTCHours(),
      day: Math.floor(date.getTime() / MILLISECONDS_PER_DAY),
      domain: url.hostname.replace(/^www\./, ""),
      normalizedUrl,
      originalPosterId,
    };
  });
}

/** Who the user reposted, unless they reposted themselves. */
export function repostedOtherUserId(post: Post): string | null {
  return post.originalPosterId === post.userId ? null : post.originalPosterId;
}
