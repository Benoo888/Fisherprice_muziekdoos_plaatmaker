import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecipe, decodeRecipe, encodeRecipe, recipeToSides, validateRecipe } from '../src/core/recipe.js';
import { addRecord, emptyCatalog, parseCatalog, processIssue } from '../src/core/catalog.js';
import { minAngleForSlot } from '../src/core/layout.js';
import { cleanSides } from '../src/lib/sides.js';

const input = (overrides = {}) => ({
  title: 'Test song',
  artist: 'Someone',
  note: 'Hello',
  minPinGapMm: 1.2,
  rotationSeconds: 30,
  reverse: false,
  sides: [{ title: 'Test song', tempo: 120, start: 1.5, end: 20, shift: 2, pins: [{ slot: 0, angle: 10 }, { slot: 3, angle: 200.12345 }] }],
  ...overrides,
});

test('a recipe survives encoding and decoding and rebuilds the same sides', async () => {
  const recipe = buildRecipe(input());
  const decoded = await decodeRecipe(await encodeRecipe(recipe));
  assert.deepEqual(decoded, recipe);
  assert.deepEqual(recipeToSides(decoded)[0].pins, [{ slot: 0, angle: 10 }, { slot: 3, angle: 200.123 }]);
  assert.equal(cleanSides(recipeToSides(decoded), decoded.minPinGapMm).length, 1);
});

test('recipes are validated strictly and cleaned', () => {
  const recipe = buildRecipe(input({ title: `  ${'x'.repeat(100)}\n`, extra: 'ignored' }));
  assert.equal(recipe.title.length, 40);
  assert.equal('extra' in recipe, false);
  const bad = (sides) => () => buildRecipe(input({ sides }));
  assert.throws(bad([{ pins: [{ slot: 99, angle: 10 }] }]));
  assert.throws(bad([{ pins: [{ slot: 0, angle: 400 }] }]));
  assert.throws(bad([{ pins: [{ slot: 0, angle: Number.NaN }] }]));
  assert.throws(bad([{ pins: [] }]), /geen pinnen/);
  assert.throws(bad([]), /1 of 2/);
  const gap = minAngleForSlot(0, 1.2);
  assert.throws(bad([{ pins: [{ slot: 0, angle: 10 }, { slot: 0, angle: 10 + gap / 2 }] }]));
  assert.throws(() => validateRecipe({ v: 2, sides: [] }), /versie/);
  assert.throws(() => validateRecipe(null));
});

test('decodeRecipe rejects garbage and oversized payloads', async () => {
  await assert.rejects(decodeRecipe('not a recipe!'));
  await assert.rejects(decodeRecipe('aGVsbG8'));
  await assert.rejects(decodeRecipe('A'.repeat(70000)));
});

const issueBody = (recipe, consent = true) =>
  `### Recept / Recipe\n\n${recipe}\n\n### Toestemming / Consent\n\n- [${consent ? 'x' : ' '}] Ik mag dit delen`;

test('processIssue adds valid recipes once and rejects invalid ones', async () => {
  const encoded = await encodeRecipe(buildRecipe(input()));
  const issue = (number, body) => ({ number, body, createdAt: '2026-01-02T03:04:05Z' });

  const added = await processIssue(issue(7, issueBody(encoded)), emptyCatalog(), decodeRecipe);
  assert.equal(added.status, 'added');
  assert.equal(added.catalog.records[0].id, 7);

  assert.equal((await processIssue(issue(8, issueBody(encoded)), added.catalog, decodeRecipe)).status, 'duplicate');
  assert.equal((await processIssue(issue(9, issueBody(encoded, false)), emptyCatalog(), decodeRecipe)).status, 'invalid');
  assert.equal((await processIssue(issue(10, issueBody('rubbish')), emptyCatalog(), decodeRecipe)).status, 'invalid');
  assert.equal((await processIssue(issue(11, 'just a bug report'), emptyCatalog(), decodeRecipe)).status, 'ignored');
});

test('parseCatalog skips invalid records and addRecord keeps ids sorted', () => {
  const recipe = buildRecipe(input());
  const other = buildRecipe(input({ sides: [{ pins: [{ slot: 1, angle: 50 }] }] }));
  let { catalog } = addRecord(emptyCatalog(), { id: 5, createdAt: '2026-01-01', recipe });
  ({ catalog } = addRecord(catalog, { id: 2, createdAt: '2026-01-01', recipe: other }));
  assert.deepEqual(catalog.records.map((r) => r.id), [2, 5]);
  const messy = { records: [...catalog.records, { id: 'x', recipe }, { id: 9, recipe: { v: 1, sides: 'no' } }, null] };
  assert.equal(parseCatalog(messy).length, 2);
});
