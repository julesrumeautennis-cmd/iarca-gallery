const {test} = require('node:test');
const assert = require('node:assert/strict');
const {assertDistinct} = require('./new-collection.cjs');

// The same diagonal field in two independently generated orientations.
function sample(id, rotate, offset) {
  const pixels = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const [u,v] = rotate ? [y,31-x] : [x,y];
    pixels.push(7*u+offset,7*v+offset,3*(u+v)+offset);
  }
  return {id,pixels};
}
const original = sample('source',false,0);
test('renaming a painting does not make it a new work', () => {
  assert.throws(() => assertDistinct([original,sample('copy',false,0)]), /may duplicate/);
});
test('rotation and small colour changes are detected together', () => {
  assert.throws(() => assertDistinct([original,sample('copy',true,2)]), /may duplicate/);
});
test('two different photographs can share a size', () => {
  assert.doesNotThrow(() => assertDistinct([original,sample('other',false,30)]));
});
test('a reflected copy is still the same artwork', () => {
  const flipped = sample('mirror',false,2);
  flipped.pixels = flipped.pixels.map((_,j,pixels) => {
    const row = Math.floor(j/96), col = Math.floor(j/3) % 32;
    return pixels[row*96 + (31-col)*3 + j%3];
  });
  assert.throws(() => assertDistinct([original,flipped]), /may duplicate/);
});

const {baseline,previousIds,checkBatch,batchSize} = require('../../studio/inventory.cjs');
const verified = require('../verified-works.json');
const fixture = Array.from({length:batchSize}, (_,i) => ({
  id:'DSC-'+(9000+i), title:'Test '+i, description:'Test card '+i,
  url:'https://www.iarcagallery.com/product-page/test-'+i,
  inches:[40,50], native:[3200,4000], canvas:[1.016,1.27], provisional:true
}));
const registered = baseline.map(id => ({id}));
const complete = [...registered,...fixture];

test('the builder accepts the exact number of approved additions to the intact baseline', () => {
  assert.deepEqual(checkBatch(fixture,registered,verified,true), fixture.map(w => w.id));
  assert.deepEqual(checkBatch(fixture,complete,verified), fixture.map(w => w.id));
  assert.throws(() => checkBatch(fixture,registered,verified), /catalogue order/);
  assert.throws(() => checkBatch(fixture.slice(1),complete,verified), /exactly /);
  assert.throws(() => checkBatch(fixture,complete.slice(1),verified), /catalogue order/);
});
test('a previous studio ID, duplicate ID or reused artist link fails before registration', () => {
  assert.throws(() => checkBatch([{...fixture[0],url:null}, ...fixture.slice(1)],registered,verified,true), /unidentified studio/);
  const changed = change => [{...fixture[0],...change},...fixture.slice(1)];
  assert.throws(() => checkBatch(changed({id:previousIds[0]}),registered,verified,true), /Duplicate artwork/);
  assert.throws(() => checkBatch(changed({id:fixture[3].id}),registered,verified,true), /Duplicate artwork/);
  for (const url of [verified[previousIds[0]].listing,fixture[2].url]) {
    assert.throws(() => checkBatch(changed({url:url+'/?campaign=1#detail'}),registered,verified,true),
      /already has an artist listing/);
  }
  assert.throws(() => checkBatch(changed({native:[4000,3200]}),registered,verified,true),
    /disagree with the photograph/);
});
test('alternate photographs of the approved bouquet cannot be registered as new works', () => {
  for (const id of ['DSC-7311','IMG-0130']) {
    assert.throws(() => checkBatch([{...fixture[0],id},...fixture.slice(1)],registered,verified,true),
      /alternate photograph of Pot-Study-Lines/);
  }
});
test('a known work from the previous fifteen cannot reappear with a new link', () => {
  const prior = require('../../studio/fifteen.json');
  for (const w of prior) {
    assert.throws(() => checkBatch([{...fixture[0],id:w.id},...fixture.slice(1)],registered,verified,true),
      /Duplicate artwork/);
  }
});
test('earlier native surfaces retain the same two inspection regions', () => {
  const first = require('../../studio/december-17-surfaces.json');
  const second = require('../../studio/december-20-surfaces.json');
  const third = require('../../studio/fifteen-surfaces.json');
  const metadata = {...first.metadata, ...second.metadata, ...third.metadata};
  const regions = {...first.regions, ...second.regions, ...third.regions};
  assert.deepEqual(Object.keys(metadata),previousIds);
  assert.deepEqual(Object.keys(regions),previousIds);
  for (const id of previousIds) {
    assert(metadata[id].heightFields.D.heightRangeMM > 0);
    for (const [i,key] of ['detail','detail2'].entries()) {
      const [x,y,w,h] = regions[id][i+1][0], [u,v] = verified[id][key];
      assert(x <= u && x+w >= u && y <= v && y+h >= v, id + ' old inspection point outside its atlas');
    }
  }
});
test('a surface with the wrong identity or a raised flat control cannot be promoted', () => {
  const {checkNativeSurface} = require('./new-deployment.cjs');
  const work = fixture[0];
  const meta = {
    title:work.title, tileSize:256, canvasSize:16384, maxLevel:6, imageWidth:11520, imageHeight:14400,
    sourceW:1920, sourceH:2400, widthMM:1016, heightMM:1270, defaultHeightChannel:'D',
    channels:['albedo','D'],heightFields:{D:{heightRangeMM:6}},
    marks:[
      {label:'Edge',indice:'A ridge casts a shadow',x:10,y:15,mm:2,local_mesh_peak_mm:2},
      {label:'Wash',indice:'No flank or shadow',x:15,y:25,mm:0,strand_gain_mm:0}
    ]
  };
  assert.doesNotThrow(() => checkNativeSurface(meta,work));
  assert.throws(() => checkNativeSurface({...meta,title:'Another work'},work), /native title/);
  assert.throws(() => checkNativeSurface({...meta,widthMM:1270},work), /registration/);
  assert.throws(() => checkNativeSurface({...meta,marks:[meta.marks[0]]},work), /flat control/);
  meta.marks[1].strand_gain_mm = 1;
  assert.throws(() => checkNativeSurface(meta,work), /added a strand/);
});
test('a listing without physical dimensions requires explicit null and keeps its title', () => {
  const unknown = {...fixture[0],title:'Heritage 35600',inches:null};
  const items = [unknown,...fixture.slice(1)];
  assert.doesNotThrow(() => checkBatch(items,registered,verified,true));
  assert.equal(unknown.title,'Heritage 35600');
  for (const inches of [undefined,[],[50],[50,null],[0,60],['50',60]]) {
    assert.throws(() => checkBatch([{...unknown,inches},...fixture.slice(1)],registered,verified,true),
      /invalid dimensions/);
  }
});

