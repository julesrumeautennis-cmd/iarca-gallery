// Collection entries can be inspected as photographs while their relief is being prepared.
const get = id => document.getElementById(id);
const viewer = get('photograph'), image = get('enlargement'), pane = image.parentElement;
const action = get('card-view'), standard = action.innerHTML;
const plus = get('enlarge-more'), minus = get('enlarge-less'), fit = get('enlarge-fit');
const lens = '<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M7 10h6m-3-3v6m5-1 6 6"/></svg>';
let zoom = 1, drag;

export function setCard(entry) {
  action.innerHTML = entry.photoOnly ? lens + 'Enlarge photo' : standard;
  get('artwork-description').textContent = entry.description || '';
}

function resize(value, u = .5, v = .5) {
  if (!viewer.open || !image.naturalWidth) return;
  const w = pane.clientWidth, h = pane.clientHeight;
  const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
  const maximum = Math.max(2, Math.min(6, 1.5 / scale));
  zoom = Math.max(1, Math.min(maximum, value));
  image.style.width = Math.floor(scale * zoom * image.naturalWidth) + 'px';
  image.style.height = Math.floor(scale * zoom * image.naturalHeight) + 'px';
  pane.scrollLeft = u * pane.scrollWidth - w / 2;
  pane.scrollTop = v * pane.scrollHeight - h / 2;
  plus.disabled = zoom >= maximum;
  minus.disabled = fit.disabled = zoom <= 1;
  pane.classList.toggle('zoomed', zoom > 1);
}
function step(factor) {
  resize(zoom * factor, (pane.scrollLeft + pane.clientWidth / 2) / pane.scrollWidth,
    (pane.scrollTop + pane.clientHeight / 2) / pane.scrollHeight);
}
plus.onclick = () => step(1.5);
minus.onclick = () => step(1 / 1.5);
fit.onclick = () => resize(1);
viewer.onkeydown = e => {
  if (['+', '='].includes(e.key)) step(1.5);
  else if (e.key === '-') step(1 / 1.5);
  else if (['0', 'Home'].includes(e.key)) resize(1);
  else return;
  e.preventDefault();
};
pane.onpointerdown = e => {
  if (e.pointerType !== 'mouse' || e.button !== 0 || zoom <= 1) return;
  pane.setPointerCapture(e.pointerId);
  drag = {x: pane.scrollLeft + e.clientX, y: pane.scrollTop + e.clientY};
};
pane.onpointermove = e => {
  if (drag) pane.scrollTo(drag.x - e.clientX, drag.y - e.clientY);
};
pane.onlostpointercapture = () => { drag = null; };
new ResizeObserver(() => resize(zoom)).observe(pane);
viewer.oncancel = e => { e.preventDefault(); history.back(); };
get('enlarge-back').onclick = () => history.back();

export function closePhotograph() {
  if (viewer.open) viewer.close();
}
export function openPhotograph(entry, record) {
  if (record) history.pushState({view: 'zoom', artwork: entry.id, from: 'catalogue'}, '', '#artwork/' + entry.id + '/zoom');
  image.alt = entry.title;
  image.onload = () => resize(1.5);
  image.src = get('card-photo').getAttribute('src');
  viewer.setAttribute('aria-label', entry.title + ' — enlarged photograph');
  if (!viewer.open) viewer.showModal();
  resize(1.5);
  get('enlarge-back').focus({preventScroll: true});
}
