// Run against a served gallery, e.g. node tests/verifier-tour.cjs http://localhost:8000/
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const works = require('../catalogue.json').filter(work => work.room);

async function check() {
  const target = process.argv[2];
  assert(target, 'Pass the local or deployed gallery URL.');
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1000, height:680}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(target);
    await page.click('#enter-gallery');
    const step = page.locator('#tour-step'), scene = page.locator('#scene');
    await step.waitFor({state:'visible'});
    assert.equal(await step.innerText(), 'Start the tour');
    const next = async () => {
      await step.click();
      await page.waitForFunction(() => !document.querySelector('#tour-step').hasAttribute('aria-busy'),
        null, {timeout:90000});
    };
    const roomOrder = works.map(work => work.room).sort((a,b) => a-b);
    const seen = new Set();
    for (const [position, room] of roomOrder.entries()) {
      await next();
      const state = await page.evaluate(() => ({
        title: info().v, eye: info().position, room: location.hash,
        selected: document.querySelector('#work-selector').selectedOptions[0].textContent
      }));
      assert.equal(state.room, room === 1 ? '#chelsea' : '#sara');
      assert.equal(state.title, state.selected);
      assert.equal(await step.innerText(), position === works.length-1 ? 'Finish' : 'Next');
      if (position === 0) {
        for (const [width,height] of [[390,844],[640,360],[1000,680]]) {
          await page.setViewportSize({width,height});
          await page.waitForFunction(() => document.querySelector('#scene').width === innerWidth);
          const button = await step.boundingBox(), walk = await page.locator('.walk').boundingBox();
          assert(Math.abs(button.x + button.width / 2 - width / 2) < 1);
          if (walk) assert(button.y + button.height <= walk.y || walk.x + walk.width <= button.x);
        }
      }
      // Ray-pick every stop to catch views through walls, missing models or wrong turns.
      await scene.click();
      await page.locator('#work-dialog').waitFor({state:'visible'});
      assert.equal(await page.locator('#card-title').innerText(), state.title);
      const id = await page.evaluate(title => window.iarcaCatalogue.find(entry => entry.title === title).id, state.title);
      assert.equal(works.find(work => work.id === id).room, room);
      assert(!seen.has(id), 'Repeated stop: ' + id);
      seen.add(id);
      if (position === 0) {
        await page.click('#card-view');
        await page.locator('#leave').waitFor({state:'visible', timeout:90000});
        assert.equal(await step.isVisible(), false);
        await page.click('#leave');
        await step.waitFor({state:'visible'});
        assert.deepEqual(await page.evaluate(() => info().position), state.eye);
        assert.equal(await step.innerText(), 'Next');
        await page.emulateMedia({reducedMotion:'reduce'});
      } else await page.click('#card-close');
    }
    assert.equal(seen.size, works.length);
    await next();
    assert.equal(await page.evaluate(() => info().v), 'Sara Hildén');
    assert.equal(await step.innerText(), 'Start the tour');
    assert.equal(await step.evaluate(node => getComputedStyle(node).animationName), 'none');
    const before = await page.evaluate(() => info().position);
    await scene.dispatchEvent('wheel',{deltaY:-60,bubbles:true,cancelable:true});
    assert.notDeepEqual(await page.evaluate(() => info().position), before);
    assert.deepEqual(errors, []);
    console.log('Guided tour passed for all ' + seen.size + ' installed works.');
  } finally {
    await browser.close();
  }
}
check().catch(error => {console.error(error); process.exitCode = 1;});
