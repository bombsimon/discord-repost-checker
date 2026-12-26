import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { Storage } from "@google-cloud/storage";

export interface VideoCache {
  get(key: string): Promise<Buffer | null>;
  put(key: string, video: Buffer): Promise<void>;
}

export class DiskVideoCache implements VideoCache {
  readonly #directory: string;

  constructor(directory: string) {
    this.#directory = directory;
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      return await readFile(this.#path(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }

      throw error;
    }
  }

  async put(key: string, video: Buffer): Promise<void> {
    const path = this.#path(key);
    const temporaryPath = `${path}.tmp`;

    // Renaming avoids serving a half written file if the process is stopped
    await mkdir(this.#directory, { recursive: true });
    await writeFile(temporaryPath, video);
    await rename(temporaryPath, path);
  }

  #path(key: string): string {
    return join(this.#directory, `${key}.mp4`);
  }
}

export class GoogleCloudStorageVideoCache implements VideoCache {
  readonly #bucket;

  constructor(bucketName: string) {
    this.#bucket = new Storage().bucket(bucketName);
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      const [video] = await this.#bucket.file(`${key}.mp4`).download();

      return video;
    } catch (error) {
      if ((error as { code?: number }).code === 404) {
        return null;
      }

      throw error;
    }
  }

  async put(key: string, video: Buffer): Promise<void> {
    await this.#bucket
      .file(`${key}.mp4`)
      .save(video, { contentType: "video/mp4", resumable: false });
  }
}
