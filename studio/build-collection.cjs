// Build the portable collection from the original Studio sources without changing those sources.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const batch = require('./december-27.json');
const {checkBatch} = require('./inventory.cjs');
const previousSurfaces = [require('./december-17-surfaces.json'), require('./december-20-surfaces.json'), require('./fifteen-surfaces.json'), require('./december-27-surfaces.json')];
const workspace = path.resolve(process.env.IARCA_WORKSPACE || path.join(__dirname, '../..'));
const src = path.join(workspace, 'Iarca - Chelsea/Studio/src');
const site = path.resolve(__dirname, '../chelsea-sara');
const modules = path.join(workspace, '.tools/node_modules');
const esbuild = require(path.join(modules, 'esbuild'));
const sharp = require(path.join(modules, 'sharp'));
const {framedSize} = require(path.join(src, 'mount.cjs'));
const read = file => fs.readFileSync(file, 'utf8');
const data = file => JSON.parse(read(file));
const output = (file, contents) => fs.writeFileSync(path.join(site, file), contents);
const json = obj => JSON.stringify(obj, null, 2) + '\n';
const records = data(path.join(site, 'artwork-records.json'));
const works = data(path.join(site, 'catalogue.json'));
const verified = data(path.join(site, 'verified-works.json'));
const metadata = data(path.join(src, 'zoom/metadata.json'));
const regions = data(path.join(src, 'zoom/motion-regions.json'));
// The original Studio installation predates the previous December additions.
for (const snapshot of previousSurfaces) {
  Object.assign(metadata, snapshot.metadata);
  Object.assign(regions, snapshot.regions);
}
checkBatch(batch, works, verified, true);
const args = process.argv.slice(2);
const homeOnly = args.length === 1 && args[0] === '--home';
const fromRelease = args[0] === '--archive';
const packages = fromRelease || args[0] === '--packages';
const release = packages || args[0] === '--surfaces';
assert(homeOnly || !args.length || (release && args.length === (fromRelease ? 3 : packages ? 2 : 4)),
  'Usage: node studio/build-collection.cjs [--home | --archive OWNER/REPO TAG | --packages WEB_EXPORTS | --surfaces PUBLIC_DIRECTORY TARGETS_JSON MOTION_REGIONS_JSON]');
const assets = fromRelease ? fs.mkdtempSync(path.join(require('node:os').tmpdir(),'iarca-review-')) : release && path.resolve(args[1]);
const webRoot = id => packages ? path.join(assets,id) : assets;

// Read only the portable web package, one work at a time. Keep the large viewer and Studio files remote.
let releaseInventory;
async function fetchWebPackage(id) {
  const {execFileSync} = require('node:child_process');
  const {setTimeout: delay} = require('node:timers/promises');
  const [, repo, tag] = args;
  assert(/^[\w.%-]+\/[\w.-]+$/.test(repo) && /^[\w.][\w.-]*$/.test(tag) && /^DSC-\d+$/.test(id));
  // The download directory is private to this build. Retry interrupted reads of this file only.
  async function readRelease(command, file) {
    for (let attempt = 0; ; attempt++) {
      try {
        return execFileSync('gh', command, {encoding:'utf8',timeout:300000,maxBuffer:4*1024*1024});
      } catch (error) {
        if (file) fs.rmSync(file,{force:true});
        if (attempt === 4 || error.code === 'ENOENT') throw error;
        await delay(2500 * 2 ** attempt);
      }
    }
  }
  releaseInventory ??= JSON.parse(await readRelease(['release','view',tag,'-R',repo,'--json','assets'])).assets;
  const remote = releaseInventory;
  const dir=webRoot(id), filename=id+'-web.zip';
  fs.mkdirSync(dir);
  async function download(name, maxBytes) {
    const entry=remote.find(a=>a.name===name);
    assert(entry && entry.state.toLowerCase()==='uploaded' && entry.size>0 && entry.size<maxBytes && /^sha256:[a-f0-9]{64}$/.test(entry.digest));
    const file=path.join(dir, name);
    await readRelease(['release','download',tag,'-R',repo,'--pattern',name,'-D',dir],file);
    assert.equal(fs.statSync(file).size,entry.size);
    const hash=require('node:crypto').createHash('sha256'), chunk=Buffer.alloc(1024*1024);
    const fd=fs.openSync(file,'r');
    try {
      let n;
      while ((n=fs.readSync(fd,chunk))>0) hash.update(chunk.subarray(0,n));
    } finally { fs.closeSync(fd); }
    const sha=hash.digest('hex');
    assert.equal('sha256:'+sha,entry.digest);
    return {file,sha};
  }
  const sums=await download(id+'-full-SHA256SUMS',65536);
  const zip=await download(filename,256*1024*1024);
  assert(read(sums.file).split('\n').includes(zip.sha+'  '+filename));
  for (const file of ['ARCHIVE-SHA256SUMS', ...packageNames(id)]) {
    const destination=path.join(dir,file);
    fs.mkdirSync(path.dirname(destination),{recursive:true});
    const fd=fs.openSync(destination,'wx');
    try { execFileSync('unzip',['-p',zip.file,file],{stdio:['ignore',fd,'inherit']}); }
    finally { fs.closeSync(fd); }
  }
  fs.unlinkSync(zip.file);
}

