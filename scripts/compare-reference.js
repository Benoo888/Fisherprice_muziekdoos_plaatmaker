// Compares a generated record with the reference STL from Fred's record creator.
// Usage: node scripts/compare-reference.js <reference.scad> <reference.stl>
import { readFile } from 'node:fs/promises';
import { slotRadius, SLOT_COUNT } from '../src/core/player.js';
import { generateStl } from './node-stl.js';
import { parseStl, stlStats } from './stl-read.js';
import { parseScadPins } from './scad-pins.js';

const [scadPath, stlPath] = process.argv.slice(2);
const scad = await readFile(scadPath, 'utf8');
const pins = parseScadPins(scad);
console.log(`SCAD pins: ${pins.length}, slots: ${[...new Set(pins.map((p) => p.slot))].sort((a, b) => a - b)} of ${SLOT_COUNT}`);

const mine = stlStats(parseStl(await generateStl([{ pins, title: '' }])));
const ref = stlStats(parseStl(await readFile(stlPath)));
console.log('mine:', mine);
console.log('ref :', ref);
