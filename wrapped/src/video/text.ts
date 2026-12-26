import type { Title } from "../stats/title.ts";
import { CONTENT_WIDTH } from "./theme.ts";

export const MONTHS = [
  "januari",
  "februari",
  "mars",
  "april",
  "maj",
  "juni",
  "juli",
  "augusti",
  "september",
  "oktober",
  "november",
  "december",
] as const;

export const WEEKDAYS = [
  "måndag",
  "tisdag",
  "onsdag",
  "torsdag",
  "fredag",
  "lördag",
  "söndag",
] as const;

export const TITLES: Record<Title, { name: string; reason: string }> = {
  repost_king: {
    name: "Repostkungen",
    reason: "Ingen annan repostade lika mycket",
  },
  link_machine: {
    name: "Länkmaskinen",
    reason: "Ingen annan delade lika många länkar",
  },
  original_source: {
    name: "Källan",
    reason: "Det är dina länkar alla andra repostar",
  },
  night_owl: {
    name: "Nattugglan",
    reason: "Du delar länkar när andra sover",
  },
  early_bird: {
    name: "Morgonpigg",
    reason: "Dina länkar kommer före kaffet",
  },
  weekend_warrior: {
    name: "Helgkrigaren",
    reason: "Det är på helgen det händer",
  },
  specialist: {
    name: "Specialisten",
    reason: "Du vet precis vilken sajt du gillar",
  },
  link_enthusiast: {
    name: "Länkentusiasten",
    reason: "Lite av varje, året runt",
  },
};

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("sv-SE");
}

export function pluralize(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

/** Largest font size that fits the longest unbreakable part on one line. */
export function fitFontSize(
  text: string,
  maximum: number,
  width: number = CONTENT_WIDTH,
): number {
  const averageCharacterWidth = 0.6;
  const longestPart = Math.max(
    ...text.split(/\s/).map((part) => part.length),
    1,
  );

  return Math.min(maximum, width / (longestPart * averageCharacterWidth));
}

/** Largest font size that fits a formatted number on one line. */
export function fitNumberFontSize(value: number, maximum: number): number {
  const averageCharacterWidth = 0.48;
  const { length } = formatNumber(value);

  return Math.min(maximum, CONTENT_WIDTH / (length * averageCharacterWidth));
}

export function readableUrl(rawUrl: string): { domain: string; path: string } {
  const url = new URL(rawUrl);
  let path = url.pathname + url.search;

  try {
    path = decodeURI(path);
  } catch {
    // Malformed escapes are fine to show as they are
  }

  return {
    domain: url.hostname.replace(/^www\./, ""),
    path: path === "/" ? "" : path,
  };
}
