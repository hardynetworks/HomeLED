# Setting up HomeLED on the ROCK 2A

This guide covers the hardware you have: CETELUMA 300 ft RGB+IC eave lights on
their stock **12 V** power supply, a **GLEDOPTO Elite 4-channel ESP32 WLED
controller**, and a **Radxa ROCK 2A**.

```
Family Hub / phone ──Wi‑Fi──┐
                            ▼
                    ROCK 2A (HomeLED)  ──DDP over your network──▶  Gledopto Elite (WLED)  ──data──▶  eave lights
                    web app, effects,                              level shifter, relay,             12 V supply
                    schedule                                       fuse, 4 outputs
```

The ROCK 2A never connects to the lights directly, so it needs no GPIO wiring,
level shifter or 12 V. It can sit anywhere on your network.

## 1. Wire the Gledopto Elite

Do all wiring with the power supply unplugged.

1. **Power in.** Stock 12 V supply `+` to the Elite's `V+` input and `−` to `GND`.
2. **Each light run.** The light connector should have three wires:
   - `+12V` (often red) to the output's `V+`
   - `DATA` (often green, or the middle pin) to the output's `DATA`
   - `GND` (often white or black) to the output's `GND`

   Cut a matching pigtail rather than the lights' own cable, and check which
   wire is which with the arrows printed on the light strip or a meter before
   you power up. A 4-wire connector means plain RGB, which can't be
   controlled per LED.
3. **Data direction.** Connect to the end of each run where the data *enters*
   (arrows on the lights point away from it).
4. Leave the Elite's fuse in. If it will live outside, put it in a weatherproof
   box with drip loops on the cables.

**Long runs at 12 V:** if the far end of a run shifts toward orange or red on
white, add a second `+12V`/`GND` feed from the supply to the far end (never
connect the data wire there), or split the run across another output.

## 2. Set up WLED on the Gledopto

Open the Gledopto's page in a browser (it starts its own `WLED-AP` Wi‑Fi on
first boot; the password is `wled1234`).

1. **Network:** Settings → WiFi Setup. If you're using the Elite's Ethernet
   port, pick the Gledopto entry under *Ethernet Type* and reboot. Otherwise
   join your home Wi‑Fi.
2. In your router, **reserve a fixed IP** for the Gledopto (and for the
   ROCK 2A). HomeLED talks to the Gledopto by IP.
3. **LEDs:** Settings → LED Preferences.
   - LED type **WS281x**, colour order **GRB** to start (switch to RGB if red
     and green come out swapped).
   - Add one output per run you wired, in the same order you'll list the
     groups in HomeLED, and set each output's **Length** to that run's count.
   - Leave the GPIO pins at the Gledopto defaults.
4. **Realtime:** Settings → Sync Interfaces → *Realtime*: tick **Receive UDP
   realtime**, set timeout to 2500 ms. DDP (port 4048) is then accepted.

### Counting the LEDs on each run

On 12 V lights one chip often drives a whole bulb or three LEDs, so the count
WLED needs is the number of chips, not LEDs. To find it: set the output length
high (say 300), choose a solid colour in WLED, and count the lit bulbs or groups
that change together. Put that number in WLED and in HomeLED.

## 3. Install HomeLED on the ROCK 2A

1. Flash Radxa OS (Debian 12) or Armbian to the ROCK 2A and boot it with
   Ethernet plugged in.
2. Set the time zone so schedules run on local time:
   ```
   sudo timedatectl set-timezone America/Denver
   ```
3. Install:
   ```
   sudo apt-get update && sudo apt-get install -y git
   git clone https://github.com/hardynetworks/HomeLED.git
   cd HomeLED
   sudo ./deploy/install.sh
   ```
   The script installs Node.js, copies the app to `/opt/homeled`, keeps
   settings in `/var/lib/homeled`, and starts it as the `homeled` service on
   port 80.
4. Open `http://<rock-ip>/` from any device at home.

To update later: `cd HomeLED && git pull && sudo ./deploy/install.sh`.

## 4. First run in the app

1. **Setup → Controller:** enter the Gledopto's IP, plus your latitude and
   longitude (for sunset rules), and Save. The status line should say
   *Connected* and compare WLED's LED count with yours.
2. **Setup → photo:** take a photo of the front of the house from the street.
3. **Trace each run** as a group, tapping from the end where the data enters,
   in the same order as the Gledopto outputs. Name it, and enter its chip count.
   If a group animates backwards, tick **Reversed**.
4. Tap a light on the house to see its number; in Paint mode, painting one
   light is the quickest way to check a group lines up with the real roof.

## 5. Family Hub

On the fridge, open the **Internet** (browser) app, go to `http://<rock-ip>/`
and add it to the home screen or bookmarks. The Family Hub may not resolve
`.local` names, which is why a reserved IP is used.

## Troubleshooting

| What you see | Try |
| --- | --- |
| "Controller offline" | Check the IP in Setup, and that the ROCK can reach it: `curl http://<ip>/json/info` |
| Lights show WLED's own effect, not HomeLED's | Realtime receive is off in WLED, or the ROCK isn't sending: `journalctl -u homeled -f` |
| Red and green swapped | Change colour order (GRB ↔ RGB) in WLED |
| Only part of a run lights | Output length in WLED is too short; match it to the chip count |
| Flicker or random colours | Loose data or ground wire; keep the data lead from the Elite to the first light short |
| Schedule fires at the wrong time | Set the ROCK's time zone (step 3.2) |
