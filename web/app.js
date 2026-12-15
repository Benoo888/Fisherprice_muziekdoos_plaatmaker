import { bestTranspose, mapNotes } from '../src/core/mapping.js';
import { layoutSection, maxSectionSeconds } from '../src/core/layout.js';
import { describePlayer } from '../src/core/player.js';
import { analyzeFile, buildStl } from './engine.js';
import { AppError } from '../src/core/errors.js';
import { applyStatic, formatNumber, getLang, onLangChange, setErrorMessage, setLang, setMessage, t } from './i18n.js';
import { Roll } from './roll.js';
import { initGallery } from './gallery.js';
import { initShare } from './share.js';
import { Player } from './synth.js';

const $ = (id) => document.getElementById(id);
const SIDE_NAMES = ['A', 'B'];
const MAX_FILE_BYTES = 40 * 1024 * 1024;

const settings = { rotationSeconds: 30, minPinGapMm: 1.2, reverse: false, ...loadSettings() };
const state = { player: null, doubleSided: false, active: 0, sides: [newSide(), newSide()] };
const audio = new Player();

function newSide() {
  return { analysis: null, trackIds: new Set(), autoShift: true, shift: 0, start: 0, end: 0, autoEnd: true, tempo: 100, title: '', result: null };
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('fp-settings') ?? '{}');
  } catch {
    return {};
  }
}

const side = () => state.sides[state.active];
const maxSeconds = (s) => maxSectionSeconds(s.tempo, settings.rotationSeconds);

const roll = new Roll($('roll'), (start, end) => {
  const s = side();
  s.start = start;
  s.end = end;
  s.autoEnd = false;
  refresh();
});
roll.onView = (fraction, scrollable) => {
  $('posLabel').hidden = !scrollable;
  $('pos').value = Math.round(fraction * 1000);
};

// ---------- computation ----------

function compute(s) {
  if (!s.analysis) {
    s.result = null;
    return;
  }
  const notes = s.analysis.notes.filter((n) => s.trackIds.has(n.tr));
  if (s.autoEnd) s.end = Math.min(s.analysis.duration, s.start + maxSeconds(s));
  const limit = s.start + maxSeconds(s);
  const inSection = notes.filter((n) => n.t >= s.start && n.t < Math.min(s.end, limit));
  const shift = s.autoShift ? bestTranspose(inSection.length ? inSection : notes, state.player.tones) : s.shift;
  const mapped = mapNotes(notes, state.player.tones, shift);
  const layout = layoutSection(mapped, {
    start: s.start,
    end: s.end,
    tempo: s.tempo,
    rotationSeconds: settings.rotationSeconds,
    minPinGapMm: settings.minPinGapMm,
    reverse: settings.reverse,
  });
  s.result = { mapped, layout, shift };
}

// ---------- rendering ----------

function refresh({ syncInputs = true } = {}) {
  const s = side();
  compute(s);
  const hasData = !!s.analysis;
  $('editorCard').hidden = !hasData;
  $('playCard').hidden = !hasData;
  $('tracks').hidden = !hasData || s.analysis.tracks.length < 2;
  $('mp3Hint').hidden = !hasData || s.analysis.kind !== 'mp3';
  if (!hasData) return;

  const { layout, mapped, shift } = s.result;
  $('start').value = s.start.toFixed(1);
  $('end').value = s.end.toFixed(1);
  if (syncInputs) {
    $('tempo').value = s.tempo;
    $('autoShift').checked = s.autoShift;
    $('shift').disabled = s.autoShift;
    $('title').value = s.title;
  }
  $('shift').value = shift;
  $('tempoOut').textContent = `${s.tempo}%`;
  $('shiftInfo').textContent = s.autoShift ? t('editor.shiftAuto', { shift: `${shift > 0 ? '+' : ''}${shift}` }) : '';

  roll.set({
    duration: s.analysis.duration,
    tones: state.player.tones,
    notes: mapped,
    droppedSet: new Set(layout.dropped),
    selection: { start: s.start, end: s.end, limitEnd: s.start + layout.maxSeconds },
  });

  renderCapacity(layout);
  drawDisc(null);
  const adjusted = mapped.filter((n) => n.t >= s.start && n.t < layout.effectiveEnd && !n.exact).length;
  setMessage($('summary'), 'play.summary', { pins: layout.pins.length, side: SIDE_NAMES[state.active], adjusted });
}

