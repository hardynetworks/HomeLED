# 24V power supply case with 80mm fan

First-pass mockup of a 3D printed enclosure for the 24V LED power supply, with an 80mm fan pushing air along the supply.

![Mockup](mockup_iso.png)

## Files

| File | What it is |
|---|---|
| `psu_case.scad` | Parametric OpenSCAD source. Every dimension is a variable at the top. |
| `base.stl` | Printable case (open front, prints floor-down). |
| `mockup_iso.png`, `mockup_fan_end.png`, `mockup_terminal_end.png`, `base_top.png` | Preview renders. |

Rebuild after changing a value:

```
openscad -D 'part="base"' -o base.stl psu_case.scad
```

## Layout

- **Outer size:** about 307 x 136 x 88 mm (L x W x H). Fits a 350 x 350 mm bed in one piece.
- **Orientation:** "left" and "right" below are as seen from the open front with the case on a wall, fan/AC end up and terminal end down.
- **Open front:** no lid (set `open_top = false` to bring back the lid and its screw columns).
- **Fan end** (AC input end): fan screws to the inside of the end wall over a guarded opening, with a 20 x 24 mm knock-out panel beside it, top right, for the power input. Push it out with a screwdriver; flip sides with `ac_knockout_side`.
- **PSU:** mounted upside down so its two top-face holes line up with counterbored screw holes in the floor. It sits on 5 mm pads so air also flows underneath.
- **Terminal end** (24+ / COM / GND): 35 mm wiring bay, a 55 mm wide notch at the bottom left, open to the front, for plugging into the 12V output (flip with `out_notch_side`), a 44 x 16 mm slot for the DC wires, and exhaust slots in the end wall and both side walls.
- **Wall mounting:** four keyhole slots in the floor, clear of the PSU.

## Measured

| | inches | mm |
|---|---|---|
| PSU width | 5.008 | 127.2 |
| PSU height | 1.7675 | 44.9 |
| PSU length | 9 | 228.6 |
| Mounting hole spacing (top face, centre to centre) | 3.5115 | 89.2 |

## Assumptions to confirm

- Mounting holes are threaded M4 in the PSU (confirmed); the floor has 4.5 mm clearance holes. Still assumed 6 mm in from the AC end, centred across the width.
- A third centred hole near the terminal end (`psu_third_hole`). Set to `false` for plain support pads.
- Fan is 80 x 80 x 25 mm with standard 71.5 mm hole spacing, blowing **into** the case.
- Fan is 12V and runs from the supply's own 12V output. With the PWM pin left unconnected, most 4-pin fans run at full speed.

Print in PETG or ASA rather than PLA, since it lives next to a warm supply.
