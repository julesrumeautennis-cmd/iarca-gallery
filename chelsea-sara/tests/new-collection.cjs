// Run from any directory with Playwright and Chrome installed. CAPTURE saves the review images.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createServer} = require('node:http');
const {once} = require('node:events');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const works = require('../catalogue.json');
const records = require('../artwork-records.json');
const verified = require('../verified-works.json');
const {checkBatch, previousIds, baseline, unlisted} = require('../../studio/inventory.cjs');

function checkInventory(ids, photosOnly = false) {
  const byId = new Map(works.map(w => [w.id, w]));
  assert.equal(byId.size, works.length, 'Duplicate catalogue identifier');
  for (const id of baseline) assert(byId.has(id), 'Missing artwork ' + id);
  if (!ids) {
    const batch = require('../../studio/december-27.json');
    ids = checkBatch(batch, works, verified);
    for (const {id,title,description,inches,url,canvas} of batch) {
      const entry = byId.get(id);
      assert.equal(entry.title, title, id + ' wrong photograph title');
      assert.equal(entry.description, description, id + ' wrong visual description');
      assert.equal(records[id]?.title, title);
      assert.equal(records[id]?.url, url);
      assert.equal(verified[id]?.listing, url);
      assert.deepEqual(verified[id]?.inches, inches);
      assert.deepEqual(records[id]?.canvas, inches === null ? null : inches.map(n => Number((n*.0254).toFixed(5))),
        id + ' the physical size must come from the listing');
      assert.deepEqual(entry.canvas, canvas);
      assert(entry.provisional && entry.room === null, id + ' must be a provisional Collection model');
    }
  }
  for (const id of ids) assert(byId.has(id), 'Missing artwork ' + id);
  for (const key of ['photo','thumbnail']) {
    assert.equal(new Set(works.map(w => w[key])).size, works.length, 'Reused ' + key + ' path');
  }
  for (const id of ids) {
    const listing = verified[id]?.listing;
    if (listing === null && unlisted.has(id)) {
      assert.equal(records[id].title, id);
      assert.equal(verified[id].inches, null);
      continue;
    }
    assert(listing && works.filter(w => verified[w.id]?.listing === listing).length === 1,
      id + ' must have its own artist listing');
  }
  const pair = (values, name, max = Infinity) => {
    assert(Array.isArray(values) && values.length === 2 &&
      values.every(n => Number.isFinite(n) && n > 0 && n < max), name);
  };
  return ids.map(id => {
    assert.match(id, /^[a-zA-Z0-9-]+$/);
    const entry = byId.get(id), spec = verified[id] || {}, record = records[id] || {};
    const title = spec.title || record.title || entry.title;
    assert(title?.trim(), id + ' missing title');
    assert.equal(entry.photo, 'catalogue/' + id + '/photo.webp');
    assert.equal(entry.thumbnail, 'catalogue/' + id + '/miniature.webp');
    if (photosOnly) return {...entry, ...spec, title, photosOnly};
    assert(!entry.photoOnly, id + ' is awaiting its 3D surface');
    assert(records[id] && verified[id] && entry.description?.trim(), id + ' missing record, coordinates or description');
    pair(entry.canvas, id + ' canvas');
    pair(entry.frame, id + ' frame');
    assert(entry.frame.every((n, i) => n > entry.canvas[i]), id + ' frame must contain the canvas');
    if (spec.inches) pair(spec.inches, id + ' dimensions in inches');
    else assert(entry.provisional, id + ' unspecified size must remain provisional');
    for (const key of ['detail', 'detail2']) pair(spec[key], id + ' ' + key, 1);
    assert.notDeepEqual(spec.detail, spec.detail2, id + ' repeated detail');
    assert(entry.hd || entry.viewer, id + ' needs a native viewer dataset');
    return {...entry, ...spec, title, hd: entry.hd || 'viewers/' + id + '/red/'};
  });
}

// Runs inside Chrome. One-step canvas resizing can sample very different thin
// lines on GPU and software backends. Average every decoded pixel in a fixed
// grid instead. Rounded boundaries partition the full extent without gaps.
async function sampleImages(sources) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  const result = [];
  for (const src of sources) {
    const image = new Image();
    image.src = src;
    await image.decode().catch(() => { throw new Error('Could not decode ' + src.slice(0, 100)); });
    const width = canvas.width = image.naturalWidth;
    const height = canvas.height = image.naturalHeight;
    if (width < 32 || height < 32) throw new Error('Image smaller than comparison grid');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const rgb = [];
    for (let row = 0; row < 32; row++) {
      const top = Math.round(row * height / 32), bottom = Math.round((row + 1) * height / 32);
      for (let col = 0; col < 32; col++) {
        const left = Math.round(col * width / 32), right = Math.round((col + 1) * width / 32);
        const count = (right - left) * (bottom - top);
        let r = 0, g = 0, b = 0;
        for (let y = top; y < bottom; y++) {
          let i = (y * width + left) * 4;
          for (let x = left; x < right; x++, i += 4) {
            r += pixels[i]; g += pixels[i+1]; b += pixels[i+2];
          }
        }
        rgb.push(r / count, g / count, b / count);
      }
    }
    result.push({width, height, rgb});
  }
  return result;
}

