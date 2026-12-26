import { createHash } from "node:crypto";

import type { WrappedRequest } from "../stats/request.ts";
import { calculateWrapped } from "../stats/wrapped.ts";
import { createCaption } from "./caption.ts";
import type { VideoCache } from "./video-cache.ts";
import type { VideoRenderer } from "./video-renderer.ts";

export type WrappedVideoResult = {
  video: Buffer;
  caption: string;
  isCached: boolean;
};

export class WrappedService {
  readonly #renderer: VideoRenderer;
  readonly #cache: VideoCache;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(renderer: VideoRenderer, cache: VideoCache) {
    this.#renderer = renderer;
    this.#cache = cache;
  }

  /**
   * Get the video for a request, or null if there is nothing to show. Handles one video at a
   * time since a render uses all available CPU.
   */
  createVideo(request: WrappedRequest): Promise<WrappedVideoResult | null> {
    const result = this.#queue.then(() => this.#createVideo(request));
    this.#queue = result.catch(() => undefined);

    return result;
  }

  async #createVideo(
    request: WrappedRequest,
  ): Promise<WrappedVideoResult | null> {
    const wrapped = calculateWrapped(request);

    if (wrapped === null) {
      return null;
    }

    const caption = createCaption(wrapped);
    // Based on the stats and not the request, which changes as soon as anyone posts a link
    const key = createHash("sha256")
      .update(this.#renderer.templateVersion)
      .update(JSON.stringify(wrapped))
      .digest("hex");
    const cachedVideo = await this.#cache.get(key).catch((error: unknown) => {
      console.error("Failed to read from cache:", error);
      return null;
    });

    if (cachedVideo !== null) {
      return { video: cachedVideo, caption, isCached: true };
    }

    const video = await this.#renderer.render(wrapped);

    await this.#cache.put(key, video).catch((error: unknown) => {
      console.error("Failed to write to cache:", error);
    });

    return { video, caption, isCached: false };
  }
}
