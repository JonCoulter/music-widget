# Music widget

An embeddable SVG card for GitHub profile READMEs. It supports recent listens from ListenBrainz and Last.fm, with the provider in `source` tried first and the other provider used as a fallback.

## Use it

After deploying the Worker, add this to a profile README:

```md
![Recently played](https://YOUR-WORKER.workers.dev/svg?user=joncoulter&source=listenbrainz)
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

Then visit `/svg?user=joncoulter&source=listenbrainz`. ListenBrainz public recent listens need no token. To enable the Last.fm fallback, create `.dev.vars` from `.dev.vars.example` and set `LASTFM_API_KEY`.

## Deploy

```sh
npx wrangler login
npx wrangler secret put LASTFM_API_KEY
npm run deploy
```

The project is MIT licensed. It is not affiliated with Last.fm, ListenBrainz, or MusicBrainz.
