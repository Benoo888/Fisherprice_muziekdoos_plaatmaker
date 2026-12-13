import { GROOVES, slotRadius, SLOT_COUNT } from '../src/core/player.js';

// Reads the `pin(inner, outer, angle, side)` calls of a reference SCAD file back into slot/angle pins.
export function parseScadPins(scad, side = 0) {
  const pins = [];
  for (const m of scad.matchAll(/^\s*pin\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(\d)\s*\)/gm)) {
    if (Number(m[4]) !== side) continue;
    const inner = Number(m[1]);
    let slot = -1;
    for (let s = 0; s < SLOT_COUNT; s++) {
      if (Math.abs(slotRadius(s) - inner) < 0.01) slot = s;
    }
    if (slot < 0) throw new Error(`Pin op onbekende straal ${inner}`);
    pins.push({ slot, angle: ((Number(m[3]) % 360) + 360) % 360 });
  }
  return pins;
}

export { GROOVES };
