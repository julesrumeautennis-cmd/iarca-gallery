// Run against a gallery installation with the archive viewers mounted under viewers/.
// An optional second argument supplies a local copy of the same URL paths for offline QA.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const [site, ...options] = process.argv.slice(2);
const cache = options.find(arg => !arg.startsWith('--'));
const {previousIds} = require('../../studio/inventory.cjs');
const additions = options.includes('--previous') || options.includes('--reference') ? previousIds :
  require('./new-collection.cjs').checkInventory().map(w => w.id);
const touch = new Set(['DSC-7206','DSC-7216','DSC-7234',...additions.filter((_, i) => i % 3 === 1)]);

async function verify(browser, id, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? {width:390, height:844} : {width:950, height:900},
    deviceScaleFactor:1, hasTouch:mobile, isMobile:mobile
  });
  // CI renders the entire terrain on the CPU, including the oblique D view.
  const renderTimeout = process.env.CI ? 360000 : 120000;
  page.setDefaultTimeout(renderTimeout);
  page.setDefaultNavigationTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0,250)); });
  if (cache) {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(site).origin || !url.pathname.startsWith('/viewers/' + id + '/'))
        return route.continue();
      const file = path.join(cache, url.pathname.replace(/\/$/, '/index.html'));
      return fs.existsSync(file) ? route.fulfill({path:file}) : route.continue();
    });
  }
  try {
    await page.goto(new URL('viewers/' + id + '/demo/', site).href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => {
      const t = window.rg?.terrain;
      return t?.pool.size && !t.tilesInFlight && [...t.pool.values()].every(x => x.mesh.visible);
    }, null, {timeout:process.env.CI ? renderTimeout : 90000});
    // Both directions of every available edge must reference the same pair
    // of live height textures, including diagonals at shared corners.
    const links = await page.evaluate(() => {
      const t = rg.terrain;
      const directions = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
      let count = 0;
      for (const tile of t.pool.values()) {
        const {level,cx,cz,half} = tile.node;
        const uniforms = tile.mat.uniforms;
        if (uniforms.shadowEnabled.value) throw Error('Unexpected cast shadow on entry');
        for (let i=0; i<directions.length; i++) {
          const [dx,dz] = directions[i];
          const other = t.pool.get([level,cx + dx*2*half,cz + dz*2*half].join(':'));
          if (!other) continue;
          if (uniforms.neighbours.value[i] !== other.mat.uniforms.heightMap.value)
            throw Error('Unstitched relief boundary on ' + tile.node.key);
          count++;
        }
      }
      return count;
    });
    assert(links > 0, 'The view must span multiple tiles.');
    const sample = () => page.evaluate(async () => {
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const canvas = document.querySelector('canvas');
      const copy = document.createElement('canvas');
      copy.width = copy.height = 150;
      const ctx = copy.getContext('2d');
      ctx.drawImage(canvas, (canvas.width-150)/2, (canvas.height-150)/2, 150, 150, 0, 0, 150, 150);
      return Array.from(ctx.getImageData(0,0,150,150).data);
    });
    const before = await sample();
    await page.locator('#relight').click();
    const after = await sample();
    const delta = after.reduce((sum,c,i) => sum + Math.abs(c-before[i]), 0) / (after.length*0.75);
    assert(delta > 0.1 && delta < 50, 'Grazing light must move and keep the paint readable.');
    if (additions.includes(id) || previousIds.includes(id) || options.includes('--reference')) {
      // Verify the rendered pixels on an actual raised passage under opposing lights.
      const mark = await page.locator('#zone option').evaluateAll(items =>
        items.filter(i => i.value !== 'whole').find(i => /[0-9] mm/.test(i.textContent))?.value);
      assert(mark !== undefined, id + ' lacks a raised inspection point');
      await page.selectOption('#zone', mark);
      await page.click('#tilt');
      await page.click('#mono');
      await page.waitForFunction(() => {
        const t = rg.terrain;
        return t.heightChannel === 'D' && t.zExaggeration === 1 && t.pool.size &&
          !t.tilesInFlight && [...t.pool.values()].every(x => x.mesh.visible);
      }, null, {timeout:renderTimeout});
      await page.waitForTimeout(800);
      const frame = async direction => {
        await page.click('#relight');
        const azimuth = await page.evaluate(() => rg.lightSphere.azimuth);
        const rgb = await sample();
        if (process.env.CAPTURE) {
          const jpeg = await page.evaluate(() => document.querySelector('body > canvas').toDataURL('image/jpeg',.95).split(',')[1]);
          fs.mkdirSync(process.env.CAPTURE,{recursive:true});
          fs.writeFileSync(path.join(process.env.CAPTURE,id+'-light-'+direction+'.jpg'), Buffer.from(jpeg,'base64'));
        }
        return {azimuth,rgb};
      };
      const a = await frame('a'), b = await frame('b');
      assert(Math.abs(Math.cos(a.azimuth-b.azimuth)+1)<1e-6, id + ' lights are not opposed');
      const change = b.rgb.reduce((sum,p,i) => sum + Math.abs(p-a.rgb[i]),0)/(a.rgb.length*.75);
      assert(change > .1 && change < 110, id + ' failed opposite-light comparison: ' + change);
      console.log(id,'opposing lights, mean pixel difference',change.toFixed(3));
    }
    assert.equal(await page.isChecked('#shadowToggle'), false);
    for (const state of [true,false]) {
      await page.evaluate(() => document.getElementById('shadowToggle').click());
      await page.waitForFunction(on => [...rg.terrain.pool.values()].every(
        tile => tile.mat.uniforms.shadowEnabled.value === on
      ), state);
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    }
    assert.deepEqual(errors, []);
    console.log(id, mobile ? 'touch' : 'desktop', links, 'relief joins. Mean RGB change',delta.toFixed(2));
  } finally {
    await page.close();
  }
}

(async () => {
  assert(site, 'Pass a gallery URL.');
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    const previous = ['DSC-7200','DSC-7203','DSC-7204','DSC-7206','DSC-7207'];
    const selected = process.env.IARCA_CHECK_PAINTING;
    if (selected) assert(options.includes('--batch') && additions.includes(selected), 'Unexpected lighting target');
    const ids = selected ? [selected] : options.includes('--reference') ? ['DSC-7207'] :
      options.includes('--batch') || options.includes('--previous') ? additions : [...previous,...previousIds,...additions];
    for (const id of ids) await verify(browser, id, touch.has(id));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
