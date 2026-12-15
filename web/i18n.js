const STORAGE_KEY = 'fp-lang';
const LANGS = ['nl', 'en'];

const nl = {
  'app.title': 'Fisher Price 2203 – plaatmaker',
  'header.title': 'Fisher Price muziekdoos-plaatmaker',
  'header.sub': 'platenspeler 2203',
  'header.double': 'Tweezijdige plaat',
  'lang.label': 'Taal',
  'lang.switch': 'English',
  'side.a': 'Kant A',
  'side.b': 'Kant B',

  'upload.h': '1. Muziek kiezen',
  'upload.drop': 'Sleep een MIDI- of MP3-bestand hierheen, of klik om te kiezen',
  'upload.mp3hint': 'MP3-herkenning volgt de dominante toon en werkt het best met een enkele melodie. MIDI geeft het beste resultaat.',
  'upload.analyzing': '"{name}" wordt geanalyseerd…',
  'upload.found': '{count} noten gevonden in "{name}" ({seconds} s).',
  'upload.dropSide': 'Kant {side}: {name} — klik of sleep om een ander bestand te kiezen',
  'upload.dropSideEmpty': 'Kant {side}: sleep een MIDI- of MP3-bestand hierheen, of klik om te kiezen',
  'track.percussion': 'slagwerk',
  'track.n': 'Spoor {n}',
  'track.melody': 'Gedetecteerde melodie',

  'editor.h': '2. Sectie kiezen',
  'editor.hint': 'Sleep over de notenbalk om een sectie te selecteren. Alles rechts van de rode lijn past niet meer op de plaat.',
  'editor.zoom': 'Zoom',
  'editor.position': 'Positie',
  'editor.start': 'Start (s)',
  'editor.end': 'Einde (s)',
  'editor.tempo': 'Tempo',
  'editor.transpose': 'Transpositie',
  'editor.auto': 'automatisch',
  'editor.semitones': 'halve tonen',
  'editor.shiftAuto': '(automatisch {shift})',
  'editor.title': 'Titel op de plaat',
  'editor.titlePlaceholder': 'Titel (komt verhoogd in het midden)',
  'hint.tempo': '100% = originele snelheid. Hoger = sneller en dus meer muziek op de plaat; lager = langzamer en minder muziek.',
  'hint.transpose': 'Automatisch kiest de beste verschuiving voor de 16 beschikbare tonen; zet uit om zelf te bepalen.',
  'hint.settings': 'Alleen aanpassen als de plaat op jouw speler anders klinkt dan verwacht (zie de testplaat).',
  'hint.testDisc': 'De testplaat speelt alle 16 tonen één voor één van laag naar hoog. Print hem om je speler te controleren.',
  'help.summary': 'Hoe werkt het?',
  'editor.settings': 'Instellingen van de speler',
  'editor.rotation': 'Seconden per omwenteling',
  'editor.gap': 'Minimale ruimte tussen pinnen (mm)',
  'editor.reverse': 'Draairichting omkeren',
  'roll.limit': 'limiet plaat',
  'capacity.text': 'Geselecteerd: {used} s van maximaal {max} s bij tempo {tempo}% ({pct}% van de plaat gebruikt)',
  'warn.limit': 'Limiet bereikt: de selectie is langer dan de plaat. {cut} noten na de rode lijn komen niet op de plaat. Verhoog het tempo of kort de sectie in.',
  'warn.dropped': '{count} noten zijn weggelaten omdat de pinnen te dicht op elkaar zouden komen (grijs met rode rand). Verlaag het tempo om ze te behouden.',

  'play.h': '3. Beluisteren en maken',
  'play.play': '▶ Afspelen',
  'play.stop': '■ Stoppen',
  'play.download': '⬇ STL downloaden',
  'play.testDisc': 'Testplaat (toonladder) downloaden',
  'play.summary': '{pins} pinnen op kant {side}. {adjusted} noten zijn aangepast aan de beschikbare tonen.',
  'download.generating': 'STL wordt gegenereerd…',
  'download.done': 'STL is gedownload.',
  'download.missing': 'Kant {side} heeft nog geen muziek.',

  'share.button': 'Deel in de galerij',
  'share.h': 'Deel je plaat in de galerij',
  'share.intro': 'Er wordt een openbaar GitHub-issue geopend met je plaat. Je hebt een GitHub-account nodig en moet daar zelf op "Submit new issue" klikken.',
  'share.what': 'Gedeeld: titel, artiest, opmerking, tempo, sectie, instellingen en het pinpatroon. Niet gedeeld: je MIDI- of MP3-bestand of audio.',
  'share.copyright': 'Het pinpatroon is de melodie van het nummer. Deel alleen muziek die je mag delen; de beheerder kan platen uit de galerij verwijderen.',
  'share.title': 'Titel',
  'share.artist': 'Artiest of bron (optioneel)',
  'share.note': 'Opmerking (optioneel)',
  'share.consent': 'Ik mag dit delen en begrijp dat het openbaar is.',
  'share.cancel': 'Sluiten',
  'share.submit': 'Doorgaan naar GitHub',
  'share.opened': 'GitHub is geopend in een nieuw tabblad. Klik daar op "Submit new issue".',
  'share.pasteRecipe': 'Het recept is te lang voor de link en staat op je klembord. GitHub is geopend: plak het in het veld "Recept / Recipe" en klik op "Submit new issue".',
  'share.copyFailed': 'Het recept is te lang om via een link te delen en kopiëren naar het klembord is mislukt.',

  'gallery.h': 'Galerij met gedeelde platen',
  'gallery.intro': 'Platen die andere gebruikers hebben gedeeld. Je kunt de STL opnieuw laten genereren en downloaden.',
  'gallery.loading': 'Galerij wordt geladen…',
  'gallery.empty': 'Er zijn nog geen platen gedeeld.',
  'gallery.error': 'De galerij kon niet worden geladen.',
  'gallery.sides': 'kanten: {count}',
  'gallery.pins': 'pinnen: {count}',
  'gallery.download': 'STL downloaden',

  'err.tooBig': 'Dit bestand is te groot (maximaal 40 MB).',
  'err.unsupported': 'Alleen MIDI (.mid, .midi) en MP3 (.mp3) worden ondersteund.',
  'err.mp3Read': 'Het MP3-bestand kon niet worden gelezen.',
  'err.mp3NoNotes': 'Er zijn geen herkenbare noten gevonden in dit MP3-bestand.',
  'err.midiNoNotes': 'Geen noten gevonden in dit MIDI-bestand.',
  'err.midiTooMany': 'Dit MIDI-bestand bevat te veel noten.',
  'err.sideCount': 'Geef 1 of 2 kanten op.',
  'err.tooManyPins': 'Kant {n}: te veel pinnen.',
  'err.sideProblem': 'Kant {n}: {detail}',
  'err.pinInvalid': 'Ongeldige pin: slot {slot}, hoek {angle}',
  'err.pinAngle': 'Hoek buiten 0-360: {angle}',
  'err.pinGap': 'Pinnen te dicht op elkaar op slot {slot}',
  'err.font': 'Het lettertype kon niet worden geladen.',
  'err.recipeInvalid': 'Ongeldig recept.',
  'err.recipeVersion': 'Onbekende receptversie.',
  'err.recipeEmpty': 'Het recept bevat geen pinnen.',
  'err.worker': 'Er ging iets mis in de achtergrondtaak.',
  'err.unknown': 'Er ging iets mis.',
};

