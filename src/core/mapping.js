// Transposition and snapping of notes to the tones the player can play.

const SHIFT_RANGE = 36;

function bounds(tones) {
  return { min: Math.min(...tones), max: Math.max(...tones) };
}

// Fold a pitch by octaves into the playable range. Returns [pitch, octavesMoved].
function fold(pitch, min, max) {
  let moved = 0;
  while (pitch > max && moved < 10) {
    pitch -= 12;
    moved++;
  }
  while (pitch < min && moved < 10) {
    pitch += 12;
    moved++;
  }
  return [pitch, moved];
}

// Nearest tone slot for a pitch; ties go to the lower tone.
function nearestSlot(pitch, tones) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < tones.length; i++) {
    const dist = Math.abs(tones[i] - pitch);
    if (dist < bestDist || (dist === bestDist && tones[i] < tones[best])) {
      best = i;
      bestDist = dist;
    }
  }
  return { slot: best, dist: bestDist };
}

export function snapNote(midi, shift, tones) {
  const { min, max } = bounds(tones);
  const [pitch, folds] = fold(midi + shift, min, max);
  const { slot, dist } = nearestSlot(pitch, tones);
  return { slot, dist, folds };
}

// Pick the semitone shift (-36..36) that keeps the most notes on playable tones.
// Pitch fit comes first; octave folding and the size of the shift only break ties.
export function bestTranspose(notes, tones) {
  const histogram = new Map();
  for (const n of notes) {
    const weight = Math.max(0.1, Math.min(n.d ?? 1, 1));
    histogram.set(n.m, (histogram.get(n.m) ?? 0) + weight);
  }
  let best = null;
  for (let shift = -SHIFT_RANGE; shift <= SHIFT_RANGE; shift++) {
    let fit = 0;
    let folding = 0;
    for (const [midi, weight] of histogram) {
      const { dist, folds } = snapNote(midi, shift, tones);
      fit += weight * dist;
      folding += weight * folds;
    }
    const candidate = { shift, fit, folding };
    if (!best || isBetter(candidate, best)) best = candidate;
  }
  return best.shift;
}

function isBetter(a, b) {
  const EPS = 1e-9;
  if (Math.abs(a.fit - b.fit) > EPS) return a.fit < b.fit;
  if (Math.abs(a.folding - b.folding) > EPS) return a.folding < b.folding;
  return Math.abs(a.shift) < Math.abs(b.shift);
}

// Snap every note to a slot. `exact` marks notes that needed no pitch adjustment.
export function mapNotes(notes, tones, shift) {
  return notes.map((n) => {
    const { slot, dist, folds } = snapNote(n.m, shift, tones);
    return { t: n.t, d: n.d, v: n.v, m: n.m, slot, exact: dist === 0 && folds === 0 };
  });
}
