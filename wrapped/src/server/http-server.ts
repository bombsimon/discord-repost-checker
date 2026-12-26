import { createHash, timingSafeEqual } from "node:crypto";
import {
  type IncomingMessage,
  type Server,
  type ServerResponse,
  createServer,
} from "node:http";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";

import { wrappedRequestSchema } from "../stats/request.ts";
import { encodeCaption } from "./caption.ts";
import type { WrappedService } from "./wrapped-service.ts";

const MAXIMUM_BODY_BYTES = 5 * 1024 * 1024;
const MAXIMUM_JSON_BYTES = 20 * 1024 * 1024;

const decompress = promisify(gunzip);

class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Comparing hashes gives both sides the same length, which is needed for constant time. */
function isAuthorized(request: IncomingMessage, token: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();

  return timingSafeEqual(
    hash(request.headers.authorization ?? ""),
    hash(`Bearer ${token}`),
  );
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;

  // Closing the connection during an upload could drop the response, so leave it open
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;

    if (size > MAXIMUM_BODY_BYTES) {
      throw new HttpError(413, "Request is too large");
    }

    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks);

  try {
    const json =
      request.headers["content-encoding"] === "gzip"
        ? await decompress(body, { maxOutputLength: MAXIMUM_JSON_BYTES })
        : body;

    return JSON.parse(json.toString("utf8"));
  } catch {
    throw new HttpError(400, "Body is not valid JSON");
  }
}

function sendJson(response: ServerResponse, status: number, body: object) {
  response
    .writeHead(status, { "Content-Type": "application/json" })
    .end(JSON.stringify(body));
}

async function handleRender(
  request: IncomingMessage,
  response: ServerResponse,
  service: WrappedService,
): Promise<void> {
  const parsed = wrappedRequestSchema.safeParse(await readJson(request));

  if (!parsed.success) {
    // Only paths and codes, to keep the links out of logs and responses
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")} (${issue.code})`);

    throw new HttpError(400, `Invalid request: ${issues.join(", ")}`);
  }

  const startedAt = performance.now();
  const result = await service.createVideo(parsed.data);

  if (result === null) {
    throw new HttpError(404, "No links to summarize");
  }

  const { video, caption, isCached } = result;
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);

  console.log(
    `Video: ${video.length} bytes in ${seconds}s, cached=${isCached}`,
  );
  response
    .writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": video.length,
      "X-Caption": encodeCaption(caption),
      "X-Cache": isCached ? "hit" : "miss",
    })
    .end(video);
}

export function createHttpServer(
  service: WrappedService,
  token: string,
): Server {
  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    if (request.method === "GET" && request.url === "/health") {
      sendJson(response, 200, { status: "ok" });
      return;
    }

    if (request.method !== "POST" || request.url !== "/render") {
      throw new HttpError(404, "Not found");
    }

    if (!isAuthorized(request, token)) {
      throw new HttpError(401, "Invalid token");
    }

    await handleRender(request, response, service);
  };

  return createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      if (error instanceof HttpError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }

      console.error("Failed to handle request:", error);
      sendJson(response, 500, { error: "Failed to create video" });
    });
  });
}
