import "@fontsource/bricolage-grotesque/latin-500.css";
import "@fontsource/bricolage-grotesque/latin-800.css";
import "@fontsource/bricolage-grotesque/latin-ext-500.css";
import "@fontsource/bricolage-grotesque/latin-ext-800.css";
import "@fontsource/noto-color-emoji/emoji.css";
import { cancelRender, continueRender, delayRender } from "remotion";

export const FONT_FAMILY =
  '"Bricolage Grotesque", "Noto Color Emoji", sans-serif';

/** Hold back rendering until fonts are ready, or early frames use a fallback font. */
export function loadFonts(): void {
  const handle = delayRender("Loading fonts");

  Promise.all([
    document.fonts.load('500 1em "Bricolage Grotesque"', "aåőž"),
    document.fonts.load('800 1em "Bricolage Grotesque"', "aåőž"),
    document.fonts.load('1em "Noto Color Emoji"', "🦆"),
  ])
    .then(() => continueRender(handle))
    .catch(cancelRender);
}
