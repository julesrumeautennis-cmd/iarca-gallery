// Read-only smoke test. The deployed site must contain the same works as the checkout.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {checkInventory, checkCards, capture} = require('./new-collection.cjs');

// SwiftShader can stall while the Chrome compositor copies a live WebGL layer.
// Retain the last frame in the test browser only, before the viewer gets its context.
async function retainViewerFrame(page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind, options, ...args) {
      if (this.matches('#collection-preview > canvas') && /^webgl2?$/.test(kind))
        options = {...options, preserveDrawingBuffer: true};
      return getContext.call(this, kind, options, ...args);
    };
  });
}

async function viewerFrame(page, name) {
  if (!process.env.CI) {
    await capture(page, name);
    return page.screenshot({clip: {x: 330, y: 260, width: 240, height: 240}});
  }
  const canvas = page.locator('#collection-preview > canvas');
  await canvas.waitFor({state:'visible'});
  const result = await canvas.evaluate((el, save) => {
    if (el.width !== 900 || el.height !== 760) throw Error('Unexpected viewer resolution');
    const center = document.createElement('canvas');
    center.width = center.height = 240;
    const ctx = center.getContext('2d');
    ctx.drawImage(el, 330, 260, 240, 240, 0, 0, 240, 240);
    const pixels = ctx.getImageData(0, 0, 240, 240).data;
    const colors = new Set();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i+3] > 240) colors.add(pixels[i] * 65536 + pixels[i+1] * 256 + pixels[i+2]);
    }
    return {colors: colors.size, sample: center.toDataURL().split(',')[1],
      png: save ? el.toDataURL().split(',')[1] : null};
  }, !!process.env.CAPTURE);
  assert(result.colors > 100, name + ' blank or unpainted viewer');
  if (result.png) {
    fs.mkdirSync(process.env.CAPTURE, {recursive:true});
    fs.writeFileSync(path.join(process.env.CAPTURE, name + '.png'), Buffer.from(result.png,'base64'));
  }
  return Buffer.from(result.sample, 'base64');
}

function galleryURL(input) {
  const url = new URL(input);
  const local = !process.env.CI && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  const vercel = url.protocol === 'https:' && !url.port &&
    /^iarca(?:-chelsea|-[a-z0-9-]+-jules-rumeaus-projects)?\.vercel\.app$/.test(url.hostname);
  assert((local || vercel) && url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash,
    'Supply the root URL of the Iarca deployment');
  return url.href;
}

// A reachable tile pyramid can still belong to the wrong artwork. Verify its
// registered dimensions and the artist-specific raised and flat inspection points.
function checkNativeSurface(meta, work) {
  const {id,title,canvas} = work;
  const {imageWidth,imageHeight,maxLevel,tileSize,marks,sourceW,sourceH} = meta;
  assert.equal(meta.title, title, id + ' native title does not match the card');
  assert.equal(tileSize, 256);
  assert(Number.isInteger(maxLevel) && maxLevel > 0 && maxLevel <= 8);
  assert.equal(meta.canvasSize, tileSize * 2 ** maxLevel);
  assert([imageWidth,imageHeight].every(n => Number.isInteger(n) && n > 0 && n <= meta.canvasSize));
  assert([sourceW,sourceH].every(n => Number.isInteger(n) && n > 0));
  assert(Math.abs(imageWidth * canvas[1] / (imageHeight * canvas[0]) - 1) < .003 &&
    [meta.widthMM,meta.heightMM].every((n,i) => Math.abs(n - canvas[i]*1000) < .1),
    id + ' registration disagrees with the model proportions');
  assert.equal(meta.defaultHeightChannel,'D');
  assert(meta.channels.includes('D') && meta.channels.includes('albedo') && meta.heightFields.D.heightRangeMM > 0);
  assert(Array.isArray(marks) && marks.some(m => m.mm > 0 && m.local_mesh_peak_mm > 0),
    id + ' lacks a modeled raised landmark');
  assert(marks.some(m => m.mm === 0), id + ' lacks a flat control');
  for (const mark of marks) {
    assert(mark.x >= 0 && mark.x < sourceW && mark.y >= 0 && mark.y < sourceH &&
      mark.label?.trim() && mark.indice?.trim(), id + ' incomplete relief evidence');
    if (mark.mm === 0)
      assert.equal(mark.strand_gain_mm, 0, id + ' added a strand at flat control ' + mark.label);
  }
}