function renderCapacity(layout) {
  const s = side();
  const pct = Math.round(layout.usedFraction * 100);
  const fill = $('capacityFill');
  fill.style.width = `${Math.min(100, pct)}%`;
  fill.className = layout.overLimit ? 'full' : pct >= 90 ? 'near' : '';
  $('capacityText').textContent = t('capacity.text', {
    used: formatNumber(Math.min(s.end - s.start, layout.maxSeconds)),
    max: formatNumber(layout.maxSeconds),
    tempo: s.tempo,
    pct,
  });
  const warnings = [];
  if (layout.overLimit) warnings.push(t('warn.limit', { cut: layout.cut }));
  if (layout.dropped.length) warnings.push(t('warn.dropped', { count: layout.dropped.length }));
  $('warnings').textContent = warnings.join(' ');
}

// ---------- disc preview ----------

function drawDisc(playheadDeg) {
  const canvas = $('disc');
  const g = canvas.getContext('2d');
  const { disc, grooves, slotRadii } = state.player;
  const cx = canvas.width / 2;
  const scale = (canvas.width / 2 - 6) / disc.stockRadius;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#e8dcc0';
  g.beginPath();
  g.arc(cx, cx, disc.stockRadius * scale, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#b8a77f';
  g.lineWidth = disc.grooveWidth * scale;
  for (const r of grooves) {
    g.beginPath();
    g.arc(cx, cx, (r + disc.grooveWidth / 2) * scale, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#fffdf7';
  g.beginPath();
  g.arc(cx, cx, disc.insetRadius * scale, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(cx, cx, disc.centreHoleRadius * scale, 0, Math.PI * 2);
  g.fill();
  const s = side();
  if (s.title) {
    g.fillStyle = '#555';
    g.font = 'bold 13px system-ui';
    g.textAlign = 'center';
    g.fillText(s.title.slice(0, 22), cx, cx + 26);
  }
  if (s.result) {
    g.fillStyle = '#c2410c';
    for (const p of s.result.layout.pins) {
      g.save();
      g.translate(cx, cx);
      g.rotate((-p.angle * Math.PI) / 180);
      g.fillRect(slotRadii[p.slot] * scale, (-disc.pinWidth / 2) * scale - 0.5, disc.pinLength * scale, disc.pinWidth * scale + 1);
      g.restore();
    }
  }
  if (playheadDeg !== null) {
    g.strokeStyle = '#1c7ed6';
    g.lineWidth = 2;
    g.beginPath();
    const a = (-playheadDeg * Math.PI) / 180;
    g.moveTo(cx + Math.cos(a) * 12, cx + Math.sin(a) * 12);
    g.lineTo(cx + Math.cos(a) * disc.stockRadius * scale, cx + Math.sin(a) * disc.stockRadius * scale);
    g.stroke();
  }
}

// ---------- playback ----------

function startPlayback() {
  const s = side();
  if (!s.result) return;
  const { layout } = s.result;
  const perSecond = 100 / s.tempo;
  const events = layout.pins.map((p) => ({ time: (p.t - s.start) * perSecond, midi: state.player.tones[p.slot] }));
  const duration = layout.sectionSeconds * perSecond;
  audio.play(events, duration);
  updatePlayLabel();
  const tick = () => {
    const pos = audio.position();
    if (pos === null) {
      updatePlayLabel();
      roll.playhead = null;
      roll.draw();
      drawDisc(null);
      return;
    }
    const shown = Math.min(pos, duration);
    roll.playhead = s.start + shown / perSecond;
    roll.draw();
    drawDisc(settings.reverse ? 360 - (shown / settings.rotationSeconds) * 360 : (shown / settings.rotationSeconds) * 360);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function stopPlayback() {
  audio.stop();
}

function updatePlayLabel() {
  $('play').textContent = t(audio.playing ? 'play.stop' : 'play.play');
}

// ---------- upload ----------

function renderDropText() {
  const s = side();
  if (s.analysis) setMessage($('dropText'), 'upload.dropSide', { side: SIDE_NAMES[state.active], name: s.analysis.name });
  else if (state.doubleSided) setMessage($('dropText'), 'upload.dropSideEmpty', { side: SIDE_NAMES[state.active] });
  else setMessage($('dropText'), 'upload.drop');
}

async function upload(file) {
  const status = $('status');
  status.className = 'status';
  setMessage(status, 'upload.analyzing', { name: file.name });
  try {
    if (file.size > MAX_FILE_BYTES) throw new AppError('err.tooBig', {}, 'Dit bestand is te groot (maximaal 40 MB).');
    const data = await analyzeFile(file);
    stopPlayback();
    const s = side();
    s.analysis = data;
    s.trackIds = new Set(data.tracks.filter((t) => !t.percussion).map((t) => t.id));
    s.start = Math.min(...data.notes.map((n) => n.t));
    s.autoEnd = true;
    s.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    setMessage(status, 'upload.found', { count: data.notes.length, name: file.name, seconds: formatNumber(data.duration) });
    renderDropText();
    renderTracks();
    refresh();
  } catch (err) {
    status.className = 'status error';
    setErrorMessage(status, err);
  }
}

function renderTracks() {
  const s = side();
  const box = $('tracks');
  box.replaceChildren();
  if (!s.analysis) return;
  for (const track of s.analysis.tracks) {
    const label = document.createElement('label');
    label.className = 'inline';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = s.trackIds.has(track.id);
    input.disabled = track.percussion;
    input.addEventListener('change', () => {
      if (input.checked) s.trackIds.add(track.id);
      else s.trackIds.delete(track.id);
      refresh();
    });
    const name = track.nameKey ? t(track.nameKey, track.nameParams) : track.name;
    label.append(input, ` ${name} (${track.noteCount})${track.percussion ? ` – ${t('track.percussion')}` : ''}`);
    box.append(label);
  }
}

// ---------- download ----------

async function download(sides, name, { status = $('downloadStatus'), gap = settings.minPinGapMm } = {}) {
  status.className = 'status';
  setMessage(status, 'download.generating');
  try {
    const blob = await buildStl(sides, gap);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${name || 'plaat'}.stl`;
    link.click();
    URL.revokeObjectURL(link.href);
    setMessage(status, 'download.done');
    return true;
  } catch (err) {
    status.className = 'status error';
    setErrorMessage(status, err);
    return false;
  }
}

function usedSides() {
  return state.doubleSided ? state.sides : [state.sides[0]];
}

function currentRecord() {
  const used = usedSides();
  return {
    title: used[0].title,
    minPinGapMm: settings.minPinGapMm,
    rotationSeconds: settings.rotationSeconds,
    reverse: settings.reverse,
    sides: used.map((s) => ({
      title: s.title,
      tempo: s.tempo,
      start: s.start,
      end: s.end,
      shift: s.result?.shift ?? 0,
      pins: (s.result?.layout.pins ?? []).map((p) => ({ slot: p.slot, angle: p.angle })),
    })),
  };
}

async function downloadRecord() {
  const used = usedSides();
  const missing = used.findIndex((s) => !s.result);
  if (missing >= 0) {
    $('downloadStatus').className = 'status error';
    setMessage($('downloadStatus'), 'download.missing', { side: SIDE_NAMES[missing] });
    return;
  }
  const sides = used.map((s) => ({
    pins: s.result.layout.pins.map((p) => ({ slot: p.slot, angle: p.angle })),
    title: s.title,
  }));
  if (await download(sides, used[0].title.trim().replace(/\s+/g, '_'))) $('share').hidden = false;
}

function downloadTestDisc() {
  const pins = Array.from({ length: state.player.slotCount }, (_, slot) => {
    const angle = 10 + slot * 20;
    return { slot, angle: settings.reverse ? 360 - angle : angle };
  });
  download([{ pins, title: 'TEST' }], 'testplaat');
}

// ---------- wiring ----------

function onChange(id, fn, event = 'input') {
  $(id).addEventListener(event, () => {
    fn($(id));
    refresh({ syncInputs: false });
  });
}

function setActive(index) {
  stopPlayback();
  state.active = index;
  document.querySelectorAll('#sideTabs button').forEach((b) => b.classList.toggle('active', Number(b.dataset.side) === index));
  renderDropText();
  setMessage($('status'), null);
  renderTracks();
  refresh();
}

function toggleLang() {
  setLang(getLang() === 'nl' ? 'en' : 'nl');
}

async function init() {
  applyStatic();
  const help = $('help');
  try {
    if (!localStorage.getItem('fp-help-seen')) {
      help.open = true;
      localStorage.setItem('fp-help-seen', '1');
    }
  } catch {
    help.open = true;
  }
  $('langToggle').addEventListener('click', toggleLang);
  onLangChange(() => {
    roll.limitLabel = t('roll.limit');
    roll.draw();
    updatePlayLabel();
    renderTracks();
    if (state.player) refresh({ syncInputs: false });
  });
  roll.limitLabel = t('roll.limit');
  updatePlayLabel();
  renderDropText();

  state.player = describePlayer();
  settings.rotationSeconds = settings.rotationSeconds || state.player.rotationSeconds;
  settings.minPinGapMm = settings.minPinGapMm || state.player.minPinGapMm;
  $('rotation').value = settings.rotationSeconds;
  $('gap').value = settings.minPinGapMm;
  $('reverse').checked = settings.reverse;

  const input = $('fileInput');
  input.addEventListener('change', () => {
    if (input.files[0]) upload(input.files[0]);
    input.value = '';
  });
  const zone = $('dropzone');
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('over');
    if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
  });

  $('doubleSided').addEventListener('change', (e) => {
    state.doubleSided = e.target.checked;
    $('sideTabs').hidden = !state.doubleSided;
    renderDropText();
    if (!state.doubleSided && state.active !== 0) setActive(0);
  });
  document.querySelectorAll('#sideTabs button').forEach((b) => b.addEventListener('click', () => setActive(Number(b.dataset.side))));

  onChange('start', (el) => {
    const s = side();
    s.start = Math.max(0, Math.min(Number(el.value) || 0, s.analysis.duration - 0.1));
    if (s.end <= s.start) s.end = s.start + 0.1;
  }, 'change');
  onChange('end', (el) => {
    const s = side();
    s.end = Math.min(s.analysis.duration, Math.max(Number(el.value) || 0, s.start + 0.1));
    s.autoEnd = false;
  }, 'change');
  onChange('tempo', (el) => (side().tempo = Number(el.value)));
  onChange('autoShift', (el) => {
    side().autoShift = el.checked;
    $('shift').disabled = el.checked;
    if (!el.checked) side().shift = side().result.shift;
  }, 'change');
  onChange('shift', (el) => (side().shift = Math.max(-36, Math.min(36, Math.round(Number(el.value) || 0)))), 'change');
  onChange('title', (el) => (side().title = el.value));
  for (const id of ['rotation', 'gap', 'reverse']) {
    onChange(id, () => {
      settings.rotationSeconds = Math.max(5, Number($('rotation').value) || 30);
      settings.minPinGapMm = Math.min(5, Math.max(0.5, Number($('gap').value) || 1.2));
      settings.reverse = $('reverse').checked;
      localStorage.setItem('fp-settings', JSON.stringify(settings));
    }, 'change');
  }
  $('zoom').addEventListener('input', (e) => roll.setZoom(Number(e.target.value)));
  $('pos').addEventListener('input', (e) => roll.setPositionFraction(Number(e.target.value) / 1000));

  $('play').addEventListener('click', () => (audio.playing ? stopPlayback() : startPlayback()));
  $('download').addEventListener('click', downloadRecord);
  $('testDisc').addEventListener('click', downloadTestDisc);
  drawDisc(null);
  initShare({ getRecord: currentRecord });
  initGallery({ download });
}

init();
