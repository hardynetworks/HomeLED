# HomeLED

Per-LED web control for permanent eave lights. A small Node.js server runs on a
single-board computer (a Radxa ROCK 2A on Armbian here), renders 40 lighting effects, and
streams every frame to a WLED controller over DDP. Any browser on the home
network, including a Samsung Family Hub fridge, is the remote.

- Trace your roofline on a photo of the house as named eaves, each assigned to a controller output (CH1 to CH4) with its bulb count
- Sends each output's length to WLED with one tap
- 40 built-in effects (Everyday, Holiday, Motion, Nature, Party), each with three colours, speed and size, per group
- Paint individual LEDs on top of any effect, save the result as a scene
- Scenes and a schedule with sunset/sunrise times and seasonal date ranges
- Live preview of exactly what the lights are showing
- Turns the controller's relay off with the lights, so they draw nothing when off

## Install

On the ROCK 2A (Armbian, Debian or Ubuntu):

```
curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash
```

Add `-s -- --port 8080` after `bash` to choose the web port (default 80). Run it
again to update. `--help` lists the other options.

**Hardware and full setup guide:** [docs/SETUP.md](docs/SETUP.md)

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

LED numbers follow WLED's output order (`shared/layout.js`): CH1's eaves first,
then CH2's, and so on, with eaves on the same output chained in list order. A group marked *Reversed* has its data entering at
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
| `server/wled.js` | WLED JSON API: power, status, writing output lengths |
| `shared/layout.js` | Maps eaves to controller outputs and LED numbers |
| `server/schedule.js`, `server/sun.js` | Schedule rules, sunrise/sunset |
| `shared/effects.js` | The 40 effects, used by server and page |
| `public/` | The web app |
| `install.sh` | One-command installer, updater and uninstaller |

The app has no login: anyone on your home network can change the lights. Don't
expose port 80 to the internet.