const en = {
  'app.title': 'Fisher Price 2203 – record maker',
  'header.title': 'Fisher Price music box record maker',
  'header.sub': 'record player 2203',
  'header.double': 'Double-sided record',
  'lang.label': 'Language',
  'lang.switch': 'Nederlands',
  'side.a': 'Side A',
  'side.b': 'Side B',

  'upload.h': '1. Choose music',
  'upload.drop': 'Drop a MIDI or MP3 file here, or click to choose one',
  'upload.mp3hint': 'MP3 recognition follows the dominant pitch and works best with a single melody. MIDI gives the best result.',
  'upload.analyzing': 'Analysing "{name}"…',
  'upload.found': 'Found {count} notes in "{name}" ({seconds} s).',
  'upload.dropSide': 'Side {side}: {name} — click or drop to choose another file',
  'upload.dropSideEmpty': 'Side {side}: drop a MIDI or MP3 file here, or click to choose one',
  'track.percussion': 'percussion',
  'track.n': 'Track {n}',
  'track.melody': 'Detected melody',

  'editor.h': '2. Choose a section',
  'editor.hint': 'Drag across the piano roll to select a section. Everything to the right of the red line no longer fits on the record.',
  'editor.zoom': 'Zoom',
  'editor.position': 'Position',
  'editor.start': 'Start (s)',
  'editor.end': 'End (s)',
  'editor.tempo': 'Tempo',
  'editor.transpose': 'Transposition',
  'editor.auto': 'automatic',
  'editor.semitones': 'semitones',
  'editor.shiftAuto': '(automatic {shift})',
  'editor.title': 'Title on the record',
  'editor.titlePlaceholder': 'Title (raised in the centre)',
  'hint.tempo': '100% = original speed. Higher = faster and so more music on the record; lower = slower and less music.',
  'hint.transpose': 'Automatic picks the best shift for the 16 available tones; turn it off to choose yourself.',
  'hint.settings': 'Only change these if the record sounds different than expected on your player (see the test record).',
  'hint.testDisc': 'The test record plays all 16 tones one by one from low to high. Print it to check your player.',
  'help.summary': 'How does it work?',
  'editor.settings': 'Player settings',
  'editor.rotation': 'Seconds per revolution',
  'editor.gap': 'Minimum space between pins (mm)',
  'editor.reverse': 'Reverse rotation direction',
  'roll.limit': 'record limit',
  'capacity.text': 'Selected: {used} s of a maximum of {max} s at tempo {tempo}% ({pct}% of the record used)',
  'warn.limit': 'Limit reached: the selection is longer than the record. {cut} notes after the red line will not fit on the record. Increase the tempo or shorten the section.',
  'warn.dropped': '{count} notes were left out because the pins would be too close together (grey with red outline). Lower the tempo to keep them.',

  'play.h': '3. Listen and make',
  'play.play': '▶ Play',
  'play.stop': '■ Stop',
  'play.download': '⬇ Download STL',
  'play.testDisc': 'Download test record (scale)',
  'play.summary': '{pins} pins on side {side}. {adjusted} notes were adjusted to the available tones.',
  'download.generating': 'Generating STL…',
  'download.done': 'STL downloaded.',
  'download.missing': 'Side {side} has no music yet.',

  'share.button': 'Share in the gallery',
  'share.h': 'Share your record in the gallery',
  'share.intro': 'A public GitHub issue is opened with your record. You need a GitHub account and have to click "Submit new issue" there yourself.',
  'share.what': 'Shared: title, artist, note, tempo, section, settings and the pin pattern. Not shared: your MIDI or MP3 file or any audio.',
  'share.copyright': 'The pin pattern is the melody of the song. Only share music you are allowed to share; the maintainer can remove records from the gallery.',
  'share.title': 'Title',
  'share.artist': 'Artist or source (optional)',
  'share.note': 'Note (optional)',
  'share.consent': 'I am allowed to share this and understand it is public.',
  'share.cancel': 'Close',
  'share.submit': 'Continue to GitHub',
  'share.opened': 'GitHub was opened in a new tab. Click "Submit new issue" there.',
  'share.pasteRecipe': 'The recipe is too long for the link and is on your clipboard. GitHub was opened: paste it into the "Recept / Recipe" field and click "Submit new issue".',
  'share.copyFailed': 'The recipe is too long to share through a link and copying it to the clipboard failed.',

  'gallery.h': 'Gallery of shared records',
  'gallery.intro': 'Records shared by other users. You can have the STL regenerated and download it.',
  'gallery.loading': 'Loading the gallery…',
  'gallery.empty': 'No records have been shared yet.',
  'gallery.error': 'The gallery could not be loaded.',
  'gallery.sides': 'sides: {count}',
  'gallery.pins': 'pins: {count}',
  'gallery.download': 'Download STL',

  'err.tooBig': 'This file is too large (maximum 40 MB).',
  'err.unsupported': 'Only MIDI (.mid, .midi) and MP3 (.mp3) files are supported.',
  'err.mp3Read': 'The MP3 file could not be read.',
  'err.mp3NoNotes': 'No recognisable notes were found in this MP3 file.',
  'err.midiNoNotes': 'No notes found in this MIDI file.',
  'err.midiTooMany': 'This MIDI file contains too many notes.',
  'err.sideCount': 'Provide 1 or 2 sides.',
  'err.tooManyPins': 'Side {n}: too many pins.',
  'err.sideProblem': 'Side {n}: {detail}',
  'err.pinInvalid': 'Invalid pin: slot {slot}, angle {angle}',
  'err.pinAngle': 'Angle outside 0-360: {angle}',
  'err.pinGap': 'Pins too close together on slot {slot}',
  'err.font': 'The font could not be loaded.',
  'err.recipeInvalid': 'Invalid recipe.',
  'err.recipeVersion': 'Unknown recipe version.',
  'err.recipeEmpty': 'The recipe contains no pins.',
  'err.worker': 'Something went wrong in the background task.',
  'err.unknown': 'Something went wrong.',
};

