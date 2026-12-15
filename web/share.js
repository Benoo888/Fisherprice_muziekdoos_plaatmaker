import { buildRecipe, encodeRecipe } from '../src/core/recipe.js';
import { ISSUE_NEW_URL } from './config.js';
import { setErrorMessage, setMessage } from './i18n.js';

// GitHub rejects very long URLs; above this the recipe is copied to the clipboard instead.
const MAX_URL_LENGTH = 7000;

// Builds the share dialog. `getRecord()` returns the current record: { title, sides, minPinGapMm, rotationSeconds, reverse }.
export function initShare({ getRecord }) {
  const dialog = document.getElementById('shareDialog');
  const form = document.getElementById('shareForm');
  const status = document.getElementById('shareStatus');
  const field = (name) => form.elements[name];

  document.getElementById('share').addEventListener('click', () => {
    const record = getRecord();
    field('title').value = record.title;
    field('artist').value = '';
    field('note').value = '';
    field('consent').checked = false;
    setMessage(status, null);
    dialog.showModal();
  });
  document.getElementById('shareCancel').addEventListener('click', () => dialog.close());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!field('consent').checked) return;
    try {
      const recipe = buildRecipe({
        ...getRecord(),
        title: field('title').value,
        artist: field('artist').value,
        note: field('note').value,
      });
      const encoded = await encodeRecipe(recipe);
      const params = new URLSearchParams({ template: 'plaat.yml', title: `Plaat: ${recipe.title}`, recipe: encoded });
      let url = `${ISSUE_NEW_URL}?${params}`;
      let key = 'share.opened';
      if (url.length > MAX_URL_LENGTH) {
        params.delete('recipe');
        url = `${ISSUE_NEW_URL}?${params}`;
        key = (await copy(encoded)) ? 'share.pasteRecipe' : 'share.copyFailed';
        if (key === 'share.copyFailed') {
          setMessage(status, key);
          return;
        }
      }
      window.open(url, '_blank', 'noopener');
      setMessage(status, key);
    } catch (err) {
      setErrorMessage(status, err);
    }
  });
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
