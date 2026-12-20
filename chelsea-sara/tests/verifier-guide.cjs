const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const catalogue = require('../catalogue.json');
const verified = require('../verified-works.json');
const records = require('../artwork-records.json');
const url=process.argv[2];
assert(url,'Pass the local or deployed gallery URL.');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(40000);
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
    await page.tap('#enter-gallery');await page.waitForSelector('#welcome-tip');
    assert.match(await page.innerText('#walk-cue'),/Swipe/);
    await page.tap('#room-help');await page.waitForSelector('#visit-guide[open]');
    await page.keyboard.press('Escape');
    await page.tap('#welcome-tip button');
    const total=await page.getAttribute('#gallery-progress','aria-valuemax');
    await page.tap('#tour-step');await page.waitForFunction(n=>document.querySelector('#tour-count').innerText==='1 / '+n,total);
    assert(await page.isVisible('#stop-tip'));
    await page.tap('#tour-view');await page.waitForSelector('#work-dialog[open]');
    await page.tap('#card-view');await page.waitForSelector('#detail-view');
    await page.tap('#detail-view');await page.waitForSelector('#reset-view:enabled');
    await page.tap('.preview-back');await page.waitForSelector('#collection-preview',{state:'hidden'});
    await page.tap('#card-close');await page.waitForSelector('#work-dialog',{state:'hidden'});
    assert.equal(await page.innerText('#tour-count'),'1 / '+total);
    await page.tap('#tour-step');await page.waitForFunction(n=>document.querySelector('#tour-count').innerText==='2 / '+n,total);
    await page.tap('#tour-prev');await page.waitForFunction(n=>document.querySelector('#tour-count').innerText==='1 / '+n,total);
    assert(!await page.isVisible('#stop-tip'));
    const pos=await page.evaluate(()=>info().position);
    await page.tap('#tour-exit');assert.deepEqual(await page.evaluate(()=>info().position),pos);
    await page.tap('#browse-works');await page.tap('#enter-gallery');
    assert(!await page.isVisible('#welcome-tip'));
    await page.tap('#room-help');await page.waitForSelector('#visit-guide[open]');await page.tap('#visit-guide button');
    console.log('Hints, Help, 3D details, 3D Back, mobile Previous and return visit verified.');
    await page.tap('#browse-works');await page.tap('[data-work="Night-In-Haven"]');await page.tap('#card-view');
    await page.waitForSelector('#detail-view');
    await page.keyboard.press('ArrowLeft');
    assert(await page.isVisible('#collection-preview'));
    await page.tap('.preview-back');await page.waitForSelector('#collection-preview',{state:'hidden'});
    assert.equal(await page.innerText('#card-title'),'Night In Heaven');
    await page.tap('#card-close');assert.deepEqual(errors,[]);
    console.log('Collection and gallery shared hints. Escape, touch and Back passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
