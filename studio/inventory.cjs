// The 48-work collection is the baseline. Its order also drives the room links.
const assert = require('node:assert/strict');
const previous = [...require('./december.json'), ...require('./december-20.json'), ...require('./fifteen.json')];
const originals = [
  'Night-In-Haven', 'Beyond-Of-Invisible', 'Country-Boy', 'Fisher-Man', 'Young-Romanian-Peasant',
  'Pot-Study-Lines', 'Red-Guardian', 'Bright-Star-In-Universe', 'DSC-7041', 'Debate', 'DSC-7042',
  'DSC-7043', 'DSC-7046', 'DSC-7047', 'DSC-7050', 'DSC-7052', 'DSC-7165', 'DSC-7199',
  'DSC-7200', 'DSC-7203', 'DSC-7204', 'DSC-7206', 'DSC-7207'
];
const previousIds = previous.map(w => w.id);
assert.deepEqual(previousIds, ['DSC-7208','DSC-7216','DSC-7230','DSC-7233','DSC-7234','DSC-7244','DSC-7245','DSC-7247','DSC-7248','DSC-7250','DSC-7251','DSC-7253','DSC-7256','DSC-7257','DSC-7258','DSC-7260','DSC-7262','DSC-7265','DSC-7274','DSC-7276','DSC-7300','DSC-7302','DSC-7324','DSC-7326','DSC-7357']);
const batchSize = 12;
const unlisted = new Set(["DSC-7274", "DSC-7296", "DSC-7360", "DSC-7364", "DSC-7379"]);
const alternatePhotos = new Map([['DSC-7311','Pot-Study-Lines'], ['IMG-0130','Pot-Study-Lines']]);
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
  assert.equal(batch.length, batchSize, 'Expected exactly ' + batchSize + ' additions');
  const ids = batch.map(w => w.id);
  const all = [...baseline, ...ids];
  assert.equal(new Set(all).size, all.length, 'Duplicate artwork identifier');
  const order = works.map(w => w.id);
  assert.deepEqual(order, allowUnregistered && order.length === baseline.length ? baseline : all,
    'The 48 existing works and the approved additions must remain in catalogue order');
  const listings = new Set(baseline.map(id => verified[id]?.listing).filter(Boolean).map(listingKey));
  for (const {id,title,description,url,native,inches,canvas,provisional} of batch) {
    assert(!alternatePhotos.has(id), id + ' is an alternate photograph of ' + alternatePhotos.get(id));
    assert.match(id, /^DSC-\d{4}$/);
    assert(typeof title === 'string' && title.trim() && typeof description === 'string' && description.trim(),
      id + ' is missing its title or description');
    if (url === null) {
      assert(unlisted.has(id) && title === id && inches === null,
        'Only an unidentified studio photograph may omit its artist listing');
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

module.exports = {checkBatch, previousIds, baseline, batchSize, unlisted};
