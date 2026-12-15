import { MPEGDecoder } from 'mpg123-decoder';
import { PitchDetector } from 'pitchy';
import { AppError } from '../core/errors.js';

const MAX_SECONDS = 360;
const FRAME = 1024;
const HOP = 256;
const MIN_HZ = 130;
const MAX_HZ = 2100;
const MIN_CLARITY = 0.88;
const MIN_FRAMES = 6;

function toMono(channelData, samples) {
  const mono = new Float32Array(samples);
  for (const ch of channelData) {
    for (let i = 0; i < samples; i++) mono[i] += ch[i] / channelData.length;
  }
  return mono;
}

// Halve the sample rate by averaging sample pairs (cheap low-pass, enough for melody pitches).
function decimate(samples) {
  const out = new Float32Array(samples.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = (samples[2 * i] + samples[2 * i + 1]) / 2;
  return out;
}

function rms(frame) {
  let sum = 0;
  for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
  return Math.sqrt(sum / frame.length);
}

function median3(values) {
  return values.map((v, i) => {
    const trio = [values[i - 1] ?? v, v, values[i + 1] ?? v].sort((a, b) => a - b);
    return trio[1];
  });
}

// Best-effort melody extraction: follows the dominant pitch and splits it into notes.
export function detectNotes(samples, sampleRate) {
  const detector = PitchDetector.forFloat32Array(FRAME);
  const frames = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  const levels = new Float32Array(frames);
  const pitches = new Array(frames).fill(-1);

  for (let i = 0; i < frames; i++) {
    const frame = samples.subarray(i * HOP, i * HOP + FRAME);
    levels[i] = rms(frame);
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.95)] || 0;
  const threshold = Math.max(0.005, loud * 0.12);

  for (let i = 0; i < frames; i++) {
    if (levels[i] < threshold) continue;
    const [hz, clarity] = detector.findPitch(samples.subarray(i * HOP, i * HOP + FRAME), sampleRate);
    if (clarity >= MIN_CLARITY && hz >= MIN_HZ && hz <= MAX_HZ) {
      pitches[i] = Math.round(69 + 12 * Math.log2(hz / 440));
    }
  }
  const smooth = median3(pitches);

  const notes = [];
  let i = 0;
  while (i < frames) {
    if (smooth[i] < 0) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < frames && smooth[j + 1] === smooth[i]) j++;
    // Split repeated notes of the same pitch on a clear volume rise.
    let from = i;
    for (let k = i + 4; k <= j; k++) {
      const before = Math.min(levels[k - 1], levels[k - 2], levels[k - 3], levels[k - 4]);
      if (levels[k] > before * 1.8 && k - from >= MIN_FRAMES) {
        pushNote(notes, from, k - 1, smooth[i], levels, loud, sampleRate);
        from = k;
      }
    }
    pushNote(notes, from, j, smooth[i], levels, loud, sampleRate);
    i = j + 1;
  }
  return notes;
}

function pushNote(notes, first, last, midi, levels, loud, sampleRate) {
  const count = last - first + 1;
  if (count < MIN_FRAMES) return;
  const peak = Math.max(...levels.subarray(first, last + 1));
  notes.push({
    t: Math.round(((first * HOP + FRAME / 2) / sampleRate) * 1000) / 1000,
    d: Math.round(((count * HOP) / sampleRate) * 1000) / 1000,
    m: midi,
    v: Math.round(Math.min(1, peak / (loud || 1)) * 100) / 100,
    tr: 0,
  });
}

export async function analyzeMp3(buffer) {
  const decoder = new MPEGDecoder();
  await decoder.ready;
  try {
    const { channelData, samplesDecoded, sampleRate } = decoder.decode(new Uint8Array(buffer));
    if (!samplesDecoded) throw new AppError('err.mp3Read', {}, 'Het MP3-bestand kon niet worden gelezen.');
    const limit = Math.min(samplesDecoded, MAX_SECONDS * sampleRate);
    const mono = toMono(channelData, limit);
    const notes = detectNotes(decimate(mono), sampleRate / 2);
    if (!notes.length) throw new AppError('err.mp3NoNotes', {}, 'Er zijn geen herkenbare noten gevonden in dit MP3-bestand.');
    return {
      kind: 'mp3',
      duration: Math.round((limit / sampleRate) * 1000) / 1000,
      tracks: [{ id: 0, name: 'Gedetecteerde melodie', nameKey: 'track.melody', noteCount: notes.length, percussion: false }],
      notes,
    };
  } finally {
    decoder.free();
  }
}
