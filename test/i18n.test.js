import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dictionaries, t, tError } from '../web/i18n.js';
import { cleanSides } from '../src/lib/sides.js';

const { nl, en } = dictionaries;
const params = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('Dutch and English dictionaries have the same keys and placeholders', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(nl).sort());
  for (const key of Object.keys(nl)) assert.deepEqual(params(en[key]), params(nl[key]), key);
});

test('errors carry a key and nested details are translated', () => {
  const err = (() => {
    try {
      cleanSides([{ pins: [{ slot: 99, angle: 10 }] }]);
    } catch (e) {
      return e;
    }
  })();
  assert.equal(err.key, 'err.sideProblem');
  assert.match(tError(err), /^(Kant|Side) 1: /);
  assert.equal(t('err.sideProblem', { n: 2, detail: { key: 'err.pinGap', params: { slot: 3 } } }).includes('3'), true);
});

test('every translation key used in HTML and source exists', () => {
  const used = new Set();
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of m[1].split(';')) used.add(pair.split(':')[1].trim());
  }
  for (const dir of ['../src/core/', '../src/lib/', '../web/']) {
    for (const file of readdirSync(new URL(dir, import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'i18n.js')) {
      const source = readFileSync(new URL(dir + file, import.meta.url), 'utf8');
      for (const m of source.matchAll(/'((?:err|track|upload|play|download|editor|capacity|warn|roll|share|gallery|hint|help|lang|side|header)\.\w+)'/g)) used.add(m[1]);
    }
  }
  for (const key of used) assert.ok(key in nl, `missing translation: ${key}`);
});
