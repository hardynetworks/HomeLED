# HomeLED

Per-LED web control for permanent eave lights. A small Node.js server runs on a
single-board computer (a Radxa ROCK 2A here), renders 40 lighting effects, and
streams every frame to a WLED controller over DDP. Any browser on the home
network, including a Samsung Family Hub fridge, is the remote.

- Trace your roofline on a photo of the house, split it into named groups
- 40 built-in effects (Everyday, Holiday, Motion, Nature, Party), each with three colours, speed and size, per group
- Paint individual LEDs on top of any effect, save the result as a scene
- Scenes and a schedule with sunset/sunrise times and seasonal date ranges
- Live preview of exactly what the lights are showing
- Turns the controller's relay off with the lights, so they draw nothing when off

**Hardware and install guide:** [docs/SETUP.md](docs/SETUP.md)

## How it works

```
browser ──WebSocket──▶ server/index.js ──▶ engine.js (shared/effects.js) ──▶ ddp.js ──UDP 4048──▶ WLED
   ▲                         │
   └──── preview frames ─────┘   state in data/config.json, photo in data/photo.jpg
```

The server owns all state. The page sends small JSON changes (`{type:'fx', zone, fx}`,
`{type:'paint', paint}`, `{type:'groups', groups}` and so on; see `apply()` in
`server/store.js`), the server validates and saves them, and broadcasts the new
state. It also sends binary RGB frames at 20 fps for the preview.

LED numbers follow group order: group 1's LEDs first, then group 2's, matching
the order of outputs in WLED. A group marked *Reversed* has its data entering at
the end of the traced path.

## Development

```
npm install
npm start          # http://localhost:8080
npm test
```

Environment: `PORT` (default 8080), `HOMELED_DATA` (default `./data`).
Without a controller IP set, everything works except sending to the lights.

## Layout

| Path | What |
| --- | --- |
| `server/index.js` | HTTP, WebSocket, render loop, schedule runner |
| `server/store.js` | State, defaults, validation of every change |
| `server/engine.js` | Turns state into one RGB frame |
| `server/ddp.js` | DDP packets over UDP |
| `server/wled.js` | WLED JSON API: power and status |
| `server/schedule.js`, `server/sun.js` | Schedule rules, sunrise/sunset |
| `shared/effects.js` | The 40 effects, used by server and page |
| `public/` | The web app |
| `deploy/` | `install.sh` and the systemd unit |

The app has no login: anyone on your home network can change the lights. Don't
expose port 80 to the internet.
