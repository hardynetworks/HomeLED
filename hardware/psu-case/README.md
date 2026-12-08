# 24V power supply case with 80mm fan

First-pass mockup of a 3D printed enclosure for the 24V LED power supply, with an 80mm fan pushing air along the supply.

![Mockup](mockup_iso.png)

## Files

| File | What it is |
|---|---|
| `psu_case.scad` | Parametric OpenSCAD source. Every dimension is a variable at the top. |
| `base.stl` | Case body (prints floor-down). |
| `lid.stl` | Removable front lid, 4 x M3 screws (prints flat). |
| `wall_cleat.stl` | Rail that screws to the wall. |
| `case_cleat.stl` | Hook that bolts to the back of the case near the fan end. |
| `spacer.stl` | Bar that bolts to the back near the terminal end so the case hangs straight. |
| `mockup_*.png`, `base_top.png` | Preview renders. `mockup_wall_mount.png` is a side view showing the cleat profile. |

Rebuild after changing a value:

```
for p in base lid wall_cleat case_cleat spacer; do openscad -D "part=\"$p\"" -o $p.stl psu_case.scad; done
```

## Layout

- **Outer size:** about 307 x 136 x 91 mm (L x W x H, lid on), plus 10 mm for the wall mount. Fits a 350 x 350 mm bed in one piece.
- **Orientation:** "left" and "right" below are as seen from the open front with the case on a wall, fan/AC end up and terminal end down.
- **Lid:** removable, held by 4 M3 screws into corner columns (2.6 mm pilots for self-tapping; set `lid_screw_d = 4.0` for heat-set inserts). Set `open_top = true` for no lid.
- **Wall mount (French cleat):** screw `wall_cleat` level to the wall with 3 countersunk screws (anchors in drywall). Bolt `case_cleat` and `spacer` to the back of the case with M4 x 16 bolts, heads inside the case and nuts in the printed nut traps. Hang the case by dropping the hook over the rail, and lift it straight up to take it off. The case stands 10 mm off the wall.
- **Fan end** (AC input end): fan screws to the inside of the end wall over a guarded opening, with a 14 x 24 mm knock-out panel beside it, top right, for the power input. Push it out with a screwdriver; flip sides with `ac_knockout_side`.
- **PSU:** mounted upside down so its two top-face holes line up with counterbored screw holes in the floor. It sits on 5 mm pads so air also flows underneath.
- **Terminal end** (24+ / COM / GND): 35 mm wiring bay, a 55 mm wide notch at the bottom left, open to the front, for plugging into the 12V output (flip with `out_notch_side`), a 44 x 16 mm slot for the DC wires, and exhaust slots in the end wall and both side walls.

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
