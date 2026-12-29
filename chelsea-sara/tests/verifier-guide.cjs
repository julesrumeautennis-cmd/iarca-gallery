const {centeredHeader,primary3D,inspectionControls} = require('./room-controls.cjs');
const assert = require('node:assert/strict');
const catalogue = require('../catalogue.json');
const verified = require('../verified-works.json');
const records = require('../artwork-records.json');
async function phoneGuide({open,url,live,capture}) {
  const page = await open(390,844);
  try {
    await page.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const works=await page.locator('.work-tile').evaluateAll(xs=>xs.map(x=>[x.dataset.work,x.querySelector('.work-title').textContent]));
    assert.deepEqual(works.map(([id]) => id), catalogue.map(w => w.id));
    let sources=0,sizes=0;
    for(const [id,title] of works) {
      await page.locator('[data-work="'+id+'"]').tap();
      await page.waitForSelector('#work-dialog[open]');
      assert.equal(await page.innerText('#card-title'),title);
      assert.equal(await page.locator('#card-artist,#card-date,#card-published,#card-report').count(),0);
      await page.waitForFunction(()=>document.getElementById('card-photo').naturalWidth>0 && document.getElementById('card-thumb').naturalWidth>0);
      assert(await page.locator('#work-dialog').evaluate(n=>n.scrollWidth<=n.clientWidth));
      if(await page.isVisible('#card-source'))sources++;
      if (records[id]?.canvas === null) {
        assert(await page.isVisible('#card-canvas'));
        assert.equal(await page.innerText('#card-canvas'),'Dimensions unconfirmed');
      } else if (await page.isVisible('#card-canvas')) {
        sizes++;
        assert.match(await page.innerText('#card-canvas'),/ in$/);
      }
      if(id==='Pot-Study-Lines')assert.equal(title,'Still Life Nr6');
      if(id==='Night-In-Haven')assert.equal(title,'Night In Heaven');
      if(id==='DSC-7203')assert.equal(title,'Poem Expressed');
      await page.tap('#card-close');
    }
    assert.equal(sources,catalogue.filter(w => verified[w.id]?.listing).length);
    assert.equal(sizes,catalogue.filter(w => verified[w.id]?.inches).length);
    console.log(works.length, 'labels and images verified,', sources, 'artist links and', sizes, 'documented sizes.');
    await page.tap('#enter-gallery');
    await page.waitForSelector('.gt-start');
    await centeredHeader(page);
    assert(!/artefax/i.test(await page.locator('#room-mount').innerHTML()));
    await page.tap('.gt-help-trigger');
    await page.waitForSelector('.gt-help[aria-hidden=false]');
    assert.match(await page.innerText('.gt-help'),/pinch to zoom/i);
    await page.tap('.gt-help button');
    await page.tap('.gt-menu__places button:last-child');
    await page.waitForSelector('#gt-menu-help');
    assert.match(await page.innerText('#gt-menu-help'),/21 stops/);
    await page.keyboard.press('Escape');
    await page.tap('.gt-start');
    await page.waitForSelector('.gt-stop');
    for (const [width,height] of [[320,568],[330,700],[360,780],[388,844],[401,870],[741,440],[844,390],[390,844]]) {
      await page.setViewportSize({width,height});
      await centeredHeader(page);
      await primary3D(page,'.gt-stop');
      const issues = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('.gt-top button, .gt-top a, .gt-stop button, .gt-stop a')]
          .filter(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible' && !e.closest('[inert]'));
        return controls.filter(e => {
          const r=e.getBoundingClientRect();
          return r.left<-.5 || r.top<-.5 || r.right>innerWidth+.5 || r.bottom>innerHeight+.5 ||
            r.height<43.5 || r.width<43.5 || !e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        }).map(e=>[e.className,e.outerHTML.slice(0,120),JSON.stringify(e.getBoundingClientRect())]);
      });
      assert.deepEqual(issues,[],'Off-screen or obscured touch targets at '+width+': '+JSON.stringify(issues));
    }
    await capture(page,'tour-phone');
    await page.tap('.gt-stop .gt-actions button:last-child');
    await page.waitForURL('**/#stop-2');
    await page.tap('.gt-actions [aria-label="Previous"]');
    await page.waitForURL('**/#stop-1');
    await page.tap('.gt-tools [aria-label^="Collection"]');
    await page.waitForSelector('.gt-grid');
    await page.locator('.gt-tile').first().tap();
    await page.waitForSelector('.gt-sheet');
    await primary3D(page,'.gt-sheet');
    await page.tap('.gt-sheet summary');
    assert.match(await page.innerText('.gt-sheet'),/Acrylic graffiti/);
    await page.tap('.gt-sheet summary');
    await page.getByRole('button',{name:/see it on the wall/i}).tap();
    await page.waitForURL('**/#stop-1');
    await page.tap('.gt-stop [data-inspect]');
    const rail = page.locator('.ia-actions');
    const details = rail.locator(':scope > .iarca-painting__details');
    await details.waitFor({state:'attached'});
    assert.equal(await page.locator('.iarca-painting__details').count(),1);
    if (live) {
      await inspectionControls(page);
      await capture(page,'inspection-phone');
      await details.tap();
      await page.waitForSelector('.iarca-painting__panel[open]');
      assert.equal(await page.innerText('.iarca-painting__panel[open] h2'),'Night In Heaven');
      await page.tap('.iarca-painting__hide');
      assert(await details.evaluate(el=>el === document.activeElement));
      await rail.getByText('Real size',{exact:true}).tap();
      await page.waitForSelector('.ia-scale[open] svg');
      assert.match(await page.innerText('.ia-scale'),/162.6 by 254 cm/);
      await page.keyboard.press('Escape');
      await rail.getByText('Tilt',{exact:true}).tap();
      await page.waitForSelector('#tilt-view[aria-pressed=true]',{state:'attached'});
      await rail.getByText('Full view',{exact:true}).tap();
      await page.waitForSelector('#reset-view:disabled',{state:'attached'});
      await rail.getByText('Details',{exact:true}).tap();
      await page.waitForSelector('#reset-view:enabled',{state:'attached'});
      await page.waitForFunction(()=>Number(document.querySelector('[data-inspection]').dataset.hdLevel)>3);
      await rail.getByText('Ask',{exact:true}).tap();
      assert.equal(await page.getAttribute('.iarca-painting__panel[open] details[open] a','href'),verified['Night-In-Haven'].listing);
      await page.keyboard.press('Escape');
      await page.tap('.preview-back');
      await page.waitForSelector('#collection-preview',{state:'hidden'});
      assert.equal(new URL(page.url()).hash,'#stop-1');
      assert.equal(await page.innerText('.gt-title'),'Night In Heaven');
      await page.goForward();
      await page.waitForSelector('.ia-action');
      await page.goBack();
      await page.waitForSelector('#collection-preview',{state:'hidden'});
      await page.tap('.gt-tools [aria-label^="Collection"]');
      await page.locator('.gt-tile').first().tap();
      await page.tap('.gt-sheet [data-inspect]');
      await page.waitForSelector('.ia-action');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#collection-preview',{state:'hidden'});
      assert.equal(new URL(page.url()).hash,'#work-Night-In-Haven');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.waitForURL('**/#stop-1');
    } else {
      await page.tap('.preview-back');
      await page.waitForSelector('#collection-preview',{state:'hidden'});
    }
    await page.tap('.gt-home');
    await page.waitForSelector('#enter-gallery');
    await page.tap('#enter-gallery');
    await page.waitForSelector('.gt-start');
    assert.equal(await page.locator('.gt-top').count(),1);
    console.log('Touch targets, Help, painting sheets, Previous and repeat visit passed.');
  } finally { await page.close(); }
}
module.exports = phoneGuide;
if (require.main === module) require('./new-room.cjs').check([phoneGuide]);
