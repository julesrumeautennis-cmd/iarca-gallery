// Apply the tested gallery lighting to a standalone viewer extracted from the studio archive.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {createHash} = require('node:crypto');
const batch = [...require('./december.json'), ...require('./december-20.json'), ...require('./fifteen.json'), ...require('./december-27.json')];
const bundle = 'assets/index-Bm_7wmz_.js';
const original = '9ca4e478f17182d5f2544f49a592c1c3bc85b779e941da799aeeaa6e5d63536d';
const approved = '10d8d487b6bef14b466c6d3acae9fc09ecd70637320b6abe7fd36921c04e510a';
const sha = buf => createHash('sha256').update(buf).digest('hex');
function install(directory) {
  const meta = JSON.parse(fs.readFileSync(path.join(directory,'red/metadata.json'),'utf8'));
  assert(batch.some(w => w.title === meta.title), 'Expected a registered December painting');
  const file = path.join(directory,bundle);
  assert(fs.lstatSync(file).isFile(), 'Expected a regular JavaScript file');
  const before = sha(fs.readFileSync(file));
  if (before === approved) return;
  assert.equal(before,original,'Unrecognized viewer. Existing file left intact.');
  const overlay = fs.readFileSync(path.join(__dirname,'../chelsea-sara/viewers/DSC-7200',bundle));
  assert.equal(sha(overlay),approved,'Unrecognized lighting code');
  const temporary = file+'.gallery-tmp';
  fs.writeFileSync(temporary,overlay,{flag:'wx'});
  assert.equal(sha(fs.readFileSync(temporary)),approved);
  fs.renameSync(temporary,file);
  console.log(meta.title,'gallery lighting installed');
}
if (require.main === module) {
  assert(process.argv.length >= 3,'Pass the extracted site directory for each selected painting');
  for (const dir of process.argv.slice(2)) install(dir);
}
module.exports = {install};
