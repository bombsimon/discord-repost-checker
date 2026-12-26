import { createHttpServer } from "./http-server.ts";
import { DiskVideoCache, GoogleCloudStorageVideoCache } from "./video-cache.ts";
import { RemotionVideoRenderer } from "./video-renderer.ts";
import { WrappedService } from "./wrapped-service.ts";

const {
  RENDER_TOKEN,
  PORT = "8080",
  CACHE_BUCKET,
  CACHE_DIRECTORY = "out/cache",
  BUNDLE_DIRECTORY,
} = process.env;

if (!RENDER_TOKEN) {
  throw new Error("RENDER_TOKEN must be set");
}

const cache = CACHE_BUCKET
  ? new GoogleCloudStorageVideoCache(CACHE_BUCKET)
  : new DiskVideoCache(CACHE_DIRECTORY);
const renderer = await RemotionVideoRenderer.create(BUNDLE_DIRECTORY);
const server = createHttpServer(
  new WrappedService(renderer, cache),
  RENDER_TOKEN,
);

server.listen(Number(PORT), () => {
  console.log(`Listening on http://localhost:${PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => process.exit(0));
}
