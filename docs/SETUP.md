# Setting up HomeLED on the ROCK 2A

This guide covers the hardware you have: CETELUMA 300 ft RGB+IC eave lights on
their stock **12 V** power supply, a **GLEDOPTO Elite 4-channel ESP32 WLED
controller** on Ethernet, and a **Radxa ROCK 2A** running **Armbian Minimal**,
also on Ethernet.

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
2. **Each light run** goes to one of the four outputs, **CH1 to CH4**. You can
   put one eave on each output, or chain more than one eave on an output. The
   light connector should have three wires:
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
   - Set up **all four outputs** (CH1 to CH4) with the Gledopto's default GPIO
     pins, even ones you aren't using yet. Lengths don't matter here: HomeLED
     sets them for you (step 4).
4. **Realtime:** Settings → Sync Interfaces → *Realtime*: tick **Receive UDP
   realtime**, set timeout to 2500 ms. DDP (port 4048) is then accepted.
5. **Check colours:** in HomeLED, Setup → **Colour test**. Red, Green, Blue and
   White should each match the bulbs. Fix the colour order in WLED if not.

### Bulbs and chips

In HomeLED you enter the number of **bulbs** on each run. On most permanent
eave lights every bulb has its own chip, so leave *Bulbs per chip* at 1. If
bulbs light up in pairs or threes in WLED's own effects, set *Bulbs per chip*
to 2 or 3 and HomeLED works out the pixel count.

## 3. Install HomeLED on the ROCK 2A

1. Flash **Armbian 26.11 Minimal** for the ROCK 2A to the microSD card or
   eMMC, plug in Ethernet and boot. Log in over SSH (`ssh root@<rock-ip>`;
   find the IP in your router) and finish Armbian's first-boot prompts
   (root password, user account).
2. Set the time zone so schedules run on local time:
   ```
   sudo timedatectl set-timezone America/Denver
   ```
   Reserve the ROCK's IP in your router too, so the Family Hub bookmark keeps
   working.
3. Install everything (Node.js, git, the app and its service) with one command:
   ```
   curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash
   ```
   It asks which **web port** to use (press Enter for 80). To pick it without
   being asked, add `-s -- --port 8080` after `bash`:
   ```
   curl -fsSL https://raw.githubusercontent.com/hardynetworks/HomeLED/main/install.sh | sudo bash -s -- --port 8080
   ```
   The app goes in `/opt/homeled`, settings and the house photo in
   `/var/lib/homeled`, and the port in `/etc/default/homeled`. It starts on
   boot as the `homeled` service.
4. Open `http://<rock-ip>/` from any device at home (or
   `http://<rock-ip>:<port>/` if you chose a port other than 80).

**Update:** run the same command again. It pulls the latest app and keeps your
settings, photo and port.
**Change the port:** run it again with `--port N`.
**Uninstall:** add `-s -- --uninstall` (or `--uninstall --purge` to also delete
settings).

## 4. First run in the app

1. **Setup → Controller:** enter the Gledopto's IP, plus your latitude and
   longitude (for sunset rules), and Save. The status line should say
   *Connected* and compare WLED's LED count with yours.
2. **Setup → photo:** take a photo of the front of the house from the street.
3. **Trace each eave**, tapping from the end where the data enters. Name it,
   pick its **Gledopto output** (CH1 to CH4), and enter **Bulbs in run**. If
   two eaves share an output, list the one nearest the controller first (use
   ↑ to reorder). If an eave animates backwards, tick **Reversed**.
4. Under **Gledopto outputs**, check the summary, then tap **Send output
   lengths to WLED**. HomeLED writes each output's start and length into WLED
   and restarts it. Do this again whenever you change outputs or bulb counts.
5. Tap a light on the house to see its number; in Paint mode, painting one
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
| Colours tinted (red looks pink, white looks blue) | Update HomeLED (run the installer again): it now applies colour correction. Then use **Setup → Colour test**. If pure Red still isn't red, see the next rows |
| Red and green swapped in the colour test | WLED → LED Preferences → Color Order: switch GRB ↔ RGB, Save |
| Colour test Red lights pink or white, or bulbs alternate colours | WLED's LED type is set to an RGBW type (SK6812/RGBW). Choose **WS281x** (RGB), Save |
| Only part of a run lights | Bulb count too low, or lengths not sent: fix the count and tap **Send output lengths to WLED** |
| Wrong eave lights up | The eave's output in HomeLED doesn't match the CH it's wired to |
| "WLED sync failed" | Make sure all four outputs exist in WLED's LED Preferences |
| Flicker, flashing or random colours (often after lengthening the cable to the lights) | The data signal is degrading on the cable. See *Long data cables* below |
| Schedule fires at the wrong time | Set the ROCK's time zone (step 3.2) |

## Long data cables

The data signal from the Gledopto is fast and fragile. Over more than a few feet
of extra cable it picks up ringing and noise, and the lights flash or show random
colours, usually in time with the frame rate. In order of what to try:

1. **Run ground right next to data.** The extension must carry the Gledopto's
   own `GND` alongside `DATA` in the same cable, joined to the lights' ground.
   Ground only via the power supply isn't enough over a long run.
2. **Use twisted pair.** Best is a Cat5/Cat6 cable with `DATA` on one wire of a
   pair and `GND` on its partner. Keep 12 V power on separate, heavier wire
   (16 AWG or thicker); don't run the LED current through network cable.
3. **Add a 220 to 470 ohm resistor** in the data line, at the Gledopto end.
4. **Add a "null pixel":** put one spare bulb right at the Gledopto, then the
   long cable. It regenerates a clean signal for the rest of the run. In WLED →
   LED Preferences, set **Skip first LEDs** to 1 on that output.
5. **Check every joint** on the extension: a loose or corroded data connection
   outdoors causes the same symptom.
6. Lower the frame rate in Setup (20 to 30 fps is plenty) while you fix the
   wiring. HomeLED only resends a frame when it changes, so still scenes stay
   steady even on a marginal line; moving effects will still show glitches until
   the cable is fixed.
