import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import tonejsMidi from '@tonejs/midi';
import { parseScadPins } from '../scripts/scad-pins.js';
import { parseStl, stlStats } from '../scripts/stl-read.js';
import { generateStl } from '../scripts/node-stl.js';
import { Mp3Encoder } from '@breezystack/lamejs';
import { analyzeMp3, detectNotes } from '../src/lib/audio.js';
import { analyzeMidi } from '../src/lib/midi.js';
import { analyzeFile } from '../src/lib/analyze.js';
import { cleanSides } from '../src/lib/sides.js';
import { DISC, GROOVES } from '../src/core/player.js';

const { Midi } = tonejsMidi;
const scad = await readFile(new URL('./fixtures/One_Call_Away.scad', import.meta.url), 'utf8');

test('reference SCAD pins map onto known slots', () => {
  const pins = parseScadPins(scad);
  assert.equal(pins.length, 29);
  assert.ok(pins.every((p) => p.slot >= 0 && p.slot < 16));
});

test('a generated one-sided record is watertight with the reference dimensions', async () => {
  const stats = stlStats(parseStl(await generateStl([{ pins: parseScadPins(scad), title: 'ONE CALL AWAY' }])));
  assert.equal(stats.watertight, true);
  assert.deepEqual(stats.min, [-DISC.stockRadius, -DISC.stockRadius, 0]);
  assert.deepEqual(stats.max, [DISC.stockRadius, DISC.stockRadius, DISC.stockHeight]);
  // Reference STL (with its own title ring) measures about 46633 mm3.
  assert.ok(Math.abs(stats.volume - 46633) < 700, `volume ${stats.volume}`);
});

test('pins add material and a second side adds its own grooves', async () => {
  const empty = stlStats(parseStl(await generateStl([{ pins: [], title: '' }])));
  const withPin = stlStats(parseStl(await generateStl([{ pins: [{ slot: 4, angle: 45 }], title: '' }])));
  const both = stlStats(parseStl(await generateStl([{ pins: [], title: '' }, { pins: [], title: '' }])));
  const pinVolume = withPin.volume - empty.volume;
  assert.ok(pinVolume > 1 && pinVolume < 2.5, `pin volume ${pinVolume}`);
  const grooveVolume = GROOVES.reduce((sum, r) => sum + Math.PI * ((r + 2) ** 2 - r ** 2) * DISC.grooveDepth, 0);
  assert.ok(Math.abs(empty.volume - both.volume - grooveVolume) < 150);
  assert.equal(both.watertight, true);
});

test('the title is raised inside the middle recess on both sides', async () => {
  const plain = stlStats(parseStl(await generateStl([{ pins: [], title: '' }, { pins: [], title: '' }])));
  const titled = stlStats(parseStl(await generateStl([{ pins: [], title: 'Kant A' }, { pins: [], title: 'Kant B' }])));
  assert.ok(titled.volume > plain.volume + 20);
  assert.equal(titled.watertight, true);
  assert.deepEqual(titled.max, plain.max);
});

test('a long title keeps the spindle and drive holes free', async () => {
  const triangles = parseStl(await generateStl([{ pins: [], title: 'Twinkle Twinkle Little Star ABC' }]));
  const holes = [[0, 0, 3.22], [0, 21.8, 1.55], [0, -21.8, 1.55], [21.8, 0, 1.55], [-21.8, 0, 1.55]];
  const raised = triangles.filter((t) => t.some((p) => p[2] > 4.4) && t.every((p) => p[2] < 4.85));
  assert.ok(raised.length > 100);
  for (const tri of raised) {
    for (const [x, y] of tri) {
      for (const [hx, hy, r] of holes) assert.ok(Math.hypot(x - hx, y - hy) > r, 'title covers a hole');
      assert.ok(Math.hypot(x, y) < 25.6, 'title leaves the recess');
    }
  }
});

test('pitch detection finds a sequence of sine notes', () => {
  const rate = 22050;
  const midis = [60, 64, 67, 72];
  const samples = new Float32Array(rate * midis.length * 0.5);
  midis.forEach((m, i) => {
    const f = 440 * 2 ** ((m - 69) / 12);
    for (let k = 0; k < rate * 0.5; k++) {
      samples[i * rate * 0.5 + k] = 0.5 * Math.sin((2 * Math.PI * f * k) / rate);
    }
  });
  const found = detectNotes(samples, rate);
  assert.deepEqual(found.map((n) => n.m), midis);
  assert.ok(Math.abs(found[1].t - 0.5) < 0.15);
});

test('MP3 analysis decodes a file and finds the melody', async () => {
  const rate = 44100;
  const midis = [60, 62, 64, 65, 67];
  const pcm = new Int16Array(rate * midis.length * 0.4);
  midis.forEach((m, i) => {
    const f = 440 * 2 ** ((m - 69) / 12);
    for (let k = 0; k < rate * 0.4; k++) pcm[i * rate * 0.4 + k] = 12000 * Math.sin((2 * Math.PI * f * k) / rate);
  });
  const encoder = new Mp3Encoder(1, rate, 128);
  const chunks = [];
  for (let i = 0; i < pcm.length; i += 1152) chunks.push(Buffer.from(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
  chunks.push(Buffer.from(encoder.flush()));
  const result = await analyzeMp3(Buffer.concat(chunks));
  assert.equal(result.kind, 'mp3');
  assert.deepEqual(result.notes.map((n) => n.m), midis);
});

test('MIDI analysis skips percussion and keeps timing', () => {
  const midi = new Midi();
  const melody = midi.addTrack();
  melody.addNote({ midi: 60, time: 0, duration: 0.5 });
  melody.addNote({ midi: 64, time: 1, duration: 0.5 });
  const drums = midi.addTrack();
  drums.channel = 9;
  drums.addNote({ midi: 36, time: 0, duration: 0.2 });
  const result = analyzeMidi(Buffer.from(midi.toArray()));
  assert.equal(result.notes.length, 2);
  assert.equal(result.tracks.length, 2);
  assert.equal(result.tracks[1].percussion, true);
});

test('analyzeFile reads MIDI by extension and rejects other files', async () => {
  const midi = new Midi();
  midi.addTrack().addNote({ midi: 62, time: 0, duration: 1 });
  const analysed = await analyzeFile('x.MID', midi.toArray());
  assert.equal(analysed.name, 'x.MID');
  assert.equal(analysed.notes.length, 1);
  await assert.rejects(analyzeFile('x.txt', new TextEncoder().encode('hi')), /Alleen MIDI/);
});

test('cleanSides validates pins and trims titles', () => {
  const [side] = cleanSides([{ pins: [{ slot: 2, angle: 30, extra: 1 }], title: 'x'.repeat(60) }]);
  assert.deepEqual(side.pins, [{ slot: 2, angle: 30 }]);
  assert.equal(side.title.length, 40);
  assert.throws(() => cleanSides([{ pins: [{ slot: 2, angle: 30 }, { slot: 2, angle: 30.1 }] }]), /Kant 1/);
  assert.throws(() => cleanSides([]), /1 of 2 kanten/);
});

test('generateStl returns a binary STL that can be read back', async () => {
  const stl = await generateStl([{ pins: [{ slot: 2, angle: 30 }], title: 'Test' }]);
  assert.ok(stl instanceof Uint8Array);
  assert.equal(stlStats(parseStl(stl)).watertight, true);
});
