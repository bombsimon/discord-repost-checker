import { type Post, repostedOtherUserId } from "./posts.ts";
import { mostCommon, percentage, rank } from "./ranking.ts";

export type Title =
  | "repost_king"
  | "link_machine"
  | "original_source"
  | "night_owl"
  | "early_bird"
  | "weekend_warrior"
  | "specialist"
  | "link_enthusiast";

const NIGHT_OWL_PERCENTAGE = 15;
const EARLY_BIRD_PERCENTAGE = 20;
const WEEKEND_PERCENTAGE = 35;
const SPECIALIST_PERCENTAGE = 30;

/** Being the best at something in the server beats personal habits. */
export function pickTitle(
  userId: string,
  posts: Post[],
  serverPosts: Post[],
): Title {
  const reposts = serverPosts.filter((post) => post.originalPosterId !== null);
  const repostedUserIds = serverPosts
    .map(repostedOtherUserId)
    .filter((id) => id !== null);
  const share = (matches: (post: Post) => boolean) =>
    percentage(posts.filter(matches).length, posts.length);

  if (mostCommon(reposts.map((post) => post.userId)) === userId) {
    return "repost_king";
  }

  if (mostCommon(serverPosts.map((post) => post.userId)) === userId) {
    return "link_machine";
  }

  if (mostCommon(repostedUserIds) === userId) {
    return "original_source";
  }

  if (share(({ hour }) => hour >= 23 || hour < 5) >= NIGHT_OWL_PERCENTAGE) {
    return "night_owl";
  }

  if (share(({ hour }) => hour >= 5 && hour < 8) >= EARLY_BIRD_PERCENTAGE) {
    return "early_bird";
  }

  if (share(({ weekday }) => weekday >= 5) >= WEEKEND_PERCENTAGE) {
    return "weekend_warrior";
  }

  const topDomainCount = rank(posts.map((post) => post.domain))[0]?.count ?? 0;

  if (percentage(topDomainCount, posts.length) >= SPECIALIST_PERCENTAGE) {
    return "specialist";
  }

  return "link_enthusiast";
}
