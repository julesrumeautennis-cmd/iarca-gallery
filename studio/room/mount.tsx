import {createRoot} from 'react-dom/client';
import {GuidedTour} from 'tour-ui';
import {data, IARCA_LAYOUT as layout} from 'room-data';
import {Inspection} from './Inspection';

const style = document.createElement('style');
style.textContent = ROOM_STYLES;
document.head.append(style);
const {tour, installed, studio} = data;
const isNumber = (name:string) => /^DSC[-_ ]?\d+$/i.test(name);
const centimeter = (inch:number) => Math.round(inch * 25.4) / 10;
const byId = list => new Map(list.map(w => [w.id,w]));
const records = byId(studio);

function label(entry) {
  const {id,listing,inches,description,thumbnail,record} = entry;
  const source = records.get(id);
  const title = !isNumber(entry.title) ? entry.title : 'Untitled';
  let titleNote = title === 'Untitled' ? 'No title is confirmed for this painting.'
    : listing ? "Title from the artist’s listing." : 'Title from the studio catalogue.';
  if (source && !source.provisional && !isNumber(source.studioTitle) && source.studioTitle !== title) {
    titleNote += ' The studio catalogue calls it "' + source.studioTitle + '".';
  }
  const size = inches ? inches.join(' by ') + ' in (' + inches.map(centimeter).join(' by ') + ' cm)' : null;
  const studioSize = /studio/i.test(source?.sizeEvidence || '') || !listing;
  const sizeNote = !size ? 'No record confirms its size. The model dimensions are provisional.'
    : (studioSize ? 'Size from the studio’s records.' : 'Size from the artist’s listing.') + ' Not measured by us.';
  const i = tour.indexOf(id);
  return {id,title,titleNote,size,sizeNote,description,medium:record?.medium,listing,thumbUrl:data.thumbs[id] || thumbnail,stop:i < 0 ? null : i};
}

function mount(host, entries, inspect, exit) {
  const works = entries.map(label), labels = byId(works);
  const rooms = layout.rooms.map(({id,name}) => ({id,name}));
  const hangs = installed.map(({id,room,wall,anchor:[x,y,z],yaw,canvas:[widthM,heightM]}) => {
    const work = labels.get(id);
    return {id,room:rooms[room-1].id,wall,anchor:{x,y,z},yaw,widthM,heightM,frameM:.0085,
      modelUrl:'room/'+id+'.glb', wallUrl:"motion/"+id+"-front.webp", thumbUrl:work.thumbUrl,
      label:{title:work.title,lines:[work.size || 'Size not confirmed',work.medium].filter(Boolean)}};
  });
  const root = createRoot(host);
  root.render(<GuidedTour title="Chelsea and Sara Hildén" {...{rooms,layout,hangs,works,tour}} />);
  let opener = null;
  const click = event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    const link = event.target.closest('a[data-inspect], a.gt-home');
    if (!link) return;
    event.preventDefault();
    if (link.dataset.inspect) { opener = link; inspect(link.dataset.inspect); }
    else exit();
  };
  host.addEventListener('click',click);
  const dialog = document.getElementById('collection-preview') as HTMLDialogElement;
  const back = dialog.querySelector('.preview-back span');
  const controls = dialog.querySelector('[data-inspection]');
  const extra = document.createElement('div');
  extra.className = 'axd room-painting';
  extra.setAttribute('data-iarca-painting','');
  dialog.append(extra);
  const detail = createRoot(extra);
  function dismiss() {
    if (!host.inert) return;
    host.inert = false;
    extra.querySelectorAll('dialog[open]').forEach(d => d.close());
    detail.render(null);
    dialog.classList.remove('in-room');
    back.textContent = 'Back';
    back.parentElement.removeAttribute('aria-label');
    controls.removeAttribute('inert');
    if (opener?.isConnected) opener.focus({preventScroll:true});
    opener = null;
  }
  return {
    present(entry) {
      host.inert = true;
      back.textContent = '‹ Exit the view';
      back.parentElement.setAttribute('aria-label','Exit the view');
      controls.setAttribute('inert','');
      dialog.classList.add('in-room');
      const work = labels.get(entry.id);
      const order = work.stop !== null ? tour : entries.map(e => e.id);
      const i = order.indexOf(entry.id);
      const move = delta => inspect(order[i+delta],true);
      detail.render(<Inspection key={work.id} {...{work,entry,controls}}
        previous={i>0 ? () => move(-1) : null} next={i+1<order.length ? () => move(1) : null} />);
    },
    dismiss,
    dispose() {
      dismiss();
      host.removeEventListener('click',click);
      root.unmount();
      detail.unmount();
      extra.remove();
    }
  };
}
window.iarcaRooms = {mount};
