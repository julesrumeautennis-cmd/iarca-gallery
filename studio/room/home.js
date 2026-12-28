// Route the catalogue, direct painting links, and the two rooms independently.
// The room stays mounted while a visitor examines a painting.
import records from './artwork-records.json';
import verified from './verified-works.json';
import {beginArtwork, closeArtwork, openingError, releaseCard} from './opening.js';
import {createCatalogue} from './catalogue.js';
import {openPhotograph, closePhotograph} from 'gallery-photograph';

const el = id => document.getElementById(id);
const entries = JSON.parse(el('catalogue-data').textContent);
for (const entry of entries) {
  const record = records[entry.id], checked = verified[entry.id];
  entry.record = record;
  entry.title = checked?.title || record?.title || entry.title;
  entry.listing = checked?.listing;
  entry.inches = checked?.inches;
  entry.detail = checked?.detail;
  entry.detail2 = checked?.detail2;
  if (!entry.photoOnly) entry.hd ||= 'viewers/' + entry.id + '/red/';
}
window.iarcaCatalogue = entries;
const card = el('work-dialog'), preview = el('collection-preview');
const host = el('gallery'), status = el('room-status');
const locationIsRoom = () => /^#(?:chelsea|sara|walk|collection|stop-\d+|work-[\w-]+)$/.test(location.hash);
const back = preview.querySelector('.preview-back');
const scripts = new Map();
function lazy(file, key) {
  if (!scripts.has(key)) {
    const job = new Promise((resolve, reject) => {
      const node = document.createElement('script');
      node.fetchPriority = 'high';
      node.onerror = () => { node.remove(); reject(new Error('Could not open the viewer.')); };
      node.onload = () => window[key] ? resolve(window[key]) : node.onerror();
      node.src = file;
      document.body.append(node);
    });
    job.catch(() => scripts.delete(key));
    scripts.set(key, job);
  }
  return scripts.get(key);
}

let room, pending, origin, request = 0;
const ui = createCatalogue({works:entries, entries, onEnter:() => openRoom(true), onInspect:inspect, onBrowse:browse});
window.galleryUI = ui;

function hidePreview() {
  request++;
  origin = null;
  closeArtwork();
  window.collectionViewer?.close();
  if (preview.open) preview.close();
  room?.dismiss();
}
function browse() {
  pending = null;
  hidePreview();
  room?.dispose();
  room = null;
  ui.showCatalogue();
  document.title = 'Iarca Gallery — Collection';
  if (location.hash && location.hash !== '#work-grid') history.pushState(null, '', location.pathname + location.search);
}
async function openRoom(push) {
  if (push) history.pushState(null, '', '#chelsea');
  if (room || pending) return;
  hidePreview();
  ui.closeCard();
  ui.showGallery();
  document.title = 'Iarca Gallery — Chelsea and Sara Hildén';
  status.hidden = false;
  status.textContent = 'Opening the gallery…';
  const token = pending = {};
  try {
    const api = await lazy('visite.js', 'iarcaRooms');
    if (pending !== token || !locationIsRoom()) return;
    room = api.mount(el('room-mount'), entries, (id, replace = false) => {
      if (replace) history.replaceState({artwork:id, view:'3d', from:'gallery'}, '', location.href);
      inspect(entries.findIndex(w => w.id === id), 'gallery', !replace);
    }, browse);
    status.hidden = true;
    const state = history.state;
    if (state?.from === 'gallery' && state.view === '3d') inspect(entries.findIndex(w => w.id === state.artwork), 'gallery', false);
  } catch (error) {
    if (pending !== token) return;
    console.error(error);
    status.textContent = 'The gallery could not open. ';
    const retry = document.createElement('button');
    retry.textContent = 'Try again';
    retry.onclick = () => openRoom(false);
    const exit = document.createElement('button');
    exit.textContent = 'Back to collection';
    exit.onclick = browse;
    status.append(retry, exit);
  } finally { if (pending === token) pending = null; }
}
async function inspect(index, from, record = true) {
  const entry = entries[index];
  if (!entry) return;
  if (entry.photoOnly) return openPhotograph(entry, record);
  const token = ++request;
  if (record) history.pushState({artwork:entry.id, view:'3d', from}, '', from === 'catalogue' ? '#artwork/' + entry.id + '/3d' : location.href);
  origin = {index, from};
  if (from === 'gallery') {
    // The native renderer uses this upright canvas while the relief tiles arrive.
    const picture = el('card-photo');
    picture.onerror = () => { picture.onerror = null; picture.src = entry.photo; };
    picture.src = 'motion/' + entry.id + '-front.webp';
    room.present(entry);
  }
  el('preview-title').textContent = entry.title;
  if (!preview.open) preview.showModal();
  const pack = beginArtwork(entry);
  try {
    const viewer = await lazy('collection.js', 'collectionViewer');
    if (request === token) await viewer.open(entry, pack);
  } catch (error) { if (request === token) openingError(error); }
}
back.onclick = () => history.state?.view === '3d' ? history.back() : hidePreview();
preview.addEventListener('cancel', e => { if (e.target === preview) { e.preventDefault(); back.click(); } });
preview.addEventListener('keydown', e => e.stopPropagation());
preview.querySelector('.viewer-error button').onclick = () => {
  if (origin) {
    window.collectionViewer?.close();
    inspect(origin.index, origin.from, false);
  }
};
card.addEventListener('close', () => { if (!card.open) releaseCard(); });

function route() {
  const state = history.state;
  if (state?.view !== 'zoom') closePhotograph();
  if (locationIsRoom()) {
    if (!room) void openRoom(false);
    else if (state?.from === 'gallery' && state.view === '3d') {
      inspect(entries.findIndex(w => w.id === state.artwork), 'gallery', false);
    } else if (preview.open) hidePreview();
    return;
  }
  if (!ui.inCatalogue) {
    pending = null;
    hidePreview();
    room?.dispose();
    room = null;
    ui.showCatalogue();
    document.title = 'Iarca Gallery — Collection';
  }
  // Give shared photo and inspection links the same Back steps as a visit from the grid.
  const direct = location.hash.match(/^#artwork\/([\w-]+)\/(3d|photo|zoom)$/);
  if (direct && state?.artwork !== direct[1]) {
    const index = entries.findIndex(entry => entry.id === direct[1]);
    if (index >= 0) {
      history.replaceState(null, '', location.pathname + location.search);
      ui.openCard(index, 'catalogue');
      if (direct[2] !== 'photo') inspect(index, 'catalogue');
      return;
    }
  }
  const i = entries.findIndex(w => w.id === state?.artwork);
  if (i >= 0 && state.view === 'photo') {
    if (preview.open) hidePreview();
    if (!card.open) ui.openCard(i, 'catalogue', false);
    return;
  }
  if (i >= 0 && (state.view === '3d' || state.view === 'zoom')) {
    if (!card.open) ui.openCard(i, 'catalogue', false);
    inspect(i, 'catalogue', false);
    return;
  }
  if (preview.open) hidePreview();
  if (card.open) ui.closeCard();
}
window.addEventListener('popstate', route);
route();
