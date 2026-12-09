import { jsPDF } from 'jspdf';
import './style.css';
import { blankState, normalizeState, validateEvent, filenameFor } from './model.mjs';
import { renderPoster, renderAgendaPages } from './render.js';
import { getAsset, setAsset, deleteAsset, readImage, loadImage } from './storage.js';

const $ = id => document.getElementById(id);
const form = $('event-form');
const status = $('status');
const fields = ['title', 'organizer', 'category', 'date', 'startTime', 'endTime', 'timezone', 'locationType', 'venue', 'onlineLink', 'locationNote', 'description', 'contact', 'callToAction', 'accent'];
const draftKey = 'yawmatic-moments-draft-v1';
let state = blankState();
let previewType = 'poster';
let images = { photo: null, logo: null };
let imageData = { photo: null, logo: null };
let framePending = false;

try { state = normalizeState(JSON.parse(localStorage.getItem(draftKey))); } catch {}

function say(message, success = false) {
  status.textContent = message;
  status.classList.toggle('success', success);
}

function persist() {
  try { localStorage.setItem(draftKey, JSON.stringify(state)); $('save-state').textContent = 'Saved on this device'; }
  catch { $('save-state').textContent = 'Draft cannot be saved in this browser'; }
}

function applyForm() {
  for (const key of fields) if ($(key)) $(key).value = state[key] ?? '';
  $('accent-value').textContent = state.accent.toUpperCase();
  updateLocation();
  document.querySelectorAll('[data-template]').forEach(button => {
    const selected = button.dataset.template === state.template;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  renderAgendaList();
  schedulePreview();
}

function collectForm() {
  for (const key of fields) state[key] = $(key).value;
  updateLocation();
  persist();
  schedulePreview();
  say('');
}

function updateLocation() {
  const online = $('locationType').value === 'online';
  $('online-field').hidden = !online;
  $('venue-field').hidden = online;
  $('venue').required = !online;
  $('onlineLink').required = online;
}

function renderAgendaList() {
  const list = $('agenda-list');
  list.replaceChildren();
  state.agenda.forEach((row, index) => {
    const item = document.createElement('div');
    item.className = 'agenda-item';
    item.dataset.id = row.id;
    item.innerHTML = `<div class="agenda-head"><strong>Item ${index + 1}</strong><div class="agenda-controls"><button type="button" data-action="up" aria-label="Move item ${index + 1} up" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-action="down" aria-label="Move item ${index + 1} down" ${index === state.agenda.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="remove-row" data-action="remove" aria-label="Remove item ${index + 1}">Remove</button></div></div><div class="agenda-fields"><label>Time<input type="time" data-key="time" /></label><label>Activity<input maxlength="100" data-key="title" placeholder="e.g. Doors open" /></label><label>Details (optional)<input maxlength="160" data-key="note" placeholder="A short note for guests" /></label></div>`;
    for (const key of ['time', 'title', 'note']) item.querySelector(`[data-key="${key}"]`).value = row[key] || '';
    list.append(item);
  });
}

function schedulePreview() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(() => {
    framePending = false;
    try {
      const canvas = $('preview-canvas');
      if (previewType === 'poster') {
        renderPoster(canvas, state, images, 'post');
        canvas.setAttribute('aria-label', 'Live event poster preview');
      } else {
        const firstPage = renderAgendaPages(state, images)[0];
        canvas.width = firstPage.width; canvas.height = firstPage.height;
        canvas.getContext('2d').drawImage(firstPage, 0, 0);
        canvas.setAttribute('aria-label', 'Live agenda preview, first page');
      }
    } catch { say('Preview could not be drawn. Try a different image or refresh the page.'); }
  });
}

function validate() {
  const error = validateEvent(state);
  document.querySelectorAll('[aria-invalid="true"]').forEach(el => el.removeAttribute('aria-invalid'));
  if (!error) return true;
  say(error.message);
  let target = error.field === 'agenda'
    ? [...document.querySelectorAll('.agenda-item')].find(el => el.dataset.id === error.id)?.querySelector('[data-key="title"]')
    : $(error.field);
  if (target) { target.setAttribute('aria-invalid', 'true'); target.focus(); }
  return false;
}

async function readyForExport() {
  if (!validate()) return false;
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('800 108px Syne'),
    document.fonts.load('700 32px "DM Sans"')
  ]);
  return true;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function exportPng(format) {
  if (!await readyForExport()) return;
  try {
    const canvas = renderPoster(document.createElement('canvas'), state, images, format);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('PNG export was not available.');
    downloadBlob(blob, filenameFor(state.title, `${format}-poster.png`));
    say(`${format === 'post' ? 'Post' : 'Story'} PNG is ready to save.`, true);
  } catch (error) { say(error.message || 'The image could not be exported.'); }
}

