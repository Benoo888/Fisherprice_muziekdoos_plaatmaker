import manifoldModule from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import fontUrl from '@fontsource/roboto/files/roboto-latin-700-normal.woff?url';
import { analyzeFile } from '../src/lib/analyze.js';
import { cleanSides } from '../src/lib/sides.js';
import { createStlGenerator } from '../src/lib/stl.js';
import { AppError, serializeError } from '../src/core/errors.js';

const generateStl = createStlGenerator({
  async loadWasm() {
    const wasm = await manifoldModule({ locateFile: () => wasmUrl });
    wasm.setup();
    return wasm;
  },
  async loadFont() {
    const res = await fetch(fontUrl);
    if (!res.ok) throw new AppError('err.font', {}, 'Het lettertype kon niet worden geladen.');
    return res.arrayBuffer();
  },
});

const tasks = {
  analyze: ({ name, buffer }) => analyzeFile(name, buffer),
  stl: async ({ sides, minPinGapMm }) => {
    const clean = cleanSides(sides, minPinGapMm);
    const bytes = await generateStl(clean, clean[0].title || 'Fisher Price plaat');
    return new Blob([bytes], { type: 'model/stl' });
  },
};

self.onmessage = async ({ data: { id, task, payload } }) => {
  try {
    self.postMessage({ id, result: await tasks[task](payload) });
  } catch (err) {
    self.postMessage({ id, error: serializeError(err) });
  }
};
