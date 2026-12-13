import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import manifoldModule from 'manifold-3d';
import { createStlGenerator } from '../src/lib/stl.js';

const require = createRequire(import.meta.url);

// Node flavour of the STL generator (the browser version lives in web/worker.js).
export const generateStl = createStlGenerator({
  async loadWasm() {
    const wasm = await manifoldModule();
    wasm.setup();
    return wasm;
  },
  async loadFont() {
    const buf = await readFile(require.resolve('@fontsource/roboto/files/roboto-latin-700-normal.woff'));
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  },
});
