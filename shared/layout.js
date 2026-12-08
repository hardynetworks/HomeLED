// How the app's LED groups map onto the controller's outputs.
// WLED numbers LEDs output by output: CH1's LEDs first, then CH2's, and so on.
// Groups on the same output are chained in the order they're listed.
export const OUTPUTS = 4;

// Index of each group's first LED in the frame sent to the controller.
export function groupBases(groups) {
  const order = groups.map((_, k) => k).sort((a, b) => (groups[a].output || 1) - (groups[b].output || 1) || a - b);
  const bases = [];
  let base = 0;
  for (const k of order) { bases[k] = base; base += groups[k].count; }
  return bases;
}

// One entry per controller output: which groups it drives and its LED range.
export function outputMap(groups) {
  const bases = groupBases(groups);
  const out = [];
  for (let o = 1; o <= OUTPUTS; o++) {
    const gs = groups.map((g, k) => ({ g, k })).filter(({ g }) => (g.output || 1) === o);
    const len = gs.reduce((s, { g }) => s + g.count, 0);
    out.push({ output: o, groups: gs.map(({ g }) => g.name), start: gs.length ? bases[gs[0].k] : null, len });
  }
  return out;
}