const {EventEmitter} = require('node:events');
const {waitForNativeTiles} = require('./new-deployment.cjs');
const root = new URL('https://example.org/viewers/painting/red/');
const targets = ['albedo/6/15/32.png', 'D/6/15/32.png'];
function png(name, status=200) {
  return {url:()=>new URL(name,root).href, ok:()=>status===200, status:()=>status,
    headers:()=>({'content-type':'image/png'})};
}
test('the observer is active before the click and requires both target channels', async () => {
  const page = new EventEmitter();
  await waitForNativeTiles(page,root,new Set(),targets,()=>{
    page.emit('response',png(targets[1]));
    page.emit('response',png(targets[0]));
  },'pair');
  assert.equal(page.listenerCount('response'),0);
  await assert.rejects(waitForNativeTiles(page,root,new Set([targets[0]]),targets,()=>{
    page.emit('response',png('D/5/15/32.png'));
    page.emit('response',png('/viewers/other/red/'+targets[1]));
    page.emit('response',png(targets[0]));
  },'pair',{idle:25,limit:500}),/stopped receiving new tiles.*D\/6\/15\/32.png after 0 new/);
  assert.equal(page.listenerCount('response'),0);
});
test('a failed native tile or failed click terminates the inspection', async () => {
  const page = new EventEmitter();
  await assert.rejects(waitForNativeTiles(page,root,new Set(),targets,
    ()=>page.emit('response',png(targets[0],404)),'pair'),/HTTP 404/);
  await assert.rejects(waitForNativeTiles(page,root,new Set(),targets,
    ()=>{throw Error('click failed')},'pair'),/click failed/);
  assert.equal(page.listenerCount('response'),0);
});
test('even an active renderer cannot exceed the absolute time limit', async () => {
  const page = new EventEmitter();
  await assert.rejects(waitForNativeTiles(page,root,new Set(),targets,()=>{
    page.emit('response',png('albedo/6/15/31.png'));
    page.emit('response',png('albedo/6/15/31.png'));
  },'pair',{idle:500,limit:20}),/exceeded the detail time limit.*after 1 new/);
  assert.equal(page.listenerCount('response'),0);
});

test('software Chrome resolves fine white threads and rejects a rotated preview at the same size', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const {chromium} = require('playwright');
  const {sampleImages, checkPreview} = require('./new-collection.cjs');
  const id = 'DSC-7381';
  const sources = ['catalogue/' + id + '/photo.webp', 'catalogue/' + id + '/miniature.webp',
    'motion/' + id + '-front.webp'].map(file =>
    'data:image/webp;base64,' + fs.readFileSync(path.resolve(__dirname, '..', file)).toString('base64'));
  const browser = await chromium.launch({channel: 'chrome', args: ['--disable-gpu']});
  try {
    const page = await browser.newPage();
    const rotated = await page.evaluate(async src => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.setTransform(-1, 0, 0, -1, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      return c.toDataURL();
    }, sources[1]);
    const [full, thumb, front, wrong] = await page.evaluate(sampleImages, [...sources, rotated]);
    assert(checkPreview(id, full, thumb) < 4);
    assert(checkPreview(id, full, front) < 4);
    assert.throws(() => checkPreview(id, full, wrong), /mismatched preview or rotation/);
    assert.throws(() => assertDistinct([{id, pixels: full.rgb}, {id:'copy', pixels: wrong.rgb}]), /may duplicate/);
  } finally { await browser.close(); }
});
