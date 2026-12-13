import opentype from 'opentype.js';
import { DISC, GROOVES, slotRadius } from '../core/player.js';

const BIG_SEGMENTS = 128;
const SMALL_SEGMENTS = 32;
const TITLE_BAND = 10; // distance of a title line from the centre (mm)
const TITLE_HALF_WIDTH = 19.5;
const TITLE_MAX_SIZE = 8;
const TITLE_HEIGHT = 0.8;

function flattenPath(path, steps = 8) {
  const polygons = [];
  let current = [];
  let x = 0;
  let y = 0;
  for (const c of path.commands) {
    if (c.type === 'M') {
      if (current.length > 2) polygons.push(current);
      current = [[c.x, -c.y]];
    } else if (c.type === 'L') {
      current.push([c.x, -c.y]);
    } else if (c.type === 'Q') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        current.push([u * u * x + 2 * u * t * c.x1 + t * t * c.x, -(u * u * y + 2 * u * t * c.y1 + t * t * c.y)]);
      }
    } else if (c.type === 'C') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        current.push([
          u ** 3 * x + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x,
          -(u ** 3 * y + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y),
        ]);
      }
    } else if (c.type === 'Z') {
      if (current.length > 2) polygons.push(current);
      current = [];
    }
    if (c.x !== undefined) {
      x = c.x;
      y = c.y;
    }
  }
  if (current.length > 2) polygons.push(current);
  return polygons;
}

// Glyph-by-glyph layout; opentype.js' own text shaping fails on some GSUB tables.
function linePath(font, text, size) {
  const merged = new opentype.Path();
  let x = 0;
  for (const ch of text) {
    const glyph = font.charToGlyph(ch);
    merged.extend(glyph.getPath(x, 0, size));
    x += (glyph.advanceWidth * size) / font.unitsPerEm;
  }
  return merged;
}

function splitTitle(text) {
  const words = text.split(/\s+/).filter(Boolean);
  if (text.length <= 12 || words.length < 2) return [text];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const score = Math.max(a.length, b.length);
    if (!best || score < best.score) best = { score, lines: [a, b] };
  }
  return best.lines;
}

// Polygons for the title, centred on the origin and scaled to fit inside the inset.
function titlePolygons(font, title) {
  const clean = [...title.trim()]
    .filter((ch) => font.charToGlyph(ch).index !== 0 || ch === ' ')
    .join('')
    .slice(0, 40);
  if (!clean) return [];

  const lines = splitTitle(clean);
  const probe = 10;
  const linePaths = lines.map((line) => linePath(font, line, probe));
  const lineBoxes = linePaths.map((path) => path.getBoundingBox());
  const widest = Math.max(...lineBoxes.map((b) => b.x2 - b.x1));
  const scale = Math.min((2 * TITLE_HALF_WIDTH) / widest, TITLE_MAX_SIZE / probe);

  // Lines sit in bands above and below the centre so they never cover the spindle or drive holes.
  const polygons = [];
  lines.forEach((_, i) => {
    const box = lineBoxes[i];
    const cx = (box.x1 + box.x2) / 2;
    const band = i === 0 ? TITLE_BAND : -TITLE_BAND;
    const yOffset = band / scale - probe * 0.36;
    for (const poly of flattenPath(linePaths[i])) {
      polygons.push(poly.map(([px, py]) => [(px - cx) * scale, (py + yOffset) * scale]));
    }
  });
  return polygons;
}

function ring(M, inner, z0, height) {
  const outer = M.cylinder(height, inner + DISC.grooveWidth, inner + DISC.grooveWidth, BIG_SEGMENTS);
  const hole = M.cylinder(height, inner, inner, BIG_SEGMENTS);
  return outer.subtract(hole).translate([0, 0, z0]);
}

function buildSide(M, pins, secondSide) {
  const { stockHeight: H, grooveDepth: G, overlap: O } = DISC;
  const grooveZ = secondSide ? -O : H - G;
  const pinZ = secondSide ? 0 : H - G - O;
  const cutters = GROOVES.map((inner) => ring(M, inner, grooveZ, G + O));
  const additions = pins.map((p) => {
    const radius = slotRadius(p.slot);
    // Mirrored angle keeps the playing direction after flipping the disc over.
    const angle = secondSide ? -p.angle : p.angle;
    return M.cube([DISC.pinLength, DISC.pinWidth, G + O], false)
      .translate([radius, -DISC.pinWidth / 2, pinZ])
      .rotate([0, 0, angle]);
  });
  return { cutters, additions };
}

