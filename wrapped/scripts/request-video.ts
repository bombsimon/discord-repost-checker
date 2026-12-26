import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";

import { INPUT_OPTIONS, createRequest } from "./request-input.ts";

const { values } = parseArgs({
  options: {
    ...INPUT_OPTIONS,
    user: { type: "string" },
    url: {
      type: "string",
      default: process.env.WRAPPED_URL ?? "http://localhost:8080",
    },
    output: { type: "string" },
  },
});

const token = process.env.RENDER_TOKEN;

if (!token) {
  throw new Error("RENDER_TOKEN must be set");
}

const request = { ...createRequest(values), userId: values.user ?? null };
const name = values.user ? `user-${values.user}` : "server";
const output = values.output ?? `out/videos/${name}.mp4`;
const startedAt = performance.now();

const response = await fetch(new URL("/render", values.url), {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "Content-Encoding": "gzip",
  },
  body: gzipSync(JSON.stringify(request)),
});

if (!response.ok) {
  throw new Error(`${response.status}: ${await response.text()}`);
}

const video = Buffer.from(await response.arrayBuffer());
const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, video);
console.log(JSON.parse(response.headers.get("X-Caption") ?? "null"));
console.log(
  `${output}: ${(video.length / 1e6).toFixed(1)} MB in ${seconds}s, cache ${response.headers.get("X-Cache")}`,
);