function checkPreview(id, full, img) {
  assert(Math.abs(img.width * full.height / (img.height * full.width) - 1) < .008, id + ' aspect ratio');
  const error = meanError(full.rgb, img.rgb);
  assert(error < 12, id + ' mismatched preview or rotation, mean RGB error ' + error.toFixed(2));
  return error;
}

async function inspectImages(page, work) {
  const {id, photo, thumbnail} = work;
  const urls = [photo, thumbnail];
  if (!work.photosOnly) urls.push(...['front', 'paint', 'height'].map(k => 'motion/' + id + '-' + k + '.webp'));
  const [full, thumb, front, paint, height] = await page.evaluate(sampleImages, urls);
  assert.equal(Math.max(full.width, full.height), 1500, id + ' photo long edge');
  assert.equal(Math.max(thumb.width, thumb.height), 460, id + ' miniature long edge');
  for (const img of [thumb, front].filter(Boolean)) checkPreview(id, full, img);
  for (const atlas of [paint, height].filter(Boolean)) {
    assert.deepEqual([atlas.width, atlas.height], [2688, 2048], id + ' transition atlas');
    assert(Math.max(...atlas.rgb) > Math.min(...atlas.rgb), id + ' empty transition atlas');
  }
  return full.rgb;
}

function meanError(a, b) {
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
}

// A reused photograph can be renamed, resized, rotated or re-encoded.
// Compare every pair, including the older catalogue, in the same colour space.
async function checkDistinctPaintings(page) {
  const images = await page.evaluate(sampleImages, works.map(w => w.thumbnail));
  return assertDistinct(images.map(({rgb}, i) => ({id: works[i].id, pixels: rgb})));
}

function assertDistinct(images) {
  let closest = Infinity, pairs = 0;
  for (let i = 0; i < images.length; i++) {
    let pixels = images[i].pixels;
    assert.equal(pixels.length, 32*32*3, 'Expected a normalized RGB preview');
    for (let turn = 0; turn < 4; turn++) {
      const mirror = pixels.map((_,j) => {
        const pos = Math.floor(j/3), x = pos%32;
        return pixels[(pos + 31 - 2*x)*3 + j%3];
      });
      for (const other of images.slice(0,i)) {
        const error = Math.min(meanError(other.pixels,pixels), meanError(other.pixels,mirror));
        assert(error > 8, images[i].id + ' may duplicate ' + other.id + ' at ' + turn * 90 + ' degrees or its reflection');
        closest = Math.min(closest,error);
        if (!turn) pairs++;
      }
      pixels = pixels.map((_, j) => {
        const pos = Math.floor(j / 3), x = pos % 32, y = Math.floor(pos / 32);
        return pixels[((31-x)*32+y)*3 + j%3];
      });
    }
  }
  console.log(pairs,'distinct artwork pairs checked in four orientations and their reflections. Closest mean RGB difference',closest.toFixed(2));
}

async function capture(page, name) {
  if (!process.env.CAPTURE) return;
  fs.mkdirSync(process.env.CAPTURE, {recursive: true});
  if (process.env.CAPTURE_FORMAT === 'jpeg')
    await page.screenshot({path: path.join(process.env.CAPTURE, name + '.jpg'), quality: 88});
  else await page.screenshot({path: path.join(process.env.CAPTURE, name + '.png')});
}