function buildTitle(wasm, font, title, secondSide) {
  const polygons = titlePolygons(font, title ?? '');
  if (!polygons.length) return null;
  const { stockHeight: H, insetDepth: I } = DISC;
  // The bottom is read after flipping the disc over its x axis, so mirror y.
  const oriented = secondSide ? polygons.map((poly) => poly.map(([x, y]) => [x, -y])) : polygons;
  const solid = wasm.CrossSection.ofPolygons(oriented, 'NonZero').extrude(TITLE_HEIGHT + 0.1);
  // Top text grows up from the recess floor, bottom text grows down from its floor.
  return secondSide ? solid.translate([0, 0, I - TITLE_HEIGHT]) : solid.translate([0, 0, H - I - 0.1]);
}

function buildRecord(wasm, font, sides) {
  const M = wasm.Manifold;
  const { stockRadius: R, stockHeight: H, insetRadius, insetDepth: I, overlap: O } = DISC;

  let disc = M.cylinder(H, R, R, BIG_SEGMENTS);
  const cutters = [
    M.cylinder(I + O, insetRadius, insetRadius, BIG_SEGMENTS).translate([0, 0, H - I]),
    M.cylinder(I + O, insetRadius, insetRadius, BIG_SEGMENTS).translate([0, 0, -O]),
    M.cylinder(H + 2 * O, DISC.centreHoleRadius, DISC.centreHoleRadius, SMALL_SEGMENTS).translate([0, 0, -O]),
  ];
  for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    cutters.push(
      M.cylinder(H + 2 * O, DISC.driveHoleRadius, DISC.driveHoleRadius, SMALL_SEGMENTS).translate([
        x * DISC.driveHoleOffset,
        y * DISC.driveHoleOffset,
        -O,
      ]),
    );
  }

  const additions = [];
  const built = sides.map((side, i) => buildSide(M, side.pins, i === 1));
  for (const b of built) {
    cutters.push(...b.cutters);
    additions.push(...b.additions);
  }

  disc = disc.subtract(M.union(cutters));
  if (additions.length) disc = disc.add(M.union(additions));

  for (let i = 0; i < sides.length; i++) {
    const title = buildTitle(wasm, font, sides[i].title, i === 1);
    if (title) disc = disc.add(title);
  }
  return disc;
}

export function meshToStl(manifold, name = 'Fisher Price plaat') {
  const mesh = manifold.getMesh();
  const { vertProperties: v, triVerts: t, numProp } = mesh;
  const count = t.length / 3;
  const bytes = new Uint8Array(84 + count * 50);
  const buf = new DataView(bytes.buffer);
  for (let i = 0; i < Math.min(name.length, 79); i++) bytes[i] = name.charCodeAt(i) & 0x7f;
  buf.setUint32(80, count, true);
  let off = 84;
  for (let i = 0; i < count; i++) {
    const p = [0, 1, 2].map((k) => {
      const idx = t[i * 3 + k] * numProp;
      return [v[idx], v[idx + 1], v[idx + 2]];
    });
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    n = n.map((c) => c / len);
    for (const c of n) {
      buf.setFloat32(off, c, true);
      off += 4;
    }
    for (const pt of p) {
      for (const c of pt) {
        buf.setFloat32(off, c, true);
        off += 4;
      }
    }
    off += 2;
  }
  return bytes;
}

// The environment supplies the manifold WASM module and the title font, so this code runs in both Node and the browser.
// loadWasm() resolves to an initialised manifold module; loadFont() resolves to the font file as an ArrayBuffer.
export function createStlGenerator({ loadWasm, loadFont }) {
  let wasmPromise;
  let fontPromise;
  return async function generateStl(sides, name) {
    wasmPromise ??= loadWasm();
    fontPromise ??= loadFont().then((data) => opentype.parse(data));
    const [wasm, font] = await Promise.all([wasmPromise, fontPromise]);
    const manifold = buildRecord(wasm, font, sides);
    try {
      return meshToStl(manifold, name);
    } finally {
      manifold.delete();
    }
  };
}