export const dictionaries = { nl, en };

function detect() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch {
    // storage unavailable: fall back to the browser language
  }
  return (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').toLowerCase().startsWith('nl') ? 'nl' : 'en';
}

let lang = detect();
const listeners = [];
// Messages shown in the UI are remembered as { id, key, params } so they can be re-rendered on language change.
const messages = new Map();

export const getLang = () => lang;
export const onLangChange = (fn) => listeners.push(fn);

// Params that are themselves errors/messages ({ key, params }) are translated recursively.
export function t(key, params = {}, fallback) {
  const text = dictionaries[lang][key] ?? fallback ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => {
    const value = params[name];
    if (value && typeof value === 'object' && 'key' in value) return t(value.key, value.params, value.message);
    return value ?? '';
  });
}

// Translates an error that may carry key/params (AppError) or only a message.
export function tError(err) {
  return err?.key ? t(err.key, err.params, err.message) : err?.message || t('err.unknown');
}

export function formatNumber(value, digits = 1) {
  return value.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// Shows a translatable message in an element and keeps it up to date when the language changes.
export function setMessage(element, key, params) {
  if (!key) {
    messages.delete(element);
    element.textContent = '';
    return;
  }
  messages.set(element, { key, params });
  element.textContent = t(key, params);
}

export function setErrorMessage(element, err) {
  messages.set(element, { err });
  element.textContent = tError(err);
}

export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  document.title = t('app.title');
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr.trim(), t(key.trim()));
    }
  }
  for (const [element, m] of messages) element.textContent = m.err ? tError(m.err) : t(m.key, m.params);
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore: preference simply is not remembered
  }
  applyStatic();
  for (const fn of listeners) fn(lang);
}
