# BetterSkribbl

A free, open source drawing and guessing game for the browser. One player draws, everyone else guesses.

**Play it at [betterskribbl.com](https://www.betterskribbl.com/).** New here? See [how to play](https://www.betterskribbl.com/how-to-play), [private rooms](https://www.betterskribbl.com/private-rooms) and the [word lists to copy](https://www.betterskribbl.com/custom-words).

- **Rooms that stay.** The server keeps your seat, score and drawing. Switch apps, lose signal, refresh or close the tab: open the link and you are back. An invite link only ever opens its own room.
- **Quick guessing.** Start typing anywhere, press Enter, type again. On phones the drawing, the blanks and the guess box stay on screen above the keyboard.
- **The same drawing for everyone.** Strokes arrive as they are drawn, and every device computes the same pixels.
- Public and private rooms, custom words, hints, three game modes, 29 languages, pen pressure, your own hotkeys, vote to kick, mute and report.
- **Undo and redo**, straight lines with Shift, and a gallery to save every drawing of the game.
- **Hosts stay in control.** Skip a turn, end the game, hand the room to someone else. Your settings and words are there again for the next room.
- **Fair public games.** A drawer who draws nothing is skipped, kick votes expire, guessing scripts are slowed down, swear words are hidden unless you want them. No ads.
- Works from a 320 px phone to an ultrawide screen, upright or sideways.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run build
npm start            # http://localhost:3100
```

That runs without a database. To let rooms survive a restart, add Postgres:

```sh
docker run -d --name betterskribbl-db -e POSTGRES_PASSWORD=dev -p 127.0.0.1:55499:5432 postgres:17-alpine
export DATABASE_URL=postgres://postgres:dev@127.0.0.1:55499/postgres
npm run migrate
npm start
```

`npm run dev` starts the server and a live-reloading page on http://localhost:5173.

## How it works

```
browser  <— WebSocket —>  Node server (rooms in memory)  — every 3 s —>  Postgres
```

- **The server decides everything.** Browsers send what the player did; `server/room.ts` holds the rules. The word is only sent to players who may see it.
- **Drawing never waits for the database.** Strokes go from one browser through memory to the others in batches of about 30 ms.
- **Reconnecting is one message.** Every (re)connect gets the full state. Strokes and messages made offline are numbered, sent again and applied once.
- **One server owns a room.** The `rooms` row carries a short lease, so two servers never run two copies of one room during a deploy.

| Folder | What is in it |
| --- | --- |
| `shared/protocol.ts` | Every message between browser and server |
| `server/` | Rooms, rules, connections, database |
| `web/` | The pages. `raster.ts` paints, `net.ts` stays connected |
| `seo.ts` | What search engines and link previews read |
| `migrations/` | The database |

## Put it online

1. Create a Supabase project, or any Postgres 15+. Run `DATABASE_URL=… npm run migrate` once, and again after an update that adds a migration.
2. Run the `Dockerfile` on any host that supports WebSockets, with `DATABASE_URL` set. Health check: `/api/health`.
3. Run **one instance**. Rooms live in its memory, and players in one room must reach the same instance. The host must send SIGTERM and wait about 10 seconds, so rooms are handed over. One process carried 300 full rooms (2,400 players, every drawer drawing) at under half a processor core on a laptop.

**On Vercel** everything works from this repo with only `DATABASE_URL` set (Supabase: Connect > Transaction pooler). Vercel spreads players over several servers, so a browser knocks again until it reaches the one that has its room, and after a few seconds the server that answers takes the room over. Connections are renewed every few minutes. For real traffic one always-on server is faster and cheaper: keep the website on Vercel, set `VITE_GAME_SERVER=https://your-game-server` there and `ALLOWED_ORIGINS=https://your-website` on the game server.

`deploy/start.sh` does exactly that on one Google Cloud machine: it builds this repo, runs it behind Caddy with a certificate, and hands rooms over on every update.

## Pages and search engines

Every `web/*.html` is a page of the website. The game is `index.html`, a room is `room.html`, and any other file is a page to read: give it a title, a description and its text. While building, `seo.ts` adds the menu, the preview for shared links and the facts search engines read, and writes `sitemap.xml`, `robots.txt` and `llms.txt`. The build stops when a title is too long or a link leads nowhere. Rooms stay out of search results.

Hosting your own? Set `SITE_URL=https://your-website` where the website is built, so search engines keep your address and not ours. `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` add the proof of ownership that Google Search Console and Bing Webmaster Tools ask for.

Words can be added or switched off in the `words` table. Normal English games use `server/words/english.ts`: things most people can picture. Ideas, feelings and sayings are in `server/words/hard.ts` and only come up at the "Hard" level. Player reports arrive in `reports`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems as described in [SECURITY.md](SECURITY.md).

MIT licensed. An independent project, not affiliated with skribbl.io.
