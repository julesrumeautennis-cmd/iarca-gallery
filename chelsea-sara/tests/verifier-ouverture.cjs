// node tests/verifier-ouverture.cjs http://127.0.0.1:8919/
// Serve the built catalogue with its zoom bundle and the native Night-In-Haven tiles.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const target = process.argv[2] || 'http://127.0.0.1:8919/';
const work = 'Night-In-Haven';
const packURL = '**/zoom/' + work + '.bin';
const nativeTile = /\/Night-In-Haven\/(albedo|D)\/(\d+)\/\d+\/\d+\.png(?:\?.*)?$/;
const preview = '#collection-preview';

async function back(page, title) {
  await page.locator(preview + ' .preview-back').click();
  await page.locator(preview).waitFor({state:'hidden'});
  await page.locator('#work-dialog[open]').waitFor();
  assert.equal(await page.locator('#card-title').textContent(), title);
  assert.deepEqual(await page.evaluate(() => [history.state.artwork,history.state.view]), [work,'photo']);
}

async function settled(page, level = null) {
  await page.waitForFunction(expected => {
    const controls = document.querySelector('#collection-preview [data-inspection]');
    return !controls.hidden && controls.dataset.settled === 'true'
      && (expected === null || Number(controls.dataset.hdLevel) === expected)
      && controls.querySelector('#detail-view').getAttribute('aria-pressed') === 'false';
  }, level);
  assert.equal(await page.locator(preview + ' .viewer-error').isVisible(), false);
}

async function check(browser, mode) {
  // New contexts and request interception keep the three network scenarios independent.
  const page = await browser.newPage({viewport:{width:900,height:700},reducedMotion:'reduce'});
  const errors = [], originals = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const tile = response.url().match(nativeTile);
    if (tile && response.ok()) originals.push({channel:tile[1],level:Number(tile[2])});
  });
  const channels = level => [...new Set(originals.filter(t => t.level === level).map(t => t.channel))].sort();
  const viewer = page.locator(preview);
  const meter = viewer.locator('.transfer');
  const controls = viewer.locator('[data-inspection]');
  let held;
  await page.route(packURL, route => {
    held = route;
    if (mode === 'fallback') return route.fulfill({status:503,body:'Bundle unavailable'});
    // Intentionally keep the actual fetch pending until we release it or the user exits.
  });
  try {
    await page.goto(target, {waitUntil:'domcontentloaded'});
    const metadata = await page.request.get(new URL('tactum/' + work + '/metadata.json', page.url()).href);
    assert(metadata.ok(), 'Serve the native painting metadata alongside the catalogue');
    const {maxLevel} = await metadata.json();
    const packRequest = page.waitForRequest(packURL);
    await page.locator('[data-work="' + work + '"]').click();
    const title = await page.locator('#card-title').textContent();
    await page.locator('#card-view').click();
    await viewer.waitFor();
    const request = await packRequest;
    if (mode === 'cancel') {
      await meter.waitFor();
      const aborted = page.waitForEvent('requestfailed',{predicate:r => r === request,timeout:10000});
      await back(page, title);
      // Deliver a late response to unblock CDP. Only the application may abort the request.
      await held.fulfill({status:503,body:'Late response'});
      assert.match((await aborted).failure().errorText, /ABORTED/);
      console.log('PASS  Back aborted the in-flight bundle and restored the same painting card.');
      return;
    }

    await controls.waitFor();
    await settled(page);
    const overview = Number(await controls.getAttribute('data-hd-level'));
    assert(overview > 0 && overview < maxLevel);
    assert.deepEqual(channels(overview), ['D','albedo'], 'Opening needs both original painting channels');
    assert.equal(await viewer.getAttribute('aria-busy'), null);
    assert.equal(await viewer.locator('iframe').count(), 0);
    if (mode === 'offline') {
      assert.equal(await meter.isVisible(), true, 'The painting must be usable during the transfer');
      const completed = page.waitForResponse(packURL);
      await held.continue();
      const response = await completed;
      assert(response.ok(), 'Missing zoom bundle');
      assert.equal(await response.finished(), null);
    } else {
      assert.equal((await request.response()).status(), 503);
    }
    await meter.waitFor({state:'hidden'});
    assert.deepEqual(channels(maxLevel), [], 'Fine tiles should be cold before the guided close-up');
    const crop = {clip:{x:330,y:230,width:240,height:240}};
    const before = await page.screenshot(crop);
    if (mode === 'offline') await page.context().setOffline(true);
    await controls.locator('#detail-view').click();
    await settled(page, maxLevel);
    assert(!(await page.screenshot(crop)).equals(before), 'Details must change the displayed canvas');
    if (mode === 'offline') {
      assert.deepEqual(channels(maxLevel), [], 'Offline details must come from the downloaded bundle');
      await page.context().setOffline(false);
      console.log('PASS  Native controls appeared before bundle release. Offline Details reached level ' + maxLevel + '.');
    } else {
      assert.deepEqual(channels(maxLevel), ['D','albedo'], 'Both native channels must survive bundle failure');
      console.log('PASS  After HTTP 503, native colour and depth reached level ' + maxLevel + '.');
    }
    await back(page, title);
  } finally {
    await page.close();
    assert.deepEqual(errors, [], 'Unexpected browser errors during ' + mode);
  }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    for (const mode of ['cancel','offline','fallback']) await check(browser, mode);
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
