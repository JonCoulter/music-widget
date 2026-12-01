# Music widget

An embeddable SVG card for GitHub profile READMEs, powered by ListenBrainz.

## Use it

After deploying the Worker, add this to a profile README:

```md
![Recently played](https://YOUR-WORKER.workers.dev/svg?user=joncoulter)
```

Options include `limit` (1-10), `width` (280-900), `theme` (`dark`, `light`, `midnight`), `accent` (six-digit hex), `header=0`, and `art=0`.

Open the Worker root for a small URL configurator.

## Development

```sh
npm install
npm test
npm run typecheck
npm run dev
```

Then visit `/svg?user=joncoulter`. ListenBrainz public recent listens need no token. An optional ListenBrainz token can be set in `.dev.vars` for higher rate limits.

## Deploy

```sh
npx wrangler login
npx wrangler secret put LISTENBRAINZ_API_KEY
npm run deploy
```

The project is MIT licensed. It is not affiliated with ListenBrainz or MusicBrainz.
