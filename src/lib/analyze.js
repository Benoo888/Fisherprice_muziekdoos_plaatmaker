import { analyzeMidi } from './midi.js';
import { analyzeMp3 } from './audio.js';

import { AppError } from '../core/errors.js';

// buffer: ArrayBuffer or Uint8Array with the file contents.
export async function analyzeFile(name, buffer) {
  const ext = /\.[^.]*$/.exec(name)?.[0].toLowerCase();
  const bytes = new Uint8Array(buffer);
  let result;
  if (ext === '.mid' || ext === '.midi') result = analyzeMidi(bytes);
  else if (ext === '.mp3') result = await analyzeMp3(bytes);
  else throw new AppError('err.unsupported', {}, 'Alleen MIDI (.mid, .midi) en MP3 (.mp3) worden ondersteund.');
  return { name, ...result };
}
