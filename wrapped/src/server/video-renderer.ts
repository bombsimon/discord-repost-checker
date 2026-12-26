import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

import type { Wrapped } from "../stats/wrapped.ts";

export interface VideoRenderer {
  /** Changes when the template does, to not serve cached videos with an old look. */
  readonly templateVersion: string;
  render(wrapped: Wrapped): Promise<Buffer>;
}

export class RemotionVideoRenderer implements VideoRenderer {
  readonly templateVersion: string;
  readonly #bundleDirectory: string;

  private constructor(bundleDirectory: string, templateVersion: string) {
    this.#bundleDirectory = bundleDirectory;
    this.templateVersion = templateVersion;
  }

  /** Bundles the template unless there already is a prebuilt one. */
  static async create(
    prebuiltDirectory?: string,
  ): Promise<RemotionVideoRenderer> {
    const directory =
      prebuiltDirectory ??
      (await bundle({
        entryPoint: join(import.meta.dirname, "../video/index.ts"),
      }));
    const script = await readFile(join(directory, "bundle.js"));

    return new RemotionVideoRenderer(
      directory,
      createHash("sha256").update(script).digest("hex"),
    );
  }

  async render(wrapped: Wrapped): Promise<Buffer> {
    const shared = { serveUrl: this.#bundleDirectory, inputProps: wrapped };
    const composition = await selectComposition({
      ...shared,
      id: wrapped.kind === "user" ? "User" : "Server",
    });
    const { buffer } = await renderMedia({
      ...shared,
      composition,
      codec: "h264",
      muted: true,
    });

    if (buffer === null) {
      throw new Error("The renderer did not return a video");
    }

    return buffer;
  }
}
