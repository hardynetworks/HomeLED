// 24V LED power supply case with 80mm fan
// HomeLED project - hardware/psu-case
//
// Render one part at a time:
//   openscad -D 'part="base"' -o base.stl psu_case.scad
//   openscad -D 'part="lid"'  -o lid.stl  psu_case.scad
//   part="assembly" shows the mockup with PSU and fan (not for printing)
//
// Axes: X = along the PSU length (fan end at X=0, terminal end at +X)
//       Y = across the PSU width, Z = up from the case floor.
// All units mm. Values marked ASSUMED still need a measurement.

part = "assembly";   // "assembly" | "base" | "lid"

/* ---------- Power supply (measured with calipers) ---------- */
psu_w = 5.008  * 25.4;   // 127.2  width (measured)
psu_h = 1.7675 * 25.4;   // 44.9   height (measured)
psu_l = 190;             // ASSUMED length - please measure
// Two mounting holes on the "top" face, at the AC-input end.
psu_hole_spacing = 3.5115 * 25.4; // 89.2 (measured; treated as centre-to-centre, ASSUMED)
psu_hole_from_end = 6;   // ASSUMED distance from AC end to hole centres
psu_hole_d   = 4.5;      // clearance for M4 (PSU holes are threaded M4, confirmed)
psu_third_hole = true;   // ASSUMED single centred hole near the terminal end
psu_third_from_end = 8;  // ASSUMED

/* ---------- Fan ---------- */
fan_size = 80;
fan_t    = 25;           // ASSUMED standard 80x80x25
fan_hole_spacing = 71.5; // standard 80mm fan
fan_hole_d = 4.4;        // fits standard fan screws / M4

/* ---------- Case ---------- */
wall   = 3;
floor_t = 3;
lid_t  = 3;
clear  = 1.5;            // gap each side of the PSU
standoff_h = 5;          // PSU sits on pads: air can flow underneath
fan_gap  = 12;           // plenum between fan and PSU
term_gap = 35;           // wiring room at the 24+/COM/GND terminal end
ac_hole_d = 10;          // AC cord exit beside the fan (fit a grommet or strain relief)
dc_slot = [44, 16];      // DC output wire slot (width, height)
lid_screw_d = 2.6;       // pilot hole for M3 self-tapping (or 4.0 for heat-set inserts)

inner_w = psu_w + 2*clear;
inner_h = max(fan_size, standoff_h + psu_h) + 2;
inner_l = fan_t + fan_gap + psu_l + term_gap;
outer_w = inner_w + 2*wall;
outer_l = inner_l + 2*wall;
outer_h = floor_t + inner_h;

psu_x0 = wall + fan_t + fan_gap;      // AC end of PSU
psu_y0 = wall + clear;
psu_z0 = floor_t + standoff_h;
fan_cz = floor_t + inner_h/2;
boss = 9;                              // lid screw corner columns

$fn = 48;
eps = 0.01;

echo(str("Case outer size (L x W x H, mm): ", outer_l, " x ", outer_w, " x ", outer_h + lid_t));

/* ---------- Helpers ---------- */
module slots(n, len, w, pitch) {        // row of rounded vent slots along X
    for (i = [0:n-1]) translate([i*pitch, 0, 0])
        hull() { circle(d=w); translate([0, len-w]) circle(d=w); }
}

module keyhole() {                      // wall-mount keyhole, screw head 8mm
    circle(d=9);
    hull() { circle(d=4.5); translate([0, 9]) circle(d=4.5); }
}

module fan_grille() {                   // round opening with three bars
    difference() {
        circle(d=fan_size - 4);
        circle(d=26);
        for (a = [0, 60, 120]) rotate(a) square([fan_size, 3], center=true);
    }
}

/* ---------- Base ---------- */
module base() {
    difference() {
        union() {
            // shell
            difference() {
                cube([outer_l, outer_w, outer_h]);
                translate([wall, wall, floor_t]) cube([inner_l, inner_w, inner_h + eps]);
            }
            // PSU standoff pads
            for (p = psu_pads()) translate([p[0], p[1], floor_t - eps])
                cylinder(d=12, h=standoff_h + eps);
            // corner columns for lid screws
            for (x = [wall, outer_l - wall - boss], y = [wall, outer_w - wall - boss])
                translate([x, y, floor_t - eps]) cube([boss, boss, inner_h + eps]);
            // fan locating ribs (fan sits against the AC end wall)
            for (dy = [-1, 1]) translate([wall, outer_w/2 + dy*(fan_size/2 + 1) - (dy < 0 ? 2 : 0), floor_t - eps])
                cube([fan_t, 2, 6]);
        }
        // PSU screw holes, counterbored from underneath
        for (p = psu_pads()) if (p[2]) translate([p[0], p[1], -eps]) {
            cylinder(d=psu_hole_d, h=outer_h);
            cylinder(d=8.5, h=2.5);
        }
        // lid screw pilot holes
        for (x = [wall, outer_l - wall - boss], y = [wall, outer_w - wall - boss])
            translate([x + boss/2, y + boss/2, outer_h - 14]) cylinder(d=lid_screw_d, h=15);

        // fan opening + screw holes in AC end wall
        translate([-eps, outer_w/2, fan_cz]) rotate([90, 0, 90]) {
            linear_extrude(wall + 2*eps) fan_grille();
            for (sx = [-1, 1], sy = [-1, 1])
                translate([sx*fan_hole_spacing/2, sy*fan_hole_spacing/2, 0])
                    cylinder(d=fan_hole_d, h=wall + 2*eps);
        }
        // AC cord exit beside the fan
        translate([-eps, wall + 12, floor_t + 14]) rotate([0, 90, 0]) cylinder(d=ac_hole_d, h=wall + 2*eps);

        // terminal end wall: DC wire slot + exhaust slots
        translate([outer_l - wall - eps, outer_w/2 - dc_slot[0]/2, floor_t + 6])
            cube([wall + 2*eps, dc_slot[0], dc_slot[1]]);
        for (y = [boss + 8 : 7 : outer_w - boss - 12])
            translate([outer_l - wall - eps, y, floor_t + 28])
                cube([wall + 2*eps, 3.5, inner_h - 34]);

        // side wall exhaust slots, over the terminal end of the PSU and wiring bay
        for (side = [0, 1]) translate([0, side ? outer_w - wall - eps : -eps, 0])
            translate([psu_x0 + psu_l - 50, 0, floor_t + 12]) rotate([90, 0, 0]) mirror([0,0,1])
                linear_extrude(wall + 2*eps) slots(10, inner_h - 22, 4, 8.5);

        // wall-mount keyholes in the floor (clear of the PSU footprint)
        for (p = [[wall + fan_t/2 + 4, outer_w*0.25], [wall + fan_t/2 + 4, outer_w*0.75],
                  [outer_l - wall - term_gap/2, outer_w*0.25], [outer_l - wall - term_gap/2, outer_w*0.75]])
            translate([p[0], p[1], -eps]) linear_extrude(floor_t + 2*eps) keyhole();
    }
}

