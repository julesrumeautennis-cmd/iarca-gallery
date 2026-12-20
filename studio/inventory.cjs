// The 33-work collection is the baseline. Its order also drives the room links.
const assert = require('node:assert/strict');
const previous = [...require('./december.json'), ...require('./december-20.json')];
const originals = [
  'Night-In-Haven', 'Beyond-Of-Invisible', 'Country-Boy', 'Fisher-Man', 'Young-Romanian-Peasant',
  'Pot-Study-Lines', 'Red-Guardian', 'Bright-Star-In-Universe', 'DSC-7041', 'Debate', 'DSC-7042',
  'DSC-7043', 'DSC-7046', 'DSC-7047', 'DSC-7050', 'DSC-7052', 'DSC-7165', 'DSC-7199',
  'DSC-7200', 'DSC-7203', 'DSC-7204', 'DSC-7206', 'DSC-7207'
];
const previousIds = previous.map(w => w.id);
assert.deepEqual(previousIds, ['DSC-7208','DSC-7216','DSC-7230','DSC-7233','DSC-7234','DSC-7244','DSC-7245','DSC-7247','DSC-7248','DSC-7250']);
const baseline = [...originals, ...previousIds];

function listingKey(value) {
  const url = new URL(value);
  assert(url.protocol === 'https:' && !url.username && !url.password &&
    /^(?:www\.)?iarcagallery\.com$/.test(url.host), 'Invalid artist listing');
  const path = decodeURIComponent(url.pathname).toLowerCase().replace(/\/+$/, '');
  return path === '/copy-of-3d' ? path + '?' + url.searchParams.get('pgid') : path;
}

// Validate additions before the builder can replace any existing records or download any ZIP.
function checkBatch(batch, works, verified, allowUnregistered = false) {
  assert.equal(batch.length, 15, 'Expected exactly fifteen additions');
  const ids = batch.map(w => w.id);
  const all = [...baseline, ...ids];
  assert.equal(new Set(all).size, all.length, 'Duplicate artwork identifier');
  const order = works.map(w => w.id);
  assert.deepEqual(order, allowUnregistered && order.length === baseline.length ? baseline : all,
    'The 33 existing works and fifteen additions must remain in catalogue order');
  const listings = new Set(baseline.map(id => verified[id]?.listing).filter(Boolean).map(listingKey));
  for (const {id,title,description,url,native,inches,canvas,provisional} of batch) {
    assert.match(id, /^DSC-\d{4}$/);
    assert(typeof title === 'string' && title.trim() && typeof description === 'string' && description.trim(),
      id + ' is missing its title or description');
    if (url === null) {
      assert(id === 'DSC-7274' && title === id && inches === null,
        'Only the unidentified studio photograph may omit its artist listing');
    }
    const listing = url === null ? 'unlisted/' + id : listingKey(url);
    assert(!listings.has(listing), id + ' already has an artist listing in the collection');
    listings.add(listing);
    for (const pair of inches === null ? [native,canvas] : [native,inches,canvas])
      assert(Array.isArray(pair) && pair.length === 2 && pair.every(n => Number.isFinite(n) && n > 0),
        id + ' has invalid dimensions');
    assert(native.every(Number.isInteger) && provisional === true, id + ' expected a provisional canvas');
    assert(canvas.every((n,i) => Math.abs(n - 1.27 * native[i] / Math.max(...native)) < 1e-5),
      id + ' provisional dimensions disagree with the photograph');
  }
  return ids;
}

module.exports = {checkBatch, previousIds, baseline};
