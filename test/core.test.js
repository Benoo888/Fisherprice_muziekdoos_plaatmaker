import test from 'node:test';
import assert from 'node:assert/strict';
import { bestTranspose, mapNotes, snapNote } from '../src/core/mapping.js';
import { layoutSection, maxSectionSeconds, minAngleForSlot, validatePins } from '../src/core/layout.js';
import { DEFAULT_PLAYER, SLOT_COUNT } from '../src/core/player.js';

const tones = DEFAULT_PLAYER.tones;
const note = (t, m, d = 0.5) => ({ t, d, m, v: 1, tr: 0 });

test('default player has 16 ascending tones', () => {
  assert.equal(tones.length, SLOT_COUNT);
  assert.deepEqual(tones.slice(0, 8), [60, 62, 64, 65, 67, 69, 71, 72]);
});

test('notes already on the scale need no transposition', () => {
  const notes = [60, 62, 64, 65, 67].map((m, i) => note(i, m));
  assert.equal(bestTranspose(notes, tones), 0);
});

test('a melody in the wrong key is transposed onto the white keys', () => {
  // D major scale fragment: F#, G#, A#-less melody that fits C major after a -2 shift
  const notes = [62, 64, 66, 67, 69, 71, 73, 74].map((m, i) => note(i, m));
  const shift = bestTranspose(notes, tones);
  const mapped = mapNotes(notes, tones, shift);
  assert.ok(mapped.every((n) => n.exact), `shift ${shift} should map every note exactly`);
});

test('notes far outside the range are folded by octaves', () => {
  const { slot, folds } = snapNote(36, 0, tones);
  assert.equal(tones[slot], 60);
  assert.equal(folds, 2);
});

test('maxSectionSeconds scales with tempo', () => {
  assert.equal(maxSectionSeconds(100, 30), 30);
  assert.equal(maxSectionSeconds(200, 30), 60);
  assert.equal(maxSectionSeconds(50, 30), 15);
});

const options = { start: 0, end: 100, tempo: 100, rotationSeconds: 30, minPinGapMm: 1.2 };

test('layout maps time to angle and enforces the limit', () => {
  const mapped = [
    { t: 0, slot: 0 },
    { t: 15, slot: 1 },
    { t: 29.9, slot: 2 },
    { t: 31, slot: 3 },
  ];
  const result = layoutSection(mapped, options);
  assert.equal(result.overLimit, true);
  assert.equal(result.cut, 1);
  assert.deepEqual(result.pins.map((p) => Math.round(p.angle)), [0, 180, 359]);
});

test('a higher tempo fits more music on the record', () => {
  const mapped = Array.from({ length: 60 }, (_, i) => ({ t: i, slot: i % 16 }));
  const slow = layoutSection(mapped, { ...options, tempo: 100 });
  const fast = layoutSection(mapped, { ...options, tempo: 200 });
  assert.ok(fast.pins.length > slow.pins.length);
  assert.equal(fast.pins.length, 60);
});

test('pins that would touch on the same slot are dropped, other slots are kept', () => {
  const mapped = [
    { t: 0, slot: 4 },
    { t: 0.05, slot: 4 },
    { t: 0.05, slot: 5 },
  ];
  const result = layoutSection(mapped, options);
  assert.equal(result.pins.length, 2);
  assert.equal(result.dropped.length, 1);
});

test('the end of the revolution is checked against the start', () => {
  const mapped = [
    { t: 0, slot: 0 },
    { t: 29.99, slot: 0 },
  ];
  assert.equal(layoutSection(mapped, options).dropped.length, 1);
});

test('reverse mirrors the angles', () => {
  const mapped = [{ t: 7.5, slot: 0 }];
  const [pin] = layoutSection(mapped, { ...options, reverse: true }).pins;
  assert.equal(Math.round(pin.angle), 270);
});

test('validatePins reports invalid and overlapping pins', () => {
  const gap = minAngleForSlot(0, 1.2);
  assert.equal(validatePins([{ slot: 0, angle: 10 }, { slot: 0, angle: 10 + gap * 2 }], 1.2).length, 0);
  assert.ok(validatePins([{ slot: 0, angle: 10 }, { slot: 0, angle: 10 + gap / 2 }], 1.2).length > 0);
  assert.ok(validatePins([{ slot: 99, angle: 10 }], 1.2).length > 0);
  assert.ok(validatePins([{ slot: 1, angle: 400 }], 1.2).length > 0);
});
