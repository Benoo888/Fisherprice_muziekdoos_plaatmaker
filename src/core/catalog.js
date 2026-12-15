import { AppError } from './errors.js';
import { validateRecipe } from './recipe.js';

export const CATALOG_VERSION = 1;
export const MAX_RECORDS = 5000;
export const RECIPE_HEADING = 'Recept / Recipe';
export const CONSENT_HEADING = 'Toestemming / Consent';

// GitHub issue forms render the body as "### <label>\n\n<value>" blocks.
export function parseIssueSections(body) {
  const sections = new Map();
  const parts = String(body ?? '').split(/^### +(.+?)\s*$/m);
  for (let i = 1; i < parts.length; i += 2) sections.set(parts[i].trim(), (parts[i + 1] ?? '').trim());
  return sections;
}

export function emptyCatalog() {
  return { version: CATALOG_VERSION, records: [] };
}

const patternKey = (recipe) => JSON.stringify(recipe.sides.map((s) => s.pins));

// Returns the validated records of a catalog file; invalid entries are skipped.
export function parseCatalog(data) {
  const records = Array.isArray(data?.records) ? data.records : [];
  const result = [];
  for (const record of records.slice(0, MAX_RECORDS)) {
    try {
      const id = Number(record.id);
      if (!Number.isInteger(id) || id < 1) continue;
      const createdAt = new Date(record.createdAt);
      result.push({
        id,
        createdAt: Number.isNaN(createdAt.getTime()) ? null : createdAt.toISOString(),
        recipe: validateRecipe(record.recipe),
      });
    } catch {
      // skip records that fail validation
    }
  }
  return result;
}

// Adds a record for a new issue. Returns { catalog, status } where status is 'added' | 'duplicate' | 'full'.
export function addRecord(catalog, { id, createdAt, recipe }) {
  const records = parseCatalog(catalog);
  if (records.some((r) => r.id === id) || records.some((r) => patternKey(r.recipe) === patternKey(recipe))) {
    return { catalog: { version: CATALOG_VERSION, records }, status: 'duplicate' };
  }
  if (records.length >= MAX_RECORDS) return { catalog: { version: CATALOG_VERSION, records }, status: 'full' };
  records.push({ id, createdAt: new Date(createdAt).toISOString(), recipe });
  records.sort((a, b) => a.id - b.id);
  return { catalog: { version: CATALOG_VERSION, records }, status: 'added' };
}

// Turns an opened issue into a catalog change. `decode` turns the recipe text into a validated recipe.
// Returns { status: 'ignored' | 'invalid' | 'duplicate' | 'full' | 'added', catalog?, reason? }.
export async function processIssue({ number, body, createdAt }, catalog, decode) {
  const sections = parseIssueSections(body);
  if (!sections.has(RECIPE_HEADING)) return { status: 'ignored' };
  if (!/\[x\]/i.test(sections.get(CONSENT_HEADING) ?? '')) return { status: 'invalid', reason: 'consent' };
  let recipe;
  try {
    recipe = await decode(sections.get(RECIPE_HEADING));
  } catch (err) {
    return { status: 'invalid', reason: err instanceof AppError ? err.key : 'err.recipeInvalid' };
  }
  const { catalog: next, status } = addRecord(catalog, { id: number, createdAt, recipe });
  return { status, catalog: next };
}
