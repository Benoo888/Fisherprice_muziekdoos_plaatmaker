import tonejsMidi from '@tonejs/midi';

const { Midi } = tonejsMidi;

const MAX_NOTES = 20000;

// Parses a MIDI file into a flat note list. Notes: { t, d, m, v, tr } (seconds, MIDI number, 0-1, track index).
export function analyzeMidi(buffer) {
  const midi = new Midi(buffer);
  const tracks = [];
  const notes = [];
  midi.tracks.forEach((track, index) => {
    if (!track.notes.length) return;
    const percussion = track.instrument?.percussion || track.channel === 9;
    tracks.push({
      id: index,
      name: track.name || track.instrument?.name || `Spoor ${index + 1}`,
      noteCount: track.notes.length,
      percussion,
    });
    if (percussion) return;
    for (const n of track.notes) {
      notes.push({ t: round(n.time), d: round(n.duration), m: n.midi, v: round(n.velocity), tr: index });
    }
  });
  if (!notes.length) throw new Error('Geen noten gevonden in dit MIDI-bestand.');
  if (notes.length > MAX_NOTES) throw new Error('Dit MIDI-bestand bevat te veel noten.');
  notes.sort((a, b) => a.t - b.t || a.m - b.m);
  return { kind: 'midi', duration: round(midi.duration), tracks, notes };
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}
