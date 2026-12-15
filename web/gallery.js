import { parseCatalog } from '../src/core/catalog.js';
import { recipeToSides } from '../src/core/recipe.js';
import { CATALOG_URL, issueUrl } from './config.js';
import { getLang, onLangChange, setMessage, t } from './i18n.js';

// Shows the shared records. `download(sides, name, { status, gap })` generates and saves an STL.
export function initGallery({ download }) {
  const details = document.getElementById('gallery');
  const list = document.getElementById('galleryList');
  const status = document.getElementById('galleryStatus');
  const downloadStatus = document.getElementById('galleryDownloadStatus');
  let records = null;
  let loading = false;

  function render() {
    list.replaceChildren();
    if (!records) return;
    for (const record of [...records].reverse()) list.append(renderRecord(record));
    setMessage(status, records.length ? null : 'gallery.empty');
  }

  function renderRecord({ id, createdAt, recipe }) {
    const item = document.createElement('li');
    item.className = 'galleryitem';
    const title = document.createElement('strong');
    title.textContent = recipe.title || '—';
    const meta = document.createElement('span');
    meta.className = 'hint';
    const pins = recipe.sides.reduce((sum, s) => sum + s.pins.length, 0);
    const parts = [
      recipe.artist,
      t('gallery.sides', { count: recipe.sides.length }),
      t('gallery.pins', { count: pins }),
      createdAt ? new Date(createdAt).toLocaleDateString(getLang()) : '',
    ].filter(Boolean);
    meta.textContent = parts.join(' · ');
    const note = document.createElement('span');
    note.textContent = recipe.note;
    const actions = document.createElement('span');
    actions.className = 'galleryactions';
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = t('gallery.download');
    button.addEventListener('click', () => {
      const name = (recipe.title || 'plaat').replace(/[^\w-]+/g, '_');
      download(recipeToSides(recipe), name, { status: downloadStatus, gap: recipe.minPinGapMm });
    });
    const link = document.createElement('a');
    link.href = issueUrl(id);
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `#${id}`;
    actions.append(button, link);
    item.append(title, meta, note, actions);
    return item;
  }

  async function load() {
    loading = true;
    setMessage(status, 'gallery.loading');
    try {
      const res = await fetch(CATALOG_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(String(res.status));
      records = parseCatalog(await res.json());
      render();
    } catch {
      records = null;
      setMessage(status, 'gallery.error');
    } finally {
      loading = false;
    }
  }

  // Load on first open so visitors who never open the gallery do not trigger a request.
  details.addEventListener('toggle', () => {
    if (details.open && records === null && !loading) load();
  });
  onLangChange(render);
}
