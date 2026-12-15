import { validatePins } from './layout.js';
import { AppError } from './errors.js';

export const RECIPE_VERSION = 1;
const LIMITS = { title: 40, artist: 60, note: 200, maxPins: 1500, maxEncoded: 60000, maxJson: 200000 };

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

const text = (value, max) => String(value ?? '').replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

// Builds a shareable recipe: metadata plus the pin pattern, which is enough to regenerate the STL
// without the original MIDI/MP3 file.
// input: { title, artist, note, minPinGapMm, rotationSeconds, reverse, sides: [{ title, tempo, start, end, shift, pins: [{ slot, angle }] }] }
export function buildRecipe(input) {
  return validateRecipe({
    v: RECIPE_VERSION,
    title: input.title,
    artist: input.artist,
    note: input.note,
    minPinGapMm: input.minPinGapMm,
    rotationSeconds: input.rotationSeconds,
    reverse: input.reverse,
    sides: input.sides.map((side) => ({
      title: side.title,
      tempo: side.tempo,
      start: side.start,
      end: side.end,
      shift: side.shift,
      pins: side.pins.map((p) => [p.slot, p.angle]),
    })),
  });
}

// Strictly validates untrusted input and returns a cleaned copy containing only known fields.
// Throws an AppError when the recipe is unusable.
export function validateRecipe(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new AppError('err.recipeInvalid', {}, 'Ongeldig recept.');
  if (raw.v !== RECIPE_VERSION) throw new AppError('err.recipeVersion', {}, 'Onbekende receptversie.');
  if (!Array.isArray(raw.sides)) throw new AppError('err.sideCount', {}, 'Geef 1 of 2 kanten op.');

  const minPinGapMm = num(raw.minPinGapMm, 0.5, 5, 1.2);
  if (raw.sides.length < 1 || raw.sides.length > 2) throw new AppError('err.sideCount', {}, 'Geef 1 of 2 kanten op.');
  const sides = raw.sides.map((side, i) => {
    const pins = Array.isArray(side?.pins) ? side.pins : [];
    if (pins.length > LIMITS.maxPins) throw new AppError('err.tooManyPins', { n: i + 1 }, `Kant ${i + 1}: te veel pinnen.`);
    const objects = pins.map((p) => ({ slot: Array.isArray(p) ? p[0] : undefined, angle: Array.isArray(p) ? p[1] : undefined }));
    const problems = validatePins(objects, minPinGapMm);
    if (problems.length) throw new AppError('err.sideProblem', { n: i + 1, detail: problems[0] }, `Kant ${i + 1}: ${problems[0].message}`);
    return {
      title: text(side?.title, LIMITS.title),
      tempo: num(side?.tempo, 25, 300, 100),
      start: round(num(side?.start, 0, 3600, 0), 2),
      end: round(num(side?.end, 0, 3600, 0), 2),
      shift: Math.round(num(side?.shift, -36, 36, 0)),
      pins: objects.map((p) => [p.slot, round(p.angle, 3)]),
    };
  });
  if (sides.every((s) => !s.pins.length)) throw new AppError('err.recipeEmpty', {}, 'Het recept bevat geen pinnen.');

  return {
    v: RECIPE_VERSION,
    title: text(raw.title, LIMITS.title) || sides[0].title,
    artist: text(raw.artist, LIMITS.artist),
    note: text(raw.note, LIMITS.note),
    minPinGapMm,
    rotationSeconds: num(raw.rotationSeconds, 5, 300, 30),
    reverse: raw.reverse === true,
    sides,
  };
}

// Converts a recipe into the sides expected by the STL generator.
export function recipeToSides(recipe) {
  return recipe.sides.map((side) => ({
    title: side.title,
    pins: side.pins.map(([slot, angle]) => ({ slot, angle })),
  }));
}

const toBase64Url = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};

const fromBase64Url = (value) => {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
};

async function pipe(bytes, stream, maxBytes = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw new AppError('err.recipeInvalid', {}, 'Ongeldig recept.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

// JSON -> deflate -> base64url, so a recipe fits in a URL or a text box.
export async function encodeRecipe(recipe) {
  const json = new TextEncoder().encode(JSON.stringify(validateRecipe(recipe)));
  return toBase64Url(await pipe(json, new CompressionStream('deflate')));
}

export async function decodeRecipe(encoded) {
  const clean = String(encoded ?? '').replace(/\s+/g, '');
  if (!clean || clean.length > LIMITS.maxEncoded || !/^[A-Za-z0-9_-]+$/.test(clean)) {
    throw new AppError('err.recipeInvalid', {}, 'Ongeldig recept.');
  }
  try {
    const json = await pipe(fromBase64Url(clean), new DecompressionStream('deflate'), LIMITS.maxJson);
    return validateRecipe(JSON.parse(new TextDecoder().decode(json)));
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('err.recipeInvalid', {}, 'Ongeldig recept.');
  }
}
