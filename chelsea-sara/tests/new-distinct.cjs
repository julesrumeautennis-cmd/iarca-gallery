const {test} = require('node:test');
const assert = require('node:assert/strict');
const {assertDistinct} = require('./new-collection.cjs');

// The same diagonal field in two independently generated orientations.
function sample(id, rotate, offset) {
  const pixels = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const [u,v] = rotate ? [y,31-x] : [x,y];
    pixels.push(7*u+offset,7*v+offset,3*(u+v)+offset);
  }
  return {id,pixels};
}
const original = sample('source',false,0);
test('renaming a painting does not make it a new work', () => {
  assert.throws(() => assertDistinct([original,sample('copy',false,0)]), /may duplicate/);
});
test('rotation and small colour changes are detected together', () => {
  assert.throws(() => assertDistinct([original,sample('copy',true,2)]), /may duplicate/);
});
test('two different photographs can share a size', () => {
  assert.doesNotThrow(() => assertDistinct([original,sample('other',false,30)]));
});