const packageNames = id => ['verified-works.json','metadata.json','motion-regions.json','zoom/' + id + '.bin',
  ...['front','paint','height'].map(suffix => 'motion/' + id + '-' + suffix + '.webp')];
async function verifyPackage(folder, id) {
  const checks = new Map(read(path.join(folder, 'ARCHIVE-SHA256SUMS')).trim().split('\n').map(line =>
    [line.slice(66),line.slice(0,64)]));
  for (const name of packageNames(id)) {
    const digest = require('node:crypto').createHash('sha256');
    for await (const chunk of fs.createReadStream(path.join(folder,name))) digest.update(chunk);
    assert.equal(digest.digest('hex'),checks.get(name),id + ' failed checksum for ' + name);
  }
}

async function registerSurface(work) {
  const {id} = work;
  const dir = webRoot(id);
  if (packages) await verifyPackage(dir, id);
  const targets = data(packages ? path.join(dir,'verified-works.json') : args[2]);
  const atlas = data(packages ? path.join(dir,'motion-regions.json') : args[3]);
  const hd = packages ? 'viewers/' + id + '/red/' : 'tactum/' + id + '/';
  const base = packages ? path.join(dir,'site/red') : path.join(dir,hd);
  const meta = packages ? data(path.join(dir,'metadata.json'))[id] : data(path.join(base,'metadata.json'));
  const {tileSize, imageWidth, imageHeight, maxLevel, canvasSize, pixelSizeMM, zScale, dataRegion} = meta;
  assert(tileSize === 256 && canvasSize === tileSize * 2 ** maxLevel && meta.heightFields.D.heightRangeMM > 0);
  if (!packages) assert(meta.channels.includes('albedo') && meta.channels.includes('D'), id + ' missing native channels');
  assert(Math.abs(imageWidth / imageHeight * work.canvas[1] / work.canvas[0] - 1) < .01, id + ' unwarranted crop');
  for (const key of ['detail', 'detail2']) {
    const target = targets[id]?.[key];
    assert(target?.length === 2 && target.every(n => n > 0 && n < 1), id + ' missing ' + key);
    verified[id][key] = target;
  }
  assert.notDeepEqual(verified[id].detail, verified[id].detail2);
  assert(atlas[id]?.length === 3, id + ' expected overview and two motion regions');
  for (const [n,key] of ['detail','detail2'].entries()) {
    const [x,y,w,h] = atlas[id][n+1][0], [u,v] = verified[id][key];
    assert(x <= u && x+w >= u && y <= v && y+h >= v, id + ' target outside the motion atlas');
  }
  regions[id] = atlas[id];
  metadata[id] = {tileSize,imageWidth,imageHeight,maxLevel,canvasSize,pixelSizeMM,zScale,dataRegion,heightFields:{D:meta.heightFields.D}};
  // Private web exports omit the native archive. CD verifies that archive on the staged host.
  const tilesOnDisk = !packages || fs.existsSync(base);
  let count = 0;
  for (let level = 0; level <= maxLevel; level++) {
    const span = canvasSize / 2 ** level;
    for (let x = 0; x * span < imageWidth; x++) for (let y = 0; y * span < imageHeight; y++) {
      for (const channel of ['albedo', 'D']) {
        const tile = path.join(base, channel, String(level), String(x), y + '.png');
        if (tilesOnDisk) assert(fs.statSync(tile).size > 32, id + ' empty tile');
        count++;
      }
    }
  }
  const pack = fs.openSync(path.join(dir, 'zoom', id + '.bin'), 'r');
  const header = Buffer.alloc(20);
  try {
    assert.equal(fs.readSync(pack, header), header.length);
    assert.equal(header.toString('ascii', 0, 4), 'IAR1');
    assert.deepEqual([4,8,12,16].map(offset => header.readUInt32LE(offset)), [imageWidth,imageHeight,maxLevel,count]);
    assert(fs.fstatSync(pack).size > 20 + count * 16, id + ' truncated bundle');
  } finally { fs.closeSync(pack); }
  for (const suffix of ['front', 'height', 'paint']) {
    const name = 'motion/' + id + '-' + suffix + '.webp';
    const file = path.join(dir, name);
    const info = await sharp(file).metadata();
    assert.equal(info.format, 'webp');
    if (suffix === 'front') assert(Math.abs(info.width / info.height * imageHeight / imageWidth - 1) < .01);
    else assert.deepEqual([info.width, info.height], [2688, 2048]);
  }
  work.hd = hd;
  if (packages) work.viewer = 'viewers/' + id + '/demo/';
  delete work.photoOnly;
}

