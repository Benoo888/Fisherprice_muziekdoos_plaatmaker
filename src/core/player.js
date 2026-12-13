// Physical description of the Fisher Price 2203 record and its comb.
// Dimensions are derived from the reference OpenSCAD model (Fred's Fisher Price record creator).

export const DISC = {
  stockRadius: 60.58,
  stockHeight: 5,
  insetRadius: 25.6,
  insetDepth: 1,
  centreHoleRadius: 3.22,
  driveHoleOffset: 21.8,
  driveHoleRadius: 1.55,
  grooveDepth: 1.2,
  grooveWidth: 2,
  overlap: 0.2,
  pinLength: 1.2, // radial size of one pin
  pinWidth: 1, // tangential size of one pin
};

// Inner radius of each of the groove rings (each groove holds two notes).
export const GROOVES = [28.15, 30.89, 33.71, 36.425, 39.225, 42, 44.825, 47.555, 50.315, 53.11, 55.9];

// Only the first 8 grooves carry notes (16 tones); the remaining rings are cut but stay empty.
export const NOTE_GROOVES = 8;
export const SLOT_COUNT = NOTE_GROOVES * 2;

// Radial start of the pin for a slot (slot 0 = innermost).
export function slotRadius(slot) {
  const inner = GROOVES[slot >> 1];
  return slot % 2 === 0 ? inner - 0.2 : inner + 1.0;
}

// C major, ascending pitch from the inside to the outside of the record.
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
export function diatonicTones(firstMidi = 60, count = SLOT_COUNT) {
  const tones = [];
  for (let i = 0; tones.length < count; i++) {
    tones.push(firstMidi + Math.floor(i / 7) * 12 + C_MAJOR[i % 7]);
  }
  return tones;
}

export const DEFAULT_PLAYER = {
  tones: diatonicTones(60), // tones[slot] = MIDI note number of that slot
  rotationSeconds: 30, // time of one disc revolution
  minPinGapMm: 1.2, // minimum free space between two pins on the same slot
};

// Everything the interface needs to draw and play the record.
export function describePlayer() {
  return {
    ...DEFAULT_PLAYER,
    slotCount: SLOT_COUNT,
    slotRadii: Array.from({ length: SLOT_COUNT }, (_, s) => slotRadius(s)),
    grooves: GROOVES,
    disc: DISC,
  };
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export function noteName(midi) {
  return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}