async function checkCards(browser, url, selected) {
  for (const [mode, width, height] of [['desktop', 1440, 900], ['phone', 390, 844], ['landscape', 844, 390]]) {
    const touch = mode !== 'desktop';
    const page = await browser.newPage({viewport: {width, height}, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce'});
    const errors = [], seen = new Map();
    page.on('pageerror', e => errors.push(e.message));
    // Exclude warm downloads during card checks. Pending works should never start them.
    if (!selected.every(w => w.photoOnly))
      await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {value: {saveData: true}}));
    page.on('request', r => {
      if (selected.some(w => w.photoOnly && r.url().includes('/zoom/' + w.id + '.bin')))
        errors.push('Unexpected 3D request for a photograph');
    });
    const activate = loc => touch ? loc.tap() : loc.click();
    try {
      await page.goto(url, {waitUntil: 'domcontentloaded'});
      assert.deepEqual(await page.locator('[data-work]').evaluateAll(tiles => tiles.map(t => t.dataset.work)),
        works.map(w => w.id), 'Rendered collection order differs from this checkout');
      assert.equal(await page.innerText('#work-count'), works.length + ' artworks');
      if (!touch) await checkDistinctPaintings(page);
      for (const work of selected) {
        const {id, title, thumbnail} = work;
        const tile = page.locator('[data-work="' + id + '"]');
        await tile.scrollIntoViewIfNeeded();
        const image = tile.locator('img');
        assert.equal(await image.getAttribute('src'), thumbnail);
        assert.equal(await tile.innerText(), title);
        await image.evaluate(el => el.decode());
        assert(await image.evaluate(el => {
          const box = el.getBoundingClientRect(), frame = el.parentNode.getBoundingClientRect();
          return getComputedStyle(el).objectFit === 'contain' && box.width > 0 && box.height > 0 &&
            box.left >= frame.left - 1 && box.right <= frame.right + 1 &&
            box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
        }), id + ' cropped thumbnail');
        if (!touch) {
          const rgb = await inspectImages(page, work);
          for (const [other, pixels] of seen) assert(meanError(rgb, pixels) > 1, id + ' duplicates ' + other);
          seen.set(id, rgb);
        }
        await activate(tile);
        await page.waitForSelector('#work-dialog[open]');
        await page.waitForSelector('#card-photo:visible');
        assert.equal(await page.innerText('#card-title'), title);
        assert.equal(await page.getAttribute('#card-photo', 'alt'), title);
        await page.locator('#card-photo').evaluate(image => image.decode());
        assert.equal(await page.getAttribute('#card-photo','aria-describedby'), 'artwork-description');
        assert.equal(await page.textContent('#artwork-description'), work.description);
        assert.equal(new URL(page.url()).hash, '#artwork/' + id + '/photo');
        const front = 'motion/' + id + '-front.webp';
        const actual = await page.getAttribute('#card-photo', 'src');
        assert(actual === front || (work.photosOnly && actual === work.photo), id + ' wrong card source ' + actual);
        assert.equal(await page.getAttribute('#card-thumb', 'src'), thumbnail);
        assert(await page.isVisible('#card-canvas'), id + ' missing size or confirmation status');
        assert.equal(await page.innerText('#card-canvas'), work.inches === null ?
          'Dimensions unconfirmed' : work.inches.join(' × ') + ' in');
        if (work.listing) assert.equal(await page.getAttribute('#card-source', 'href'), work.listing);
        else {
          assert(unlisted.has(work.id), work.id + ' missing artist link');
          assert.equal(await page.isVisible('#card-source'), false);
          assert.equal(await page.getAttribute('#card-source', 'href'), null);
        }
        assert(await page.evaluate(() => {
          const dialog = document.querySelector('#work-dialog'), img = document.querySelector('#card-photo');
          const fits = selector => {
            const r = document.querySelector(selector).getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.left >= -1 && r.top >= -1 &&
              r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
          };
          return img.naturalWidth > 0 && getComputedStyle(img).objectFit === 'contain' &&
            dialog.scrollWidth <= dialog.clientWidth + 1 && dialog.scrollHeight <= dialog.clientHeight + 1 &&
            ['#card-photo', '#card-close', '#card-title', '#card-canvas', '#card-view'].every(fits);
        }), id + ' does not fit the ' + mode + ' viewport');
        await capture(page, id + '-' + mode);
        if (work.photoOnly) {
          assert.equal(await page.innerText('#card-view'), 'Enlarge photo');
          await activate(page.locator('#card-view'));
          await page.waitForSelector('#photograph[open]');
          await page.waitForFunction(() => !document.querySelector('#enlarge-fit').disabled);
          const photo = page.locator('#enlargement');
          assert.equal(await photo.getAttribute('src'), work.photo);
          const initial = await photo.boundingBox();
          await activate(page.locator('#enlarge-more'));
          assert((await photo.boundingBox()).width > initial.width, id + ' did not zoom');
          await activate(page.locator('#enlarge-fit'));
          assert(await photo.evaluate(el => {
            const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect();
            return r.left >= p.left - 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && r.right <= p.right + 1;
          }), id + ' full view clipped the photograph');
          if (touch) await page.tap('#enlarge-back');
          else await page.keyboard.press('Escape');
          await page.waitForSelector('#photograph', {state: 'hidden'});
          assert.equal(await page.innerText('#card-title'), title);
        } else assert.equal(await page.innerText('#card-view'), 'View in 3D');
        await activate(page.locator('#card-close'));
        await page.waitForSelector('#work-dialog', {state: 'hidden'});
        assert(await tile.isVisible(), id + ' did not return to the collection');
        assert.deepEqual(errors, [], id + ' page errors');
        console.log(mode, id, title);
      }
    } finally { await page.close(); }
  }
}

async function localCheck(selected) {
  const types = {'.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png'};
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(root + path.sep) || !types[path.extname(file)] || !fs.existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {'Content-Type': types[path.extname(file)]});
    fs.createReadStream(file).pipe(response);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({channel: 'chrome'});
    await checkCards(browser, 'http://127.0.0.1:' + server.address().port + '/', selected);
  } finally {
    await browser?.close();
    server.close();
  }
}

module.exports = {checkInventory, checkCards, capture, localCheck, assertDistinct, sampleImages, checkPreview};
if (require.main === module) {
  const photosOnly = process.argv.includes('--photos-only');
  if (photosOnly) console.log('Preview check only. Deployment checks remain required.');
  const ids = process.argv.includes('--previous') ? previousIds : undefined;
  localCheck(checkInventory(ids, photosOnly)).catch(error => { console.error(error); process.exitCode = 1; });
}
