// node tests/verifier-ouverture.cjs http://localhost:8967/ [--viewers | --viewer=DSC-7200]
// Serve the site and its local artwork assets. Only the optional checks need restored demos.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const [target, ...options] = process.argv.slice(2);
const work = 'Night-In-Haven';
const nativeTile = /\/(albedo|D)\/\d+\/\d+\/\d+\.png(?:\?.*)?$/;
const preview = '#collection-preview';

async function checkEmbedded(page) {
  const frame = await page.locator(preview + ' iframe').elementHandle();
  const child = await frame.contentFrame();
  const readyAtLevel = minimum => {
    const terrain = window.__tactum?.terrain;
    if (!terrain?.pool.size || terrain.tilesInFlight) return false;
    const tiles = [...terrain.pool.values()];
    return tiles.every(tile => tile.ready && !tile.failed && tile.mesh.visible) &&
      tiles.some(tile => tile.node.level >= minimum);
  };
  assert(await child.evaluate(readyAtLevel, 0), 'Embedded painting revealed incomplete');
  await page.context().setOffline(true);
  const level = await child.evaluate(() => {
    const overview = Math.max(...[...window.__tactum.terrain.pool.values()].map(tile => tile.node.level));
    window.rg.focus(0); // First detail in the viewer's own selector.
    return overview;
  });
  await child.waitForFunction(readyAtLevel, level + 1);
  await page.context().setOffline(false);
}

async function checkOfflineZoom(page, host, metadata, level) {
  // A post-reveal disconnect blocks every native refinement request.
  // Require a higher level and an empty status so a GLB fallback cannot pass.
  const {maxLevel} = await metadata.json();
  assert(maxLevel > level, 'This viewport must leave finer detail to zoom into');
  await page.context().setOffline(true);
  await page.locator(host + ' [data-zoom="1.3"]').evaluate(button => {
    for (let i=0; i<10; i++) button.click();
  });
  await page.waitForFunction(({host,maxLevel}) => {
    const panel = document.querySelector(host + ' [data-inspection]');
    return Number(panel.dataset.hdLevel) === maxLevel && !panel.querySelector('[role=status]').textContent;
  }, {host,maxLevel});
  await page.context().setOffline(false);
}

async function check(browser, mode, id = work) {
  const gallery = mode === 'gallery', cancel = mode === 'cancel', iframe = mode === 'iframe';
  const page = await browser.newPage({
    viewport: cancel ? {width:390, height:844} : {width:1000, height:720},
    reducedMotion: cancel ? 'reduce' : 'no-preference'
  });
  const host = gallery ? '#stage' : preview;
  const layer = page.locator(host + ' .art-opening');
  const errors = [], channels = new Set();
  let held, requested = 0, bundle, complete = false, metadata;
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().endsWith('/metadata.json')) metadata = response;
    if (response.url().includes('/zoom/' + id + '.bin')) bundle = response;
  });
  page.on('requestfinished', request => {
    const url = request.url(), tile = url.match(nativeTile);
    if (tile) channels.add(tile[1]);
    if (url.includes('/zoom/' + id + '.bin')) complete = true;
  });
  // Concurrent room downloads are unrelated to this check. Leave them pending until page.close().
  await page.route(/\/(?:zoom|oeuvres)\/[^/]+\.glb$/, route => {
    if (route.request().url().endsWith('/' + id + '.glb') && !cancel) return route.continue();
  });
  await page.route('**/zoom/' + id + '.bin', route => {
    requested++;
    if (cancel) { held = route; return; }
    if (mode === 'fallback') return route.fulfill({status:503, body:'Unavailable'});
    return route.continue();
  });
  try {
    await page.goto(target, {waitUntil:'domcontentloaded'});
    if (gallery) {
      await page.click('#enter-gallery');
      await page.click('#tour-step');
      await page.waitForFunction(() => document.querySelector('#tour-step').innerText === 'Next');
      await page.click('#scene');
    } else {
      await page.locator('[data-work="' + id + '"]').click();
    }
    const title = await page.locator('#card-title').innerText();
    const start = Date.now();
    // Observe the actual opening state before a locally cached asset can finish.
    await Promise.all([layer.waitFor({state:'visible'}), page.click('#card-view')]);
    assert.equal(await page.locator(host).getAttribute('aria-busy'), 'true');
    const animation = await layer.locator('.opening-track').evaluate(el => getComputedStyle(el, '::after').animationName);
    assert.equal(animation === 'none', cancel, 'Loading motion must follow the device setting');
    if (cancel) {
      assert(held, 'Expected a pending artwork bundle');
      const aborted = page.waitForEvent('requestfailed', {
        predicate: request => request === held.request(), timeout:5000
      });
      await page.click(preview + ' .preview-back');
      await page.waitForSelector('#work-dialog[open]');
      await held.fulfill({status:503, body:'Delayed response'});
      assert.match((await aborted).failure().errorText, /ABORTED/);
      assert.equal(await layer.count(), 0);
      assert.equal(await page.locator(host).getAttribute('aria-busy'), null);
      assert.equal(await page.locator(host).isVisible(), false);
      console.log('Back cancelled the pending download with reduced motion enabled.');
    } else {
      await layer.waitFor({state:'detached', timeout:25000});
      const elapsed = Date.now() - start;
      assert.equal(await page.locator(host).getAttribute('aria-busy'), null);
      assert(requested > 0, 'Missing bundle request for ' + id);
      if (mode !== 'fallback') assert(complete && bundle?.ok(), 'Bundle did not finish before reveal on the test server');
      if (iframe) {
        await checkEmbedded(page);
      } else {
        const panel = page.locator(host + ' [data-inspection]');
        await panel.waitFor({state:'visible'});
        const level = Number(await panel.getAttribute('data-hd-level'));
        assert(level > 0, 'HD view missing at reveal');
        assert.equal(await panel.locator('[role=status]').innerText(), '');
        if (mode === 'fallback') {
          assert.equal(bundle.status(), 503);
          assert.deepEqual([...channels].sort(), ['D','albedo'], 'Expected both native channels');
        } else {
          await checkOfflineZoom(page, host, metadata, level);
        }
      }
      console.log(mode, id, 'revealed in', elapsed, 'ms');
      if (gallery) {
        await page.click('#leave');
        await page.waitForSelector('#tour-step');
        assert.equal(await page.innerText('#tour-step'), 'Next');
        assert.equal(await page.evaluate(() => info().v), title);
      } else await page.click(preview + ' .preview-back');
    }
    if (!gallery) {
      await page.waitForSelector('#work-dialog[open]');
      assert.equal(await page.innerText('#card-title'), title);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function run() {
  assert(target, 'Pass the local or deployed gallery URL.');
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    for (const mode of ['cancel','collection','fallback','gallery']) await check(browser, mode);
    if (options.length) {
      const response = await fetch(new URL('catalogue.json', target));
      const demos = (await response.json()).filter(entry => entry.viewer).map(entry => entry.id);
      const selected = options.includes('--viewers') ? demos : options.map(option => option.replace(/^--viewer=/,''));
      assert(selected.length > 0, 'No embedded viewers in catalogue');
      for (const id of selected) {
        assert(demos.includes(id), 'Unknown embedded viewer: ' + id);
        await check(browser, 'iframe', id);
      }
    }
    console.log('Artwork opening checks passed.');
  } finally {
    await browser.close();
  }
}
run().catch(error => {console.error(error); process.exitCode = 1;});
