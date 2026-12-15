// Runs the heavy work (file analysis, STL generation) in a background worker so the page stays responsive.
import { AppError, deserializeError } from '../src/core/errors.js';

let worker;
let nextId = 0;
const pending = new Map();

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, result, error } }) => {
      const { resolve, reject } = pending.get(id);
      pending.delete(id);
      if (error) reject(deserializeError(error));
      else resolve(result);
    };
    worker.onerror = (event) => {
      for (const { reject } of pending.values()) {
        reject(new AppError('err.worker', {}, event.message || 'Er ging iets mis in de achtergrondtaak.'));
      }
      pending.clear();
      worker.terminate();
      worker = null;
    };
  }
  return worker;
}

function run(task, payload, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, task, payload }, transfer);
  });
}

export async function analyzeFile(file) {
  const buffer = await file.arrayBuffer();
  return run('analyze', { name: file.name, buffer }, [buffer]);
}

// Resolves to a Blob with the binary STL.
export function buildStl(sides, minPinGapMm) {
  return run('stl', { sides, minPinGapMm });
}
