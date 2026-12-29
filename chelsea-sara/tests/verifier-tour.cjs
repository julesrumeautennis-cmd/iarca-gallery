const {centeredHeader,primary3D} = require('./room-controls.cjs');
const assert = require('node:assert/strict');
const verified = require('../verified-works.json');
const records = require('../artwork-records.json');
async function guidedTour({open,url,live,capture,catalogue}) {
  const page = await open(1280,790);
  await page.goto(url+'#chelsea',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.gt-start');
  assert.equal(await page.getAttribute('[data-tour-view]','data-tour-view'),live?'ready':'no-webgl');
  await centeredHeader(page);
  const seen = new Set(), installed = catalogue.filter(w => w.room);
  const title = w => verified[w.id]?.title || records[w.id]?.title || w.title;
  const byId = new Map(installed.map(w => [w.id,w]));
  await page.click('.gt-start');
  await page.mouse.move(1,1);
  await centeredHeader(page);
  await primary3D(page,'.gt-stop');
  await page.click('[aria-label="About this painting"]');
  assert.match(await page.innerText('#gt-about'),/64 by 100 in/);
  assert.equal(await page.getAttribute('#gt-about a','href'),verified['Night-In-Haven'].listing);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#gt-about',{state:'detached'});
  const next = page.locator('.gt-stop .gt-actions button:last-child');
  await next.click();
  await page.click('.gt-actions [aria-label="Previous"]');
  assert.equal(new URL(page.url()).hash,'#stop-1');
  await page.click('.gt-exit');
  await page.waitForSelector('.gt-start');
  assert.match(await page.innerText('.gt-start'),/resume tour/i);
  await page.click('.gt-start');
  for (let i=0;i<installed.length;i++) {
    await page.waitForURL('**/#stop-'+(i+1));
    const id = await page.getAttribute('.gt-stop [data-inspect]','data-inspect');
    assert(byId.has(id) && !seen.has(id),'Unknown or repeated tour stop '+id);
    seen.add(id);
    const current = byId.get(id);
    if (!/^DSC[-_ ]?\d+$/i.test(title(current))) assert.equal(await page.innerText('.gt-title'),title(current));
    assert.equal(await page.textContent('.gt-caption .axd-sr'),'Stop '+(i+1)+' of '+installed.length);
    assert.equal(await page.getAttribute('.gt-stop a','href'),'#artwork/'+id+'/3d');
    if (live) {
      const room = current.room===1?'Chelsea':'Sara Hildén';
      await page.waitForFunction(room=>document.querySelector('.afx-tour-canvas')?.getAttribute('aria-label').includes('now in '+room),room);
    }
    if (!i || i===installed.length-1) await capture(page,'tour-stop-'+(i+1));
    if (i===installed.length-1) assert.match(await next.innerText(),/finish/i);
    await next.click();
  }
  await page.waitForSelector('.gt-start');
  assert.match(await page.innerText('.gt-start'),/start again/i);
  assert.deepEqual([...seen].sort(),[...byId.keys()].sort());
  await page.click('.gt-start');
  await page.click('.gt-actions [aria-label="Entrance"]');
  await page.waitForURL('**/#chelsea');
  await page.goto(url+'#stop-999');
  await page.waitForURL('**/#chelsea');
  await page.close();
  console.log('All',seen.size,'distinct stops, facts, exit, resume, finish and restart passed.');
}
module.exports = guidedTour;
if (require.main === module) require('./new-room.cjs').check([guidedTour]);
