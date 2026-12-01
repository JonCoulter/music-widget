# Music widget

An embeddable SVG card for GitHub profile READMEs, powered by ListenBrainz.

## Use it

After deploying the Worker, add this to a profile README:

```md
![Recently played](https://YOUR-WORKER.workers.dev/svg?user=joncoulter)
```

Content modes include `smart`, `now`, `recent`, `history`, `top`, `obsession`, and `list`. Top/list modes accept `range=all`, `7day`, `1month`, `3month`, `6month`, or `12month`.

Other options include `limit` (1-10), `width` (280-900), `theme` (`dark`, `light`, `midnight`), `accent` (six-digit hex), `header=0`, and `art=0`.

Open the Worker root for a small URL configurator.

## Development

```sh
npm install
npm test
npm run typecheck
npm run dev
```

Then visit `/svg?user=joncoulter`. ListenBrainz public recent listens need no token. An optional ListenBrainz token can be set in `.dev.vars` for higher rate limits. The `top` and `list` modes depend on ListenBrainz statistics being available for the account.

## Deploy

```sh
npx wrangler login
npx wrangler secret put LISTENBRAINZ_API_KEY
npm run deploy
```

## Usage metrics

The Worker writes best-effort custom events to the `USAGE_ANALYTICS` Cloudflare Analytics Engine dataset. Each event records:

- `blob1`: `widget_render`
- `blob2`: normalized ListenBrainz username
- `blob3`: content mode
- `blob4`: time range
- `blob5`: `success` or `error`
- `blob6`: `hit` or `miss` for the Worker’s in-memory cache
- `double1`: render latency in milliseconds
- `double2`: number of tracks rendered

Cloudflare’s Worker dashboard provides request, error, and CPU metrics. For custom usage metrics, open the Analytics Engine dataset in the Cloudflare dashboard and run queries such as:

```sql
SELECT
  COUNT(*) AS widget_requests,
  COUNT(DISTINCT blob2) AS unique_accounts,
  SUM(double2) AS tracks_rendered
FROM <DATASET_NAME>
WHERE blob1 = 'widget_render'
  AND timestamp >= NOW() - INTERVAL '30' DAY;
```

The event data is eventually consistent. Edge caching can serve a README image without invoking the Worker, so Analytics Engine counts Worker executions; Cloudflare’s built-in request metrics are the source of truth for total edge requests.

The project is MIT licensed. It is not affiliated with ListenBrainz or MusicBrainz.
