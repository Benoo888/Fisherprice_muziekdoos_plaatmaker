// Used by .github/workflows/catalog.yml.
//   node scripts/catalog-add.js add     reads the opened issue, updates catalog/records.json, writes a result file
//   node scripts/catalog-add.js notify  comments on the issue and closes it (run after the catalog change is pushed)
// The issue body is untrusted input: it is only parsed and validated here, never executed or passed to a shell.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { decodeRecipe } from '../src/core/recipe.js';
import { emptyCatalog, processIssue } from '../src/core/catalog.js';

const CATALOG_FILE = 'catalog/records.json';

const MESSAGES = {
  added: 'Bedankt! Je plaat is toegevoegd aan de galerij. / Thanks! Your record was added to the gallery.',
  duplicate: 'Deze plaat staat al in de galerij. / This record is already in the gallery.',
  full: 'De galerij is vol. / The gallery is full.',
  invalid: 'Dit recept kon niet worden verwerkt (ongeldig of toestemming ontbreekt). Maak het opnieuw via de knop "Deel in de galerij" op de site. / This recipe could not be processed (invalid or consent missing). Please create it again with the "Share in the gallery" button on the site.',
};

async function readCatalog() {
  try {
    return JSON.parse(await readFile(CATALOG_FILE, 'utf8'));
  } catch {
    return emptyCatalog();
  }
}

const resultFile = () => path.join(process.env.RUNNER_TEMP ?? '.', 'catalog-result.json');

async function add() {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const issue = event.issue;
  const outcome = event.action === 'opened' && issue
    ? await processIssue({ number: issue.number, body: issue.body, createdAt: issue.created_at }, await readCatalog(), decodeRecipe)
    : { status: 'ignored' };
  if (outcome.status === 'added') {
    await mkdir(path.dirname(CATALOG_FILE), { recursive: true });
    await writeFile(CATALOG_FILE, `${JSON.stringify(outcome.catalog, null, 1)}\n`);
  }
  await writeFile(resultFile(), JSON.stringify({ number: issue?.number, status: outcome.status }));
  console.log(`Issue ${issue?.number}: ${outcome.status}${outcome.reason ? ` (${outcome.reason})` : ''}`);
}

async function api(method, route, body) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${route} failed: ${res.status}`);
}

async function notify() {
  const { number, status } = JSON.parse(await readFile(resultFile(), 'utf8'));
  if (!number || status === 'ignored') return;
  await api('POST', `/issues/${number}/comments`, { body: MESSAGES[status] ?? MESSAGES.invalid });
  if (status === 'invalid') await api('POST', `/issues/${number}/labels`, { labels: ['ongeldig'] });
  await api('PATCH', `/issues/${number}`, { state: 'closed', state_reason: status === 'invalid' ? 'not_planned' : 'completed' });
}

const mode = process.argv[2];
if (mode === 'add') await add();
else if (mode === 'notify') await notify();
else {
  console.error('Usage: node scripts/catalog-add.js add|notify');
  process.exitCode = 1;
}
