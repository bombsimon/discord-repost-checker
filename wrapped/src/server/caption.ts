import type { Wrapped } from "../stats/wrapped.ts";
import { TITLES } from "../video/text.ts";

/** The text for the bot to post above the video, formatted for Discord. */
export function createCaption(wrapped: Wrapped): string {
  if (wrapped.kind === "server") {
    return `## Vårt ${wrapped.year} i länkar`;
  }

  return `## <@${wrapped.user.id}> ${wrapped.year} - ${TITLES[wrapped.title].name}`;
}

/** Headers only allow ASCII, so send a JSON string with everything else escaped. */
export function encodeCaption(caption: string): string {
  return JSON.stringify(caption).replace(
    /[^\x20-\x7e]/g,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
