# Repost Checker Wrapped

Renders a short "your year in links" video from the links stored by the bot. It's
an HTTP service: the bot posts all its links as JSON and gets an MP4 back. Stats
are calculated here, so the bot only has to read its database.

```
bot (SQLite) -- POST /render, links as JSON --> stats -> cache or Remotion -- MP4 --> bot
```

You need Node 24 or later.

```sh
npm install
cp .env.example .env
```

## Work on the look

```sh
npm run dev
```

This opens Remotion Studio with fake data and live reload. To use real data,
calculate the stats first and pass one of the files:

```sh
npm run stats -- --database ../repost_checker.db
npm run dev -- --props=out/stats/user-<user id>.json
```

## Run the service with real data

```sh
# Terminal 1
npm start

# Terminal 2, for the server and then for a user
npm run video -- --database ../repost_checker.db
npm run video -- --database ../repost_checker.db --user <user id>
```

Videos end up in `out/videos`. The database is opened read-only, and fake data is
used without `--database`. Use `--year` for another year, and `--url` or
`WRAPPED_URL` for another service.

The database only has user IDs. Fetch names and avatars from Discord with the token of
the bot, which saves them to `profiles.json`. They are used from then on:

```sh
DISCORD_TOKEN=<token> npm run profiles
```

The bot does this by itself, so it's only for running locally.

## API

`POST /render` with `Authorization: Bearer <RENDER_TOKEN>`. The body can be
compressed with `Content-Encoding: gzip`. See `src/stats/request.ts` for the format.

| Status | Meaning                                         |
| ------ | ----------------------------------------------- |
| 200    | The video. `X-Cache` says if it was a `hit`     |
| 400    | Invalid body                                    |
| 401    | Wrong token                                     |
| 404    | No links that year, so there is nothing to show |
| 413    | Body is over 5 MB                               |

The `X-Caption` header is a JSON string with the text for the bot to post above the video.

`GET /health` needs no token.

| Variable          | Default     |                                                 |
| ----------------- | ----------- | ----------------------------------------------- |
| `RENDER_TOKEN`    |             | Required, shared with the bot                   |
| `PORT`            | `8080`      |                                                 |
| `CACHE_BUCKET`    |             | Google Cloud Storage bucket for finished videos |
| `CACHE_DIRECTORY` | `out/cache` | Used when there is no bucket                    |

Requests hold everyone's links, so they are never logged or stored. Only finished
videos are cached.

## Run it with the bot

With the service running, start the bot from the root of the repository and write
`@bot my wrapped` or `@bot wrapped`:

```sh
DISCORD_TOKEN=<token> WRAPPED_URL=http://localhost:8080 \
  WRAPPED_TOKEN=local-development cargo run
```

Use the token of a separate test bot, or stop the real one first. Otherwise both will
answer to everything. The bot also saves new links to the local `repost_checker.db`.

## Docker

```sh
docker build -t repost-checker-wrapped .
docker run --rm -p 8080:8080 -e RENDER_TOKEN=local-development repost-checker-wrapped
```

Then use `npm run video` as above.

## Deploy to Cloud Run

Install [gcloud](https://cloud.google.com/sdk/docs/install), and run
`gcloud auth login` and `gcloud config set project <project id>`.

First time only:

```sh
PROJECT=$(gcloud config get-value project)
REGION=europe-north2
BUCKET=repost-checker-wrapped
ACCOUNT=repost-checker-wrapped@$PROJECT.iam.gserviceaccount.com

gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com storage.googleapis.com

gcloud iam service-accounts create repost-checker-wrapped

# Private bucket which only the service can use. Names are shared by all of Google Cloud,
# so pick another one if it is taken
gcloud storage buckets create gs://$BUCKET --location=$REGION \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets add-iam-policy-binding gs://$BUCKET \
  --member=serviceAccount:$ACCOUNT --role=roles/storage.objectUser

openssl rand -hex 32 | tr -d '\n' | \
  gcloud secrets create repost-checker-wrapped-token --data-file=-
gcloud secrets add-iam-policy-binding repost-checker-wrapped-token \
  --member=serviceAccount:$ACCOUNT --role=roles/secretmanager.secretAccessor
```

Deploy, with the same variables set:

```sh
gcloud run deploy repost-checker-wrapped \
  --source . \
  --region $REGION \
  --service-account $ACCOUNT \
  --set-secrets RENDER_TOKEN=repost-checker-wrapped-token:latest \
  --set-env-vars CACHE_BUCKET=$BUCKET \
  --cpu 4 \
  --memory 4Gi \
  --concurrency 1 \
  --min-instances 0 \
  --max-instances 2 \
  --timeout 300 \
  --allow-unauthenticated
```

`--allow-unauthenticated` makes the URL public, but rendering still needs the token.

Try it with real data:

```sh
RENDER_TOKEN=$(gcloud secrets versions access latest --secret=repost-checker-wrapped-token) \
  npm run video -- --database ../repost_checker.db \
  --url $(gcloud run services describe repost-checker-wrapped --region $REGION --format='value(status.url)')
```

Then point the bot to it with the same URL and token:

```sh
WRAPPED_URL=https://<service url>
WRAPPED_TOKEN=<token>
```

## Checks

```sh
npm test
npm run typecheck
npm run format:check
```

`npm run stills -- out/stats/server.json` saves images throughout a video, for a
quick look at every scene.

Remotion is [free for individuals](https://www.remotion.dev/docs/license/pricing.md),
but not for bigger companies.
