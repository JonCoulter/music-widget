# Music widget

An embeddable, customizable SVG music card for GitHub profiles, powered by ListenBrainz.

## Use it

Open the [widget builder](https://music-widget.joncoulter.workers.dev/) to customize a card and copy the Markdown or HTML snippet.

You can also use the endpoint directly:

```md
![Recently played](https://music-widget.joncoulter.workers.dev/svg?user=joncoulter&v=2)
```

The default card shows listening history. The builder also supports a custom card title. Other modes include now playing, smart mix, weekly favorites, top tracks, themes, profile stats, artwork filtering, timestamps, colors, layout, and light/dark auto mode.

## Develop

```sh
npm install
npm test
npm run typecheck
npm run dev
```

ListenBrainz public data works without credentials. An optional `LISTENBRAINZ_API_KEY` can improve rate limits.

## Deploy

```sh
npx wrangler login
npm run deploy
```

Enable Cloudflare Analytics Engine before deploying if you want custom usage metrics such as renders, unique accounts, latency, and tracks rendered.

The project is MIT licensed and is not affiliated with ListenBrainz or MusicBrainz.

## Credits

The visual direction and many customization ideas were inspired by [JeffreyCA/lastfm-recently-played-readme](https://github.com/JeffreyCA/lastfm-recently-played-readme). Its author and project deserve credit for the excellent reference implementation.
