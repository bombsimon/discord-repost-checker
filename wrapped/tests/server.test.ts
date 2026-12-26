import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { gzipSync } from "node:zlib";

import { createHttpServer } from "../src/server/http-server.ts";
import { DiskVideoCache } from "../src/server/video-cache.ts";
import type { VideoRenderer } from "../src/server/video-renderer.ts";
import { WrappedService } from "../src/server/wrapped-service.ts";
import { createMockRequest } from "../src/stats/mock-request.ts";
import type { WrappedRequest } from "../src/stats/request.ts";

const TOKEN = "secret";
const USER_ID = "100000000000000001";

class FakeVideoRenderer implements VideoRenderer {
  templateVersion = "1";
  renders = 0;
  shouldFail = false;

  async render(): Promise<Buffer> {
    if (this.shouldFail) {
      throw new Error("Chrome is on strike");
    }

    this.renders += 1;

    return Buffer.from(`video ${this.renders}`);
  }
}

async function startServer(context: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "wrapped-"));
  const renderer = new FakeVideoRenderer();
  const service = new WrappedService(renderer, new DiskVideoCache(directory));
  const server = createHttpServer(service, TOKEN);

  await new Promise<void>((resolve) => server.listen(0, resolve));
  context.after(async () => {
    server.close();
    await rm(directory, { recursive: true });
  });

  const { port } = server.address() as AddressInfo;
  const render = (body: string | Buffer, headers: HeadersInit = {}) =>
    fetch(`http://localhost:${port}/render`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, ...headers },
      body: body as BodyInit,
    });

  return { port, renderer, render };
}

function requestJson(overrides: Partial<WrappedRequest> = {}): string {
  return JSON.stringify({ ...createMockRequest(), ...overrides });
}

test("requires the right token", async (context) => {
  const { render, renderer } = await startServer(context);

  for (const authorization of ["", "Bearer wrong", TOKEN]) {
    const response = await render(requestJson(), {
      Authorization: authorization,
    });
    assert.equal(response.status, 401);
  }

  assert.equal(renderer.renders, 0);
});

test("rejections reach clients that are still uploading", async (context) => {
  const { render } = await startServer(context);
  const body = Buffer.alloc(20 * 1024 * 1024);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal((await render(body)).status, 413);
    assert.equal((await render(body, { Authorization: "" })).status, 401);
  }
});

test("health check needs no token", async (context) => {
  const { port } = await startServer(context);

  assert.equal((await fetch(`http://localhost:${port}/health`)).status, 200);
});

test("the same stats are only rendered once", async (context) => {
  const { render, renderer } = await startServer(context);
  const responses = await Promise.all([
    render(requestJson()),
    render(gzipSync(requestJson()), { "Content-Encoding": "gzip" }),
  ]);
  const videos = await Promise.all(responses.map((each) => each.text()));

  assert.deepEqual(videos, ["video 1", "video 1"]);
  assert.deepEqual(
    responses.map((each) => each.headers.get("X-Cache")).sort(),
    ["hit", "miss"],
  );
  assert.equal(responses[0]?.headers.get("Content-Type"), "video/mp4");
  assert.equal(renderer.renders, 1);
});

test("links that don't affect the stats keep the cached video", async (context) => {
  const { render } = await startServer(context);
  const { links } = createMockRequest();
  const newLink = {
    url: "https://example.com/new",
    userId: "2",
    postedAt: "2026-12-31 23:59:59",
  };

  await render(requestJson({ userId: USER_ID }));
  const response = await render(
    requestJson({ userId: USER_ID, links: [...links, newLink] }),
  );

  assert.equal(response.headers.get("X-Cache"), "hit");
});

test("a caption for the message follows the video", async (context) => {
  const { render } = await startServer(context);
  const captionFor = async (userId: string | null) => {
    const response = await render(requestJson({ userId }));

    return JSON.parse(response.headers.get("X-Caption") ?? "");
  };

  assert.match(
    await captionFor(USER_ID),
    /^## <@100000000000000001> 2026 - \p{L}+$/u,
  );
  assert.equal(await captionFor(null), "## Vårt 2026 i länkar");
});

test("a new template renders the video again", async (context) => {
  const { render, renderer } = await startServer(context);

  await render(requestJson());
  renderer.templateVersion = "2";

  assert.equal((await render(requestJson())).headers.get("X-Cache"), "miss");
});

test("a failed render does not block the next one", async (context) => {
  const { render, renderer } = await startServer(context);

  renderer.shouldFail = true;
  assert.equal((await render(requestJson())).status, 500);

  renderer.shouldFail = false;
  assert.equal((await render(requestJson())).status, 200);
});

test("users without links have no video", async (context) => {
  const { render } = await startServer(context);

  assert.equal((await render(requestJson({ userId: "nobody" }))).status, 404);
});

test("rejects bodies that are invalid or too large", async (context) => {
  const { render } = await startServer(context);

  assert.equal((await render("{")).status, 400);
  assert.equal((await render("{}")).status, 400);
  assert.equal((await render(Buffer.alloc(6 * 1024 * 1024))).status, 413);
});

test("only allows avatars from Discord", async (context) => {
  const { render } = await startServer(context);
  const renderWithAvatar = (avatarUrl: string) =>
    render(
      requestJson({ profiles: { [USER_ID]: { displayName: "A", avatarUrl } } }),
    );

  for (const avatarUrl of [
    "http://metadata.google.internal/",
    "https://cdn.discordapp.com.example.com/a.png",
    "https://cdn.discordapp.com@example.com/a.png",
    "http://cdn.discordapp.com/a.png",
  ]) {
    assert.equal((await renderWithAvatar(avatarUrl)).status, 400, avatarUrl);
  }

  const response = await renderWithAvatar("https://cdn.discordapp.com/a.png");
  assert.equal(response.status, 200);
});