async function exportPdf() {
  if (!await readyForExport()) return;
  try {
    say('Preparing your PDF…', true);
    const poster = renderPoster(document.createElement('canvas'), state, images, 'a4');
    const agenda = renderAgendaPages(state, images);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.addImage(poster.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, 210, 297);
    for (const page of agenda) {
      pdf.addPage();
      pdf.addImage(page.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, 297);
    }
    if (state.locationType === 'online' && state.onlineLink) {
      for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
        pdf.setPage(page);
        pdf.link(0, 0, 210, 297, { url: state.onlineLink });
      }
    }
    downloadBlob(pdf.output('blob'), filenameFor(state.title, 'poster-and-agenda.pdf'));
    say(`PDF ready: poster and ${agenda.length} agenda page${agenda.length === 1 ? '' : 's'}.`, true);
  } catch (error) { say(error.message || 'The PDF could not be created. Try a smaller photo.'); }
}

async function handleAsset(kind, file) {
  if (!file) return;
  try {
    say('Preparing image…', true);
    const data = await readImage(file, kind === 'logo' ? 800 : 2000, kind === 'logo');
    const image = await loadImage(data);
    imageData[kind] = data;
    images[kind] = image;
    $(kind).value = '';
    document.querySelector(`[data-remove-asset="${kind}"]`).hidden = false;
    try { await setAsset(kind, data); say('Image added and saved on this device.', true); }
    catch { say('Image added for this visit. Browser storage is unavailable, so export a backup.'); }
    schedulePreview();
  } catch (error) { $(kind).value = ''; say(error.message || 'The image could not be added.'); }
}

async function restoreAssets() {
  for (const kind of ['photo', 'logo']) {
    try {
      const data = await getAsset(kind);
      if (data) {
        imageData[kind] = data;
        images[kind] = await loadImage(data);
        document.querySelector(`[data-remove-asset="${kind}"]`).hidden = false;
      }
    } catch {}
  }
  schedulePreview();
}

