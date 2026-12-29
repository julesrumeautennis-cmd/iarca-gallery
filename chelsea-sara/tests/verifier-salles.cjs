const {centeredHeader,primary3D} = require('./room-controls.cjs');
const assert = require('node:assert/strict');

async function places({open,url,live,capture,catalogue}) {
  const page = await open(1360,840);
  const loaded = new Set();
  page.on('response', r => {
    const model = new URL(r.url()).pathname.match(/\/room\/([^/]+)\.glb$/);
    if (model && r.ok()) loaded.add(model[1]);
  });
  const canvas = page.locator('.afx-tour-canvas');
  async function ready(name) {
    if (live) await page.waitForFunction(label => document.querySelector('.afx-tour-canvas')
      ?.getAttribute('aria-label')?.includes('now in '+label),name);
  }
  async function navigation() {
    await page.click('.gt-help-trigger');
    await page.click('.gt-help button');
    await page.waitForSelector('#gt-menu');
  }
  await page.goto(url+'#sara',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.gt-exit');
  await ready('Sara Hildén');
  await centeredHeader(page);
  assert.equal(new URL(page.url()).hash,'#sara');
  await capture(page,'tour-sara');
  await navigation();
  await page.getByRole('button',{name:/^chelsea$/i}).click();
  await ready('Chelsea');
  await page.click('.gt-exit');
  await page.waitForURL('**/#chelsea');
  await page.click('.afx-hud-toggle');
  assert(!await page.locator('.gt-start').isVisible());
  assert.equal(await page.getAttribute('.afx-hud-toggle','aria-label'),'Show HUD');
  await page.click('.afx-hud-toggle');
  assert(await page.locator('.gt-start').isVisible());
  if (live) {
    // At the entrance, aim at the painting on the far wall, then walk away.
    await canvas.hover({position:{x:680,y:484}});
    await page.waitForFunction(()=>document.querySelector('.afx-tour-canvas').style.cursor==='pointer');
    await page.mouse.click(680,484);
    await page.waitForURL('**/#stop-1');
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('/room/Night-In-Haven.glb')));
    assert(loaded.has('Night-In-Haven'));
    await canvas.focus();
    await page.keyboard.press('w');
    await page.waitForURL('**/#walk');
    assert.match(await page.innerText('.gt-start'),/resume tour/i);
    await page.mouse.click(680,420);
    await page.waitForSelector('.gt-walk');
    await centeredHeader(page);
    await primary3D(page,'.gt-walk');
    await page.getByRole('button',{name:/tour from here/i}).click();
    await page.waitForURL('**/#stop-1');
    await page.click('.gt-actions [aria-label="Entrance"]');
    await page.waitForURL('**/#chelsea');
    await canvas.hover({position:{x:570,y:680}});
    await page.waitForFunction(()=>document.querySelector('.afx-tour-canvas').style.cursor==='crosshair');
    await page.mouse.click(570,680);
    await page.waitForURL('**/#walk');
    await page.mouse.wheel(0,-120);
    await page.mouse.move(640,420);
    await page.mouse.down();
    await page.mouse.move(760,435,{steps:4});
    await page.mouse.up();
    assert.equal(new URL(page.url()).hash,'#walk');
  }
  await navigation();
  await page.click('.gt-menu__works summary');
  assert.equal(await page.locator('.gt-menu__works li').count(),catalogue.length);
  for (const [i,work] of catalogue.entries()) {
    const row = page.locator('.gt-menu__works li').nth(i);
    if (work.room) assert.equal(await row.locator('button').count(),1);
    else assert.equal(await row.locator('a').getAttribute('data-inspect'),work.id);
  }
  await page.locator('.gt-menu__works button').first().click();
  await page.waitForURL('**/#stop-1');
  await page.click('.gt-tools [aria-label^="Collection"]');
  await page.waitForSelector('.gt-grid');
  await page.locator('.gt-tile').last().click();
  await page.waitForURL('**/#work-'+catalogue.at(-1).id);
  assert.equal(await page.locator('.gt-sheet [data-inspect]').getAttribute('data-inspect'),catalogue.at(-1).id);
  await primary3D(page,'.gt-sheet');
  assert(!/see it on the wall/i.test(await page.innerText('.gt-sheet')));
  await page.keyboard.press('Escape');
  await page.waitForURL('**/#collection');
  await page.keyboard.press('Escape');
  await page.waitForURL('**/#stop-1');
  await page.click('.gt-home');
  await page.waitForSelector('#enter-gallery');
  assert.equal(await page.locator('.afx-tour-canvas').count(),0);
  assert.equal(await page.locator('.work-tile').count(),catalogue.length);
  await page.close();
  console.log('Both entrances, navigation, room selection, HUD, collection-only works and return passed.');
}
module.exports = places;
if (require.main === module) require('./new-room.cjs').check([places]);
