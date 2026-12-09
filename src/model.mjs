const TEMPLATES = new Set(['editorial', 'night', 'frame']);
const FIELDS = {
  title: 100, organizer: 70, category: 40, date: 10, startTime: 5, endTime: 5,
  timezone: 50, locationType: 10, venue: 100, onlineLink: 300,
  locationNote: 120, description: 240, contact: 100, callToAction: 42
};

export function blankState() {
  let zone = 'Asia/Kolkata';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || zone; } catch {}
  return {
    title: '', organizer: '', category: 'Gathering', date: '', startTime: '',
    endTime: '', timezone: zone, locationType: 'venue', venue: '',
    onlineLink: '', locationNote: '', description: '', contact: '',
    callToAction: 'Join us', template: 'editorial', accent: '#ff5a1f', agenda: []
  };
}

export function normalizeState(input) {
  const result = blankState();
  if (!input || typeof input !== 'object') return result;
  for (const [key, limit] of Object.entries(FIELDS)) {
    if (typeof input[key] === 'string') result[key] = input[key].slice(0, limit);
  }
  if (!['venue', 'online'].includes(result.locationType)) result.locationType = 'venue';
  if (!TEMPLATES.has(input.template)) result.template = 'editorial';
  else result.template = input.template;
  if (/^#[0-9a-f]{6}$/i.test(input.accent || '')) result.accent = input.accent.toLowerCase();
  if (Array.isArray(input.agenda)) {
    result.agenda = input.agenda.slice(0, 40).map(row => ({
      id: typeof row?.id === 'string' ? row.id.slice(0, 80) : '',
      time: typeof row?.time === 'string' ? row.time.slice(0, 5) : '',
      title: typeof row?.title === 'string' ? row.title.slice(0, 100) : '',
      note: typeof row?.note === 'string' ? row.note.slice(0, 160) : ''
    }));
  }
  return result;
}

export function validAgenda(state) {
  return (state.agenda || []).filter(row => row.title.trim() && row.time);
}

export function validateEvent(state) {
  if (!state.title.trim()) return { field: 'title', message: 'Add an event title before downloading.' };
  if (!state.organizer.trim()) return { field: 'organizer', message: 'Add the organizer name before downloading.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.date) || !dateParts(state.date)) return { field: 'date', message: 'Choose a valid event date.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(state.startTime)) return { field: 'startTime', message: 'Choose a start time.' };
  if (state.endTime && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(state.endTime) || state.endTime <= state.startTime)) {
    return { field: 'endTime', message: 'The end time must be later than the start time.' };
  }
  if (state.locationType === 'online') {
    try {
      const url = new URL(state.onlineLink);
      if (!['http:', 'https:'].includes(url.protocol)) throw Error();
    } catch { return { field: 'onlineLink', message: 'Enter a complete https:// meeting or registration link.' }; }
  } else if (!state.venue.trim()) return { field: 'venue', message: 'Add the venue name before downloading.' };
  const incomplete = (state.agenda || []).find(row => (row.time || row.title.trim() || row.note.trim()) && (!row.time || !row.title.trim()));
  if (incomplete) return { field: 'agenda', id: incomplete.id, message: 'Complete the time and title for each agenda item, or remove the unfinished item.' };
  return null;
}

function dateParts(date) {
  const [y, m, d] = date.split('-').map(Number);
  const value = new Date(y, m - 1, d, 12);
  return value.getFullYear() === y && value.getMonth() === m - 1 && value.getDate() === d;
}

export function dateLabel(date, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!date || !dateParts(date)) return 'Date to be announced';
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en', options).format(new Date(y, m - 1, d, 12));
}

export function timeLabel(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return 'Time to be announced';
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function filenameFor(title, suffix) {
  const base = (title || 'event').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'event';
  return `${base}-${suffix}`;
}
