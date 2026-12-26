import { mkdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    every: { type: "string", default: "55" },
    output: { type: "string", default: "out/stills" },
  },
});

mkdirSync(values.output, { recursive: true });

const serveUrl = await bundle({
  entryPoint: join(import.meta.dirname, "../src/video/index.ts"),
});
const puppeteerInstance = await openBrowser("chrome");

await Promise.all(
  positionals.map(async (path) => {
    const inputProps = JSON.parse(readFileSync(path, "utf8"));
    const shared = { serveUrl, inputProps, puppeteerInstance };
    const composition = await selectComposition({ ...shared, id: "User" });

    for (
      let frame = Number(values.every);
      frame < composition.durationInFrames;
      frame += Number(values.every)
    ) {
      const name = `${basename(path, ".json")}-${String(frame).padStart(4, "0")}`;
      await renderStill({
        ...shared,
        composition,
        frame,
        output: join(values.output, `${name}.png`),
      });
    }
  }),
);

await puppeteerInstance.close({ silent: true });
