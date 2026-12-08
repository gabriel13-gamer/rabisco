# Rabisco

A shared whiteboard: one infinite canvas, your friends, at the same time. Pick a name,
get an ID, add friends by their ID, then draw together.

- `server.js` — zero-dependency Node server (static files + JSON API + `data.json` store)
- `public/index.html` — the whole web app in one file
- `app/` — native Android/iOS shell (Capacitor) that ships the same app as a real
  installable app, not a browser bookmark

## Run the server

```bash
node server.js            # http://localhost:8000
PORT=3000 node server.js  # custom port (hosting platforms set this for you)
DATA_FILE=/data/data.json # custom store path (containers)
```

The web app reads `__PORT_8000__` only as a placeholder; the server strips it, so the
browser talks to the same origin it was loaded from.

### Hosting

The native app needs one public HTTPS address — that is what makes "draw with friends"
work across phones. It is set **once**, at build time, so nobody types a server address
in the app:

```bash
cd app
RABISCO_SERVER=https://your-service.onrender.com npm run sync   # bakes the URL into www/env.js
```

`render.yaml` deploys the server + web app on Render's free plan (New > Blueprint, or a
manual Web Service with `node server.js`). Any Node host works: Railway, Fly, a VPS, or
`docker build -t rabisco . && docker run -p 8000:8000 -v rabisco-data:/data rabisco`.

Free tiers are fine for trying it, but they sleep when idle (first request is slow) and
their disk is ephemeral — `data.json` can be wiped on restart, taking the boards with it.
A paid instance with a disk, or a small VPS, keeps the drawings.

> The native app calls the API cross-origin, so `server.js` sends CORS headers
> (`Access-Control-Allow-Origin: *`, `x-visitor-id`, `OPTIONS`). If you run an older
> copy of the server, the app will connect but its requests will be blocked.

## Native app

See [`app/README.md`](app/README.md) for building the APK / iOS app, the server setup
screen, and the signing key notes.

```bash
cd app
npm install
npm run sync          # rebuilds www/ from ../public and syncs android + ios
```
