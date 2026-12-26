import { registerRoot } from "remotion";

import { Root } from "./Root.tsx";
import { loadFonts } from "./fonts.ts";

loadFonts();
registerRoot(Root);
