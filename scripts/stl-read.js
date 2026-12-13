// Minimal STL reader (binary or ASCII) and mesh statistics, used by tests and tooling.
export function parseStl(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const triangles = [];
  const head = buf.subarray(0, 5).toString('ascii');
  const binaryCount = buf.length >= 84 ? buf.readUInt32LE(80) : -1;
  if (head === 'solid' && buf.length !== 84 + binaryCount * 50) {
    const nums = [...buf.toString('ascii').matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
      Number(m[3]),
    ]);
    for (let i = 0; i + 2 < nums.length; i += 3) triangles.push([nums[i], nums[i + 1], nums[i + 2]]);
    return triangles;
  }
  for (let i = 0; i < binaryCount; i++) {
    const o = 84 + i * 50 + 12;
    const tri = [];
    for (let k = 0; k < 3; k++) {
      tri.push([buf.readFloatLE(o + k * 12), buf.readFloatLE(o + k * 12 + 4), buf.readFloatLE(o + k * 12 + 8)]);
    }
    triangles.push(tri);
  }
  return triangles;
}

export function stlStats(triangles) {
  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const edges = new Map();
  const key = (p) => p.map((c) => Math.round(c * 1e4)).join(',');
  for (const [a, b, c] of triangles) {
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (const p of [a, b, c]) {
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], p[i]);
        max[i] = Math.max(max[i], p[i]);
      }
    }
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const k1 = key(p);
      const k2 = key(q);
      const dir = `${k1}>${k2}`;
      edges.set(dir, (edges.get(dir) ?? 0) + 1);
    }
  }
  // Watertight when every directed edge has exactly one opposite edge.
  let unmatched = 0;
  for (const [dir, n] of edges) {
    const [k1, k2] = dir.split('>');
    if ((edges.get(`${k2}>${k1}`) ?? 0) !== n) unmatched++;
  }
  return {
    triangles: triangles.length,
    volume: Number(volume.toFixed(1)),
    min: min.map((v) => Number(v.toFixed(2))),
    max: max.map((v) => Number(v.toFixed(2))),
    watertight: unmatched === 0,
  };
}
