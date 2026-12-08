# 24V power supply case with 80mm fan

First-pass mockup of a 3D printed enclosure for the 24V LED power supply, with an 80mm fan pushing air along the supply.

![Mockup](mockup_iso.png)

## Files

| File | What it is |
|---|---|
| `psu_case.scad` | Parametric OpenSCAD source. Every dimension is a variable at the top. |
| `base.stl` | Printable base (open top, prints floor-down). |
| `lid.stl` | Printable lid (already flipped for printing). |
| `mockup_iso.png`, `mockup_fan_end.png`, `base_top.png` | Preview renders. |

Rebuild after changing a value:

```
openscad -D 'part="base"' -o base.stl psu_case.scad
openscad -D 'part="lid"'  -o lid.stl  psu_case.scad
```

## Layout

- **Outer size:** about 268 x 136 x 91 mm (L x W x H, lid on). Driven by the PSU length, which is still assumed.
- **Fan end** (AC input end): fan screws to the inside of the end wall over a guarded opening, with a 10 mm hole beside it for the AC cord.
- **PSU:** mounted upside down so its two top-face holes line up with counterbored screw holes in the floor. It sits on 5 mm pads so air also flows underneath.
- **Terminal end** (24+ / COM / GND): 35 mm wiring bay, a 44 x 16 mm slot for the DC wires, and exhaust slots in the end wall, both side walls and the lid.
- **Wall mounting:** four keyhole slots in the floor, clear of the PSU.
- **Lid:** four M3 screws into corner columns (2.6 mm pilots for self-tapping, or change `lid_screw_d` to 4.0 for heat-set inserts).

## Measured

| | inches | mm |
|---|---|---|
| PSU width | 5.008 | 127.2 |
| PSU height | 1.7675 | 44.9 |
| Mounting hole spacing (top face) | 3.5115 | 89.2 |

## Assumptions to confirm

- `psu_l = 190` mm: PSU length was not measured.
- Hole spacing is treated as centre-to-centre. The calipers were in the holes, so it may be edge-to-edge instead.
- Mounting holes are threaded M4 in the PSU (confirmed); the floor has 4.5 mm clearance holes. Assumed 6 mm in from the AC end, centred across the width.
- A third centred hole near the terminal end (`psu_third_hole`). Set to `false` for plain support pads.
- Fan is 80 x 80 x 25 mm with standard 71.5 mm hole spacing, blowing **into** the case.
- Fan voltage: most 4-pin 80 mm fans are 12V. On a 24V supply it needs a small 24V to 12V buck converter (or use a 24V fan). With the PWM pin left unconnected, most 4-pin fans run at full speed.
- Single-piece print needs a bed of at least about 270 mm. Smaller beds need the case split.

Print in PETG or ASA rather than PLA, since it lives next to a warm supply.