function edit(source, before, after) {
  assert(source.includes(before), 'The Studio source has changed near ' + before);
  return source.replace(before, () => after);
}
// Keep the normal room and 3D code paths. Only works awaiting a dataset use the photograph action.
function adapt(name) {
  if (name === 'accueil.js') return read(path.join(__dirname, 'room/home.js'));
  let code = read(path.join(src, name));
  if (name === 'catalogue.js') {
    code = edit(code, 'if (warm) warmArtwork(entry,source);', 'setCard(entry); if (warm && !entry.photoOnly) warmArtwork(entry,source);');
    code = edit(code, 'link.hidden = !entry.listing;', "link.hidden = !entry.listing; if (!entry.listing) link.removeAttribute('href');");
    code = edit(code, 'entry.detail ?', 'entry.detail && !entry.photoOnly ?');
    // An explicit null means the listing has no verified physical dimensions.
    // Older catalogue records that omit canvas retain their original presentation.
    code = edit(code, 'size.hidden = !entry.inches;', 'size.hidden = !entry.inches && entry.record?.canvas !== null;');
    code = edit(code, "size.textContent = entry.inches ? entry.inches.join(' × ') + ' in' : '';",
      "size.textContent = entry.inches ? entry.inches.join(' × ') + ' in' : entry.record?.canvas === null ? 'Dimensions unconfirmed' : '';");
    code = edit(code, "from:source},'');", "from:source},'',source==='catalogue'?'#artwork/'+w.id+'/photo':location.href);");
    // The room now owns its navigation and does not use the former Studio menu.
    code = edit(code, ", menu = el('visit-menu')", '').replaceAll('    menu.open = false;\n', '');
    code = code.replace(/  el\('browse-works'\)[\s\S]*?(?=  return \{showGallery)/, '');
    return "import {setCard} from 'gallery-photograph';\n" + code;
  }
  throw new Error('No adapter for ' + name);
}

const plugin = {name: 'collection', setup(build) {
  build.onResolve({filter: /^gallery-photograph$/}, () => ({path: path.join(__dirname, 'photograph.js')}));
  build.onLoad({filter: /\/(?:accueil|catalogue)\.js$/}, ({path: file}) => ({
    contents: adapt(path.basename(file)), loader:'js', resolveDir:src
  }));
  build.onLoad({filter: /\/(?:collection|inspection)\.js$/}, ({path: file}) => {
    if (path.dirname(file) === src) return {
      contents: require('./room/inspector.cjs')(path.basename(file),read(file),edit), loader:'js',resolveDir:src
    };
  });
  const overrides = {'artwork-records.json':records, 'verified-works.json':verified, 'metadata.json':metadata, 'motion-regions.json':regions};
  build.onLoad({filter: /\.json$/}, ({path: file}) => {
    const value = overrides[path.basename(file)];
    if (value && file.startsWith(src + path.sep)) return {contents:json(value),loader:'json'};
  });
}};
async function bundle(file) {
  const result = await esbuild.build({entryPoints:[path.join(src,file)], plugins:[plugin], loader:{'.glsl':'text'},
    bundle:true, nodePaths:[modules], write:false, minify:true, legalComments:'none'});
  return result.outputFiles[0].text;
}

function shell() {
  const embedded = json(works).replaceAll('<','\\u003c');
  const html = read(path.join(src,'shell.html'))
    .replace(/<section id="gallery"[\s\S]*?(?=<dialog id="work-dialog")/,
      '<section id="gallery" aria-label="Gallery rooms" inert><div id="room-mount"></div>' +
      '<div id="room-status" role="status" hidden></div></section>\n')
    .replace(/<dialog id="visit-guide"[\s\S]*?<\/dialog>/, '')
    .replace('</style>', '#room-status{position:absolute;inset:45% 0 auto;text-align:center}#room-status button{display:inline-block;padding:12px;text-decoration:underline}</style>')
    .replace('__VISIT_CSS__', () => read(path.join(src,'visit.css')))
    .replace('__ART_CSS__', () => read(path.join(src,'artwork.css')) + '\n' + read(path.join(__dirname,'photograph.css')))
    .replace('__REF__','reference.png').replace('__SARA_REF__','sara-reference.jpg')
    .replace('id="card-photo"', 'id="card-photo" aria-describedby="artwork-description"')
    .replace('<h2 id="card-title"></h2>', '<h2 id="card-title"></h2><span id="artwork-description" class="sr-only"></span>')
    .replace('__MODELS__', () => read(path.join(__dirname,'photograph.html')) +
      '<script type="application/json" id="catalogue-data">' + embedded + '</script>')
    .replace('__SCRIPT__','<script src="accueil.js"></script>');
  return html;
}

async function main() {
  if (homeOnly) {
    const home = await bundle('accueil.js');
    output('collection.js', await bundle('collection.js'));
    output('index.html', shell());
    output('accueil.js', home);
    return;
  }
  for (const {id,title,canvas,provisional,description,url,inches,native,medium} of batch) {
    const prefix = 'catalogue/' + id + '/';
    for (const [name, edge] of [['photo.webp',1500],['miniature.webp',460]]) {
      const {width,height} = await sharp(path.join(site,prefix,name)).metadata();
      assert.equal(Math.max(width,height),edge);
      assert(Math.abs(width / height * native[1] / native[0] - 1) < .003, id + ' aspect ratio changed');
    }
    assert(typeof medium==='string' && medium.trim(), id+' missing medium');
    records[id] = {added:'2026-12-27',title,url,medium,
      canvas:inches === null ? null : inches.map(n => Number((n*.0254).toFixed(5)))};
    verified[id] = {listing:url,inches};
    const entry = {id,title,canvas,frame:framedSize(canvas),room:null,provisional,photo:prefix+'photo.webp',
      thumbnail:prefix+'miniature.webp',description,details:['Digital model dimensions are provisional.'],photoOnly:true};
    const index = works.findIndex(w => w.id === id);
    if (index < 0) works.push(entry);
    else {
      assert(release || works[index].photoOnly, 'Refusing to replace an installed surface with a photograph.');
      works[index] = entry;
    }
    if (fromRelease) await fetchWebPackage(id);
    if (release) await registerSurface(entry);
    if (fromRelease) {
      fs.unlinkSync(path.join(webRoot(id),'zoom',id+'.bin'));
      console.log(id, 'verified and released the temporary zoom bundle');
    }
  }
  assert.equal(new Set(works.map(w => w.id)).size, works.length);
  for (const {id,photoOnly} of works) {
    if (photoOnly) continue;
    assert(metadata[id]?.heightFields?.D?.heightRangeMM > 0 && regions[id]?.length === 3,
      id + ' would lose its native surface or inspection regions');
  }
  const home = await bundle('accueil.js');
  const collection = release && await bundle('collection.js');
  const html = shell();
  if (release) {
    for (const {id} of batch) for (const suffix of ['front','paint','height']) {
      const file = 'motion/' + id + '-' + suffix + '.webp';
      if (webRoot(id) !== site) fs.copyFileSync(path.join(webRoot(id),file),path.join(site,file));
    }
    output('collection.js',collection);
  }
  output('artwork-records.json',json(records));
  output('verified-works.json','{\n' + Object.entries(verified).map(([id, value]) =>
    '  ' + JSON.stringify(id) + ': ' + JSON.stringify(value).replace(/":/g,'": ').replaceAll(',',', ')).join(',\n') + '\n}\n');
  output('catalogue.json',json(works));
  output('index.html',html);
  output('accueil.js',home);
  console.log(works.length, 'works,', batch.length, release ? 'new 3D surfaces' : 'new photographic previews');
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => { if (fromRelease) fs.rmSync(assets,{recursive:true,force:true}); });