function safeImage(data) {
  return typeof data === 'string' && data.length < 18_000_000 && /^data:image\/(png|jpeg|webp);base64,/.test(data) ? data : null;
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => { if (event.target.type !== 'file') collectForm(); });
form.addEventListener('change', event => { if (event.target.type !== 'file') collectForm(); });
$('agenda-list').addEventListener('input', event => {
  const key = event.target.dataset.key;
  const id = event.target.closest('.agenda-item')?.dataset.id;
  const row = state.agenda.find(item => item.id === id);
  if (row && ['time', 'title', 'note'].includes(key)) {
    row[key] = event.target.value;
    persist(); schedulePreview(); say('');
  }
});
$('agenda-list').addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const index = state.agenda.findIndex(row => row.id === button.closest('.agenda-item')?.dataset.id);
  if (index < 0) return;
  if (button.dataset.action === 'remove') state.agenda.splice(index, 1);
  if (button.dataset.action === 'up' && index > 0) [state.agenda[index - 1], state.agenda[index]] = [state.agenda[index], state.agenda[index - 1]];
  if (button.dataset.action === 'down' && index < state.agenda.length - 1) [state.agenda[index + 1], state.agenda[index]] = [state.agenda[index], state.agenda[index + 1]];
  renderAgendaList(); persist(); schedulePreview();
});
$('add-agenda').addEventListener('click', () => {
  if (state.agenda.length >= 40) { say('An agenda can contain up to 40 items.'); return; }
  state.agenda.push({ id: crypto.randomUUID(), time: '', title: '', note: '' });
  renderAgendaList(); persist(); schedulePreview();
  $('agenda-list').lastElementChild.querySelector('[data-key="time"]').focus();
});
document.querySelectorAll('[data-template]').forEach(button => button.addEventListener('click', () => {
  state.template = button.dataset.template;
  document.querySelectorAll('[data-template]').forEach(item => {
    const selected = item === button;
    item.classList.toggle('selected', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  persist(); schedulePreview();
}));
for (const kind of ['photo', 'logo']) {
  $(kind).addEventListener('change', event => handleAsset(kind, event.target.files[0]));
  document.querySelector(`[data-remove-asset="${kind}"]`).addEventListener('click', async () => {
    imageData[kind] = null; images[kind] = null;
    document.querySelector(`[data-remove-asset="${kind}"]`).hidden = true;
    try { await deleteAsset(kind); say('Image removed.', true); }
    catch { say('Image removed from this view. Browser storage may still contain the old file.'); }
    schedulePreview();
  });
}
for (const [type, other] of [['poster', 'agenda'], ['agenda', 'poster']]) {
  $(`preview-${type}`).addEventListener('click', () => {
    previewType = type;
    $(`preview-${type}`).classList.add('active');
    $(`preview-${type}`).setAttribute('aria-pressed', 'true');
    $(`preview-${other}`).classList.remove('active');
    $(`preview-${other}`).setAttribute('aria-pressed', 'false');
    $('preview-format').textContent = type === 'poster' ? 'Social post · 1080 × 1350' : 'A4 agenda · PDF page';
    schedulePreview();
  });
}
$('download-post').addEventListener('click', () => exportPng('post'));
$('download-story').addEventListener('click', () => exportPng('story'));
$('download-pdf').addEventListener('click', exportPdf);
$('export-backup').addEventListener('click', () => {
  const content = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), state, assets: imageData });
  downloadBlob(new Blob([content], { type: 'application/json' }), filenameFor(state.title, 'moments-backup.json'));
  say('Backup file is ready to save.', true);
});
$('import-backup').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) { say('Choose a backup under 25 MB.'); event.target.value = ''; return; }
  try {
    const data = JSON.parse(await file.text());
    if (data.version !== 1 || !data.state || typeof data.state !== 'object') throw Error('This is not a Yawmatic Moments backup.');
    const newState = normalizeState(data.state);
    const newData = { photo: safeImage(data.assets?.photo), logo: safeImage(data.assets?.logo) };
    const newImages = { photo: await loadImage(newData.photo), logo: await loadImage(newData.logo) };
    state = newState; imageData = newData; images = newImages;
    for (const kind of ['photo', 'logo']) {
      document.querySelector(`[data-remove-asset="${kind}"]`).hidden = !newData[kind];
      try { if (newData[kind]) await setAsset(kind, newData[kind]); else await deleteAsset(kind); } catch {}
    }
    applyForm(); persist(); say('Backup imported. Review the event before downloading.', true);
  } catch (error) { say(error.message || 'The backup could not be imported.'); }
  event.target.value = '';
});
$('start-fresh').addEventListener('click', async () => {
  if (!window.confirm('Start a new event? This replaces the draft saved in this browser. Export a backup first if you need it.')) return;
  state = blankState(); imageData = { photo: null, logo: null }; images = { photo: null, logo: null };
  for (const kind of ['photo', 'logo']) {
    document.querySelector(`[data-remove-asset="${kind}"]`).hidden = true;
    try { await deleteAsset(kind); } catch {}
  }
  applyForm(); persist(); say('New event ready.', true);
});

$('year').textContent = new Date().getFullYear();
applyForm();
restoreAssets();
document.fonts.ready.then(schedulePreview);
