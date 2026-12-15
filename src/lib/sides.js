import { DEFAULT_PLAYER } from '../core/player.js';
import { validatePins } from '../core/layout.js';
import { AppError } from '../core/errors.js';

const MAX_PINS = 1500;
const MAX_TITLE = 40;

// Validates the sides of a record and returns them in the minimal shape the STL generator needs.
export function cleanSides(sides, minPinGapMm = DEFAULT_PLAYER.minPinGapMm) {
  if (!Array.isArray(sides) || sides.length < 1 || sides.length > 2) throw new AppError('err.sideCount', {}, 'Geef 1 of 2 kanten op.');
  const gap = Math.min(5, Math.max(0.5, Number(minPinGapMm) || DEFAULT_PLAYER.minPinGapMm));
  return sides.map((side, i) => {
    const pins = Array.isArray(side?.pins) ? side.pins : [];
    if (pins.length > MAX_PINS) throw new AppError('err.tooManyPins', { n: i + 1 }, `Kant ${i + 1}: te veel pinnen.`);
    const problems = validatePins(pins, gap);
    if (problems.length) throw new AppError('err.sideProblem', { n: i + 1, detail: problems[0] }, `Kant ${i + 1}: ${problems[0].message}`);
    return {
      pins: pins.map((p) => ({ slot: p.slot, angle: p.angle })),
      title: String(side?.title ?? '').slice(0, MAX_TITLE),
    };
  });
}
