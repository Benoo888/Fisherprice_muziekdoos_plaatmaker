import { DISC, SLOT_COUNT, slotRadius } from './player.js';
import { AppError } from './errors.js';

const TAU_DEG = 360;

// Smallest angle (degrees) between two pins on the same slot so they do not touch.
export function minAngleForSlot(slot, minGapMm) {
  const radius = slotRadius(slot) + DISC.pinLength / 2;
  return ((DISC.pinWidth + minGapMm) / radius) * (180 / Math.PI);
}

export function circularDistance(a, b) {
  const d = Math.abs(a - b) % TAU_DEG;
  return Math.min(d, TAU_DEG - d);
}

// Longest stretch of music (in seconds of the source) that fits on one side at a given tempo.
export function maxSectionSeconds(tempo, rotationSeconds) {
  return (rotationSeconds * tempo) / 100;
}

// Convert a section of mapped notes to pins on one side of the record.
// tempo is a percentage of the original speed: a higher tempo fits more music on a side.
export function layoutSection(notes, { start, end, tempo, rotationSeconds, minPinGapMm, reverse = false }) {
  const maxSeconds = maxSectionSeconds(tempo, rotationSeconds);
  const requested = Math.max(0, end - start);
  const effectiveEnd = start + Math.min(requested, maxSeconds);
  const degreesPerSecond = (TAU_DEG * 100) / (tempo * rotationSeconds);

  const inSection = notes
    .filter((n) => n.t >= start && n.t < end)
    .sort((a, b) => a.t - b.t || a.slot - b.slot);

  const pins = [];
  const dropped = [];
  let cut = 0;
  const lastBySlot = new Map();
  const firstBySlot = new Map();

  for (const note of inSection) {
    if (note.t >= effectiveEnd - 1e-9) {
      cut++;
      continue;
    }
    const forward = (note.t - start) * degreesPerSecond;
    const angle = reverse && forward > 0 ? TAU_DEG - forward : forward;
    const minAngle = minAngleForSlot(note.slot, minPinGapMm);
    const last = lastBySlot.get(note.slot);
    const first = firstBySlot.get(note.slot);
    const clashes =
      (last !== undefined && circularDistance(angle, last) < minAngle) ||
      (first !== undefined && circularDistance(angle, first) < minAngle);
    if (clashes) {
      dropped.push(note);
      continue;
    }
    if (first === undefined) firstBySlot.set(note.slot, angle);
    lastBySlot.set(note.slot, angle);
    pins.push({ slot: note.slot, angle, t: note.t });
  }

  return {
    pins,
    dropped,
    cut,
    maxSeconds,
    sectionSeconds: Math.min(requested, maxSeconds),
    effectiveEnd,
    overLimit: requested > maxSeconds + 1e-9,
    usedFraction: Math.min(requested, maxSeconds) / maxSeconds,
  };
}

// Server-side validation of pins submitted by the client. Returns a list of problems.
export function validatePins(pins, minPinGapMm) {
  const problems = [];
  const bySlot = new Map();
  for (const p of pins) {
    if (!Number.isInteger(p.slot) || p.slot < 0 || p.slot >= SLOT_COUNT || !Number.isFinite(p.angle)) {
      problems.push(new AppError('err.pinInvalid', { slot: p.slot, angle: p.angle }, `Ongeldige pin: slot ${p.slot}, hoek ${p.angle}`));
      continue;
    }
    if (p.angle < 0 || p.angle >= TAU_DEG) problems.push(new AppError('err.pinAngle', { angle: p.angle }, `Hoek buiten 0-360: ${p.angle}`));
    if (!bySlot.has(p.slot)) bySlot.set(p.slot, []);
    bySlot.get(p.slot).push(p.angle);
  }
  for (const [slot, angles] of bySlot) {
    const min = minAngleForSlot(slot, minPinGapMm) - 1e-6;
    for (let i = 0; i < angles.length; i++) {
      for (let j = i + 1; j < angles.length; j++) {
        if (circularDistance(angles[i], angles[j]) < min) {
          problems.push(new AppError('err.pinGap', { slot }, `Pinnen te dicht op elkaar op slot ${slot}`));
          i = angles.length;
          break;
        }
      }
    }
  }
  return problems;
}
