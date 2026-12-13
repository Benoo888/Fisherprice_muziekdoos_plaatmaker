import { bestTranspose, mapNotes } from '../src/core/mapping.js';
import { layoutSection, maxSectionSeconds } from '../src/core/layout.js';
import { describePlayer } from '../src/core/player.js';
import { analyzeFile, buildStl } from './engine.js';
import { Roll } from './roll.js';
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
  $('shiftInfo').textContent = s.autoShift ? `(automatisch ${shift > 0 ? '+' : ''}${shift})` : '';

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
  $('summary').textContent = `${layout.pins.length} pinnen op kant ${SIDE_NAMES[state.active]}. ${adjusted} noten zijn aangepast aan de beschikbare tonen.`;
}

function renderCapacity(layout) {
  const s = side();
  const pct = Math.round(layout.usedFraction * 100);
  const fill = $('capacityFill');
  fill.style.width = `${Math.min(100, pct)}%`;
  fill.className = layout.overLimit ? 'full' : pct >= 90 ? 'near' : '';
  const fmt = (v) => v.toFixed(1).replace('.', ',');
  $('capacityText').textContent = `Geselecteerd: ${fmt(Math.min(s.end - s.start, layout.maxSeconds))} s van maximaal ${fmt(layout.maxSeconds)} s bij tempo ${s.tempo}% (${pct}% van de plaat gebruikt)`;
  const warnings = [];
  if (layout.overLimit) {
    warnings.push(`Limiet bereikt: de selectie is langer dan de plaat. ${layout.cut} noten na de rode lijn komen niet op de plaat. Verhoog het tempo of kort de sectie in.`);
  }
  if (layout.dropped.length) {
    warnings.push(`${layout.dropped.length} noten zijn weggelaten omdat de pinnen te dicht op elkaar zouden komen (grijs met rode rand). Verlaag het tempo om ze te behouden.`);
  }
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
  $('play').textContent = '■ Stoppen';
  const tick = () => {
    const pos = audio.position();
    if (pos === null) {
      $('play').textContent = '▶ Afspelen';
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

// ---------- upload ----------

async function upload(file) {
  const status = $('status');
  status.className = 'status';
  status.textContent = `"${file.name}" wordt geanalyseerd…`;
  try {
    if (file.size > MAX_FILE_BYTES) throw new Error('Dit bestand is te groot (maximaal 40 MB).');
    const data = await analyzeFile(file);
    stopPlayback();
    const s = side();
    s.analysis = data;
    s.trackIds = new Set(data.tracks.filter((t) => !t.percussion).map((t) => t.id));
    s.start = Math.min(...data.notes.map((n) => n.t));
    s.autoEnd = true;
    s.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    status.textContent = `${data.notes.length} noten gevonden in "${file.name}" (${data.duration.toFixed(1)} s).`;
    $('dropText').textContent = `Kant ${SIDE_NAMES[state.active]}: ${file.name} — klik of sleep om een ander bestand te kiezen`;
    renderTracks();
    refresh();
  } catch (err) {
    status.className = 'status error';
    status.textContent = err.message;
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
    label.append(input, ` ${track.name} (${track.noteCount})${track.percussion ? ' – slagwerk' : ''}`);
    box.append(label);
  }
}

// ---------- download ----------

async function download(sides, name) {
  const status = $('downloadStatus');
  status.className = 'status';
  status.textContent = 'STL wordt gegenereerd…';
  try {
    const blob = await buildStl(sides, settings.minPinGapMm);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${name || 'plaat'}.stl`;
    link.click();
    URL.revokeObjectURL(link.href);
    status.textContent = 'STL is gedownload.';
  } catch (err) {
    status.className = 'status error';
    status.textContent = err.message;
  }
}

function downloadRecord() {
  const used = state.doubleSided ? state.sides : [state.sides[0]];
  const missing = used.findIndex((s) => !s.result);
  if (missing >= 0) {
    $('downloadStatus').className = 'status error';
    $('downloadStatus').textContent = `Kant ${SIDE_NAMES[missing]} heeft nog geen muziek.`;
    return;
  }
  const sides = used.map((s) => ({
    pins: s.result.layout.pins.map((p) => ({ slot: p.slot, angle: p.angle })),
    title: s.title,
  }));
  download(sides, used[0].title.trim().replace(/\s+/g, '_'));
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
  const s = side();
  $('dropText').textContent = s.analysis
    ? `Kant ${SIDE_NAMES[index]}: ${s.analysis.name} — klik of sleep om een ander bestand te kiezen`
    : `Kant ${SIDE_NAMES[index]}: sleep een MIDI- of MP3-bestand hierheen, of klik om te kiezen`;
  $('status').textContent = '';
  renderTracks();
  refresh();
}

async function init() {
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
}

init();
