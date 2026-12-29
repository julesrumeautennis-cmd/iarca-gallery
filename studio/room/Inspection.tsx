import {useEffect, useRef, useState} from 'react';
import {IarcaPaintingDetails} from 'painting-facts';
import {Scale} from 'room-scale';

const icons = {
  full:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  details:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M7 10h6m-3-3v6',
  tilt:'M6 4l12 2v12L6 20zM3 9c-4 4 1 6 8 6s13-2 10-6m-2-1 2 1-1 2',
  scale:'M3 6h18v12H3zM7 6v5m5-5v3m5-3v5',
  ask:'M9 19a8 8 0 1 1 6 0l-6 3zM9.5 9a2.5 2.5 0 1 1 3.8 2.1Q12 12 12 13m0 2v.2',
  next:'m9 5 7 7-7 7',previous:'m15 5-7 7 7 7'
};
function Icon({name}) {
  return <svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

export function Inspection({work,entry,controls,previous,next}) {
  const scale = useRef<HTMLDialogElement>(null), facts = useRef<HTMLDialogElement>(null);
  const [pose,setPose] = useState('full');
  const action = id => controls.querySelector('#'+id+'-view');
  useEffect(() => {
    function refresh() {
      const mode = action('tilt').ariaPressed === 'true' ? 'tilt'
        : action('detail').ariaPressed === 'true' ? 'detail' : action('reset').disabled ? 'full' : 'zoom';
      setPose(mode);
    }
    const observer = new MutationObserver(refresh);
    observer.observe(controls,{subtree:true,attributes:true,attributeFilter:['aria-pressed','disabled','hidden']});
    refresh();
    return () => observer.disconnect();
  },[controls]);
  const ask = event => {
    event.currentTarget.focus({preventScroll:true});
    facts.current.querySelector('details').open = true;
    facts.current.showModal();
    facts.current.querySelector('summary').focus();
  };
  return <>
    <div className="ia-title">{work.title}</div>
    <div className="ia-navigation">
      {previous && <button aria-label="Previous piece" onClick={previous}><Icon name="previous" /></button>}
      {next && <button aria-label="Next piece" onClick={next}><Icon name="next" /></button>}
    </div>
    <div className="ia-actions" role="group" aria-label="Painting controls">
      <button className="ia-action" aria-pressed={pose==='full'} onClick={()=>action('reset').click()}><Icon name="full" />Full view</button>
      {entry.detail && <button className="ia-action" aria-pressed={pose==='detail'} onClick={()=>action('detail').click()}><Icon name="details" />{pose==='detail' ? 'Stop' : 'Details'}</button>}
      <button className="ia-action" aria-pressed={pose==='tilt'} onClick={()=>action('tilt').click()}><Icon name="tilt" />Tilt</button>
      {entry.inches && <button className="ia-action" aria-haspopup="dialog" onClick={()=>scale.current.showModal()}><Icon name="scale" />Real size</button>}
      <IarcaPaintingDetails {...work} dialogRef={facts} />
      <button className="ia-action" aria-haspopup="dialog" onClick={ask}><Icon name="ask" />Ask</button>
    </div>
    {entry.inches && <dialog ref={scale} className="ia-scale" aria-label="Real size">
      <button onClick={()=>scale.current.close()}>Close</button>
      <Scale w={entry.inches[0]*25.4} h={entry.inches[1]*25.4} posterUrl={work.thumbUrl} />
      <p>{work.size}. {work.sizeNote}</p>
    </dialog>}
  </>;
}