// A software GPU can take minutes to finish a long queue of visible PNGs.
// Count only new tiles for this dataset and level. Repeated responses, other
// paintings and lower-resolution placeholders cannot keep the check alive.
function waitForNativeTiles(page, dataset, native, tiles, trigger, label, options = {}) {
  const idle = options.idle ?? (process.env.CI ? 360000 : 60000);
  const limit = options.limit ?? (process.env.CI ? 900000 : 60000);
  const progress = new Set(native);
  const pending = new Set(tiles.filter(name => !native.has(name)));
  const level = tiles[0].split('/')[1];
  let idleTimer, deadline;
  const start = Date.now();
  let listener;
  const received = new Promise((resolve, reject) => {
    if (!pending.size) return resolve();
    const fail = reason => reject(new Error(label + ' ' + reason + '. Missing ' +
      [...pending].join(', ') + ' after ' + (progress.size - nativeAtStart) + ' new native tiles'));
    const nativeAtStart = progress.size;
    function arm() {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => fail('stopped receiving new tiles'), idle);
    }
    listener = response => {
      if (!response.url().startsWith(dataset.href)) return;
      const name = response.url().slice(dataset.href.length);
      const [channel, lod] = name.split('/');
      if (!['albedo','D'].includes(channel) || lod !== level || !name.endsWith('.png')) return;
      if (!response.ok() || !response.headers()['content-type']?.includes('image/png')) {
        if (pending.has(name)) fail('invalid response for ' + name + ' (HTTP ' + response.status() + ')');
        return;
      }
      if (!progress.has(name)) {
        progress.add(name);
        arm();
        const count = progress.size - nativeAtStart;
        if (process.env.CI && count % 25 === 0)
          console.log(label, count, 'new native tiles in', Math.round((Date.now() - start) / 1000), 's');
      }
      pending.delete(name);
      if (!pending.size) resolve();
    };
    page.on('response', listener);
    arm();
    deadline = setTimeout(() => fail('exceeded the detail time limit'), limit);
  });
  return Promise.all([received, Promise.resolve().then(trigger)]).finally(() => {
    if (listener) page.off('response', listener);
    clearTimeout(idleTimer);
    clearTimeout(deadline);
  });
}