// [x, y, has_screw_hole]
function psu_pads() = concat(
    [ [psu_x0 + psu_hole_from_end, outer_w/2 - psu_hole_spacing/2, true],
      [psu_x0 + psu_hole_from_end, outer_w/2 + psu_hole_spacing/2, true] ],
    psu_third_hole
      ? [ [psu_x0 + psu_l - psu_third_from_end, outer_w/2, true] ]
      : [ [psu_x0 + psu_l - 10, outer_w/2 - psu_hole_spacing/2, false],
          [psu_x0 + psu_l - 10, outer_w/2 + psu_hole_spacing/2, false] ]
);

/* ---------- Lid ---------- */
module lid() {
    difference() {
        union() {
            cube([outer_l, outer_w, lid_t]);
            // locating lip that drops inside the walls, notched around the corner columns
            translate([0, 0, -3]) difference() {
                translate([wall + 0.4, wall + 0.4, 0]) cube([inner_l - 0.8, inner_w - 0.8, 3 + eps]);
                translate([wall + 2.4, wall + 2.4, -eps]) cube([inner_l - 4.8, inner_w - 4.8, 3 + 3*eps]);
                for (x = [wall, outer_l - wall - boss], y = [wall, outer_w - wall - boss])
                    translate([x - 0.4, y - 0.4, -eps]) cube([boss + 0.8, boss + 0.8, 3 + 3*eps]);
            }
        }
        // countersunk-ish screw holes
        for (x = [wall, outer_l - wall - boss], y = [wall, outer_w - wall - boss])
            translate([x + boss/2, y + boss/2, -eps]) {
                cylinder(d=3.4, h=lid_t + 1);
                translate([0, 0, lid_t - 1.6]) cylinder(d1=3.4, d2=6.6, h=1.6 + eps);
            }
        // exhaust vents over the PSU and wiring bay
        translate([psu_x0 + 20, outer_w/2 - 45, -4]) linear_extrude(lid_t + 5)
            for (i = [0:floor((psu_l + term_gap - 40)/9) - 1]) translate([i*9, 0]) hull() {
                circle(d=4); translate([0, 90]) circle(d=4);
            }
    }
}

/* ---------- Mockup parts (not printed) ---------- */
module psu_model() {
    color("silver") difference() {
        translate([psu_x0, psu_y0, psu_z0]) cube([psu_l, psu_w, psu_h]);
        // open terminal end
        translate([psu_x0 + psu_l - 8, psu_y0 + 3, psu_z0 + 3]) cube([10, psu_w - 6, psu_h - 6]);
    }
    color("darkgreen") translate([psu_x0 + psu_l - 9, psu_y0 + 3, psu_z0 + 3]) cube([1, psu_w - 6, 2]);
    for (i = [0:2]) color("gold") translate([psu_x0 + psu_l - 6, psu_y0 + 30 + i*14, psu_z0 + 5]) cylinder(d=7, h=8);
}

module fan_model() {
    color([0.45, 0.42, 0.38]) translate([wall, outer_w/2, fan_cz]) rotate([0, 90, 0])
        difference() {
            translate([-fan_size/2, -fan_size/2, 0]) cube([fan_size, fan_size, fan_t]);
            translate([0, 0, -eps]) cylinder(d=fan_size - 4, h=fan_t + 2*eps);
        }
    color([0.35, 0.33, 0.3]) translate([wall, outer_w/2, fan_cz]) rotate([0, 90, 0]) {
        cylinder(d=30, h=fan_t - 2);
        for (a = [0:360/7:359]) rotate(a) translate([15, -6, 4]) rotate([0, 0, 0]) cube([22, 12, 2]);
    }
}

if (part == "base") base();
else if (part == "lid") translate([0, outer_w, lid_t]) rotate([180, 0, 0]) lid();
else {
    color([0.2, 0.45, 0.8]) base();
    psu_model();
    fan_model();
    color([0.2, 0.45, 0.8, 0.35]) translate([0, 0, outer_h + 45]) lid();
}