async function checkViewer(browser, url, work) {
  const {id, hd, title} = work;
  const dataset = new URL(hd, url);
  assert.equal(dataset.origin, new URL(url).origin, id + ' unexpected native asset host');
  assert(dataset.pathname.split('/').includes(id) && dataset.pathname.endsWith('/'), id + ' wrong dataset');
  const page = await browser.newPage({viewport: {width: 900, height: 760}, reducedMotion: 'reduce'});
  // An individual software-rendered zoom can keep the GPU process busy for
  // several minutes after a control is hit. Keep the network checks separate.
  page.setDefaultTimeout(process.env.CI ? 360000 : 60000);
  page.setDefaultNavigationTimeout(60000);
  if (process.env.CI) await retainViewerFrame(page);
  const errors = [], native = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/Using original painting tiles|Could not open painting|WebGL.*(?:error|failed)/i.test(message.text()))
      errors.push(message.text().slice(0, 200));
  });
  page.on('response', response => {
    const src = response.url();
    if (!response.ok() && (src.startsWith(dataset.href) || src.includes('/motion/' + id)))
      errors.push(response.status() + ' ' + new URL(src).pathname);
    if (src.startsWith(dataset.href) && response.ok() && response.headers()['content-type']?.includes('image/png'))
      native.add(src.slice(dataset.href.length));
  });
  try {
    const read = await page.request.get(new URL('metadata.json', dataset).href, {maxRedirects: 0});
    assert(read.ok(), id + ' missing native Tactum metadata');
    const meta = await read.json();
    const {imageWidth, imageHeight, maxLevel, tileSize} = meta;
    checkNativeSurface(meta, work);
    const pack = page.waitForResponse(new URL('zoom/' + id + '.bin', url).href);
    const [document, bundle] = await Promise.all([
      page.goto(url + '#artwork/' + id + '/3d', {waitUntil: 'domcontentloaded'}), pack
    ]);
    assert(document.ok() && bundle.ok(), id + ' missing HTML or opening bundle');
    const deployed = await page.evaluate(name => window.iarcaCatalogue.find(e => e.id === name), id);
    for (const key of ['title', 'canvas', 'hd', 'detail', 'detail2', 'photo', 'thumbnail'])
      assert.deepEqual(deployed[key], work[key], id + ' outdated ' + key);
    assert.equal(await page.innerText('#preview-title'), title);
    const controls = page.locator('[data-inspection]');
    await controls.waitFor({state: 'visible'});
    await page.waitForSelector('[data-inspection][data-settled=true]');
    await page.locator('.transfer').waitFor({state: 'hidden'});
    assert.equal(await bundle.finished(), null, id + ' interrupted opening bundle');
    assert.equal(await page.isVisible('.viewer-error'), false);
    await viewerFrame(page, id + '-3d');
    console.log(id, 'full 3D view ready');
    let previous;
    for (const key of ['detail', 'detail2']) {
      const [u, v] = work[key].map(n => work.catalogueHalfTurn ? 1 - n : n);
      const x = Math.floor(u * imageWidth / tileSize), y = Math.floor(v * imageHeight / tileSize);
      const tiles = ['albedo', 'D'].map(channel => [channel, maxLevel, x, y].join('/') + '.png');
      // The first and second detail have the same HD level, button label and
      // settled flag. Observe the actual target responses before trusting the
      // panel, even when the previous frame is still displayed after the click.
      await waitForNativeTiles(page, dataset, native, tiles, () => page.click('#detail-view'), id + ' ' + key);
      for (const name of tiles) assert(native.has(name), id + ' viewer did not fetch ' + name);
      await page.waitForFunction(level => {
        const panel = document.querySelector('[data-inspection]');
        return panel.dataset.settled === 'true' && Number(panel.dataset.hdLevel) === level &&
          document.querySelector('#detail-view').textContent.trim() === 'Next detail' &&
          !document.querySelector('#reset-view').disabled;
      }, maxLevel);
      // Decode separately only after the viewer has requested both native tiles.
      const samples = await page.evaluate(async urls => {
        return Promise.all(urls.map(async src => {
          const image = new Image();
          image.src = src;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 256;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0);
          const data = context.getImageData(0, 0, 256, 256).data;
          const values = new Set();
          for (let i = 0; i < data.length; i += 4) values.add(data[i] * 256 + data[i + 1]);
          return [image.naturalWidth, image.naturalHeight, values.size];
        }));
      }, tiles.map(name => new URL(name, dataset).href));
      for (const [w, h, values] of samples) assert(w === tileSize && h === tileSize && values > 1, id + ' empty tile');
      const view = await viewerFrame(page, id + '-' + key);
      if (previous) assert(!previous.equals(view), id + ' identical rendered details');
      previous = view;
      console.log(id, key, 'native colour and relief at level', maxLevel, 'tile', x, y);
    }
    await page.click('#reset-view');
    await page.waitForSelector('#reset-view:disabled');
    await page.click('.preview-back');
    await page.waitForSelector('#collection-preview', {state: 'hidden'});
    assert.equal(await page.innerText('#card-title'), title);
    await page.click('#card-close');
    await page.waitForSelector('#work-dialog', {state: 'hidden'});
    assert.deepEqual(errors, [], id + ' viewer errors');
  } finally { await page.close(); }
}

async function run(url, selected) {
  const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  try {
    await checkCards(browser, url, selected);
    for (const work of selected) await checkViewer(browser, url, work);
  } finally { await browser.close(); }
}

module.exports = {galleryURL, checkViewer, checkNativeSurface, waitForNativeTiles};
if (require.main === module) {
  const {previousIds, batchSize} = require('../../studio/inventory.cjs');
  const previous = process.argv.includes('--previous');
  const works = checkInventory(previous ? previousIds : undefined);
  const id = process.env.IARCA_CHECK_PAINTING;
  const selected = id ? works.filter(work => work.id === id) : works;
  assert.equal(selected.length, id ? 1 : (previous ? previousIds.length : batchSize), 'Unexpected painting for deployment check');
  run(galleryURL(process.argv[2]), selected).catch(error => { console.error(error); process.exitCode = 1; });
}
