// Bundle only the browser tour and its two room models from the studio checkout.
// No app server, login, landing page, analytics, asset service or account links.
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const at = dir => name => path.join(dir,name);
const read = file => fs.readFileSync(file, 'utf8');
const local = at(__dirname);
const src = path.resolve(process.env.IARCA_ROOM_SOURCE || 'painting-room');
const revision = '5313af357401ecb0d7ef77ca49424ad969cbce80';
assert.equal(execFileSync('git',['-C',src,'rev-parse','HEAD'],{encoding:'utf8'}).trim(), revision);
const ui = at(path.join(src,'apps/web/components/exhibit/tour'));
const viewer = at(path.join(src,'packages/viewer/src'));
const design = at(path.join(src,'packages/design'));
const lib = at(path.join(src,'apps/web/lib/iarca'));
const modules = path.resolve(process.env.IARCA_ROOM_MODULES || path.join(src,'apps/web/node_modules'));
const reference = JSON.parse(read(lib('iarca.json')));
const installed = reference.works.filter(w => w.hang).map(({id,hang}) => ({id, ...hang}));
const tour = reference.tour;
const works = JSON.parse(read(local('../../chelsea-sara/catalogue.json')));
assert.deepEqual(installed.map(w=>w.id).sort(), works.filter(w=>w.room).map(w=>w.id).sort());
assert.deepEqual(tour.slice().sort(), installed.map(w=>w.id).sort());
const studio = reference.works.map(({id,studioTitle,provisional,sizeEvidence}) => ({id,studioTitle,provisional,sizeEvidence}));
const layout = read(lib('index.ts')).match(/export const IARCA_LAYOUT = [\s\S]*?\n};/)[0];

function edit(code, pattern, replacement) {
  const result = code.replace(pattern, replacement);
  assert.notEqual(result, code, 'Tour revision changed at ' + pattern);
  return result;
}
function adapt(file) {
  let code = read(ui(file));
  if (file === 'GuidedTour.tsx') {
    code = edit(code, /^import (?:\{ Lockup \}|dynamic|\{ interRoman \}) from .+;$/gm, '');
    code = edit(code, /^const TourView = dynamic.*;$/m, 'import {TourView} from "room-camera";');
    code = edit(code, /className=\{.axd axp gt .*?\} /, 'className="axd axp gt" ');
    code = edit(code, /<a href=\{landing[\s\S]*?<\/h1>/,
      '<h1 className="gt-name"><a href="./" className="gt-home" aria-label="Iarca Gallery home">Iarca Gallery</a></h1>');
    // Make inspection the primary action in both guided and free exploration.
    code = edit(code, /<TourIcon name="zoom" \/>Look closer/g, '3D');
    code = edit(code, '<a className={buttonClass("secondary", "m")}', '<a className={buttonClass("accent", "m")}');
    code = edit(code, 'buttonClass("accent", "m")} onClick={() => next(place.index)}',
      'buttonClass("secondary", "m")} onClick={() => next(place.index)}');
    // A named room link has an exact arrival position, even on the first frame.
    code = edit(code, 'else if (p.view === "walk" && from.view === "stop")',
      'else if (p.view === "walk" && p.room) v.toRoom(p.room, {instant});\n      else if (p.view === "walk" && from.view === "stop")');
    code = edit(code, 'if (p.view === "walk" || p.view === "collection") return;',
      'if ((p.view === "walk" && !p.room) || p.view === "collection") return;');
    code = edit(code, 'else { go({ view: "walk" }); view.current?.toRoom(p.room); }',
      'else go({view:"walk", room:p.room});');
  }
  if (file === 'TourMenu.tsx') {
    code = edit(code, 'id="gt-help"', 'id="gt-menu-help"');
    code = edit(code, 'Look closer opens it on its own', 'Select 3D to open the painting on its own');
  }
  if (file === 'CollectionGrid.tsx') {
    code = edit(code, 'Look closer', '3D');
    code = edit(code, 'buttonClass(open.stop !== null ? "secondary" : "accent", "m")', 'buttonClass("accent", "m")');
    code = edit(code, 'buttonClass("accent", "m")} onClick={() => onStop', 'buttonClass("secondary", "m")} onClick={() => onStop');
  }
  return edit(code, /href=\{.\/showcase\/\$\{(\w+)\.showcaseId\}.*?\x60\}/g,
    'data-inspect={$1.id} href={"#artwork/"+$1.id+"/3d"}');
}
function places() {
  let code = edit(read(ui('tour-state.ts')), '{ view: "walk" }', '{ view: "walk"; room?: string }');
  code = edit(code, 'if (h === "walk")', 'if (h === "sara") return {view:"walk", room:"sara-hilden"};\n  if (h === "walk")');
  code = edit(code, 'return "#walk";', 'return p.room === "sara-hilden" ? "#sara" : "#walk";');
  return edit(code, 'return "";', 'return "#chelsea";');
}
// The studio scale diagram uses the painted canvas dimensions in millimetres.
function scaleDiagram() {
  const svg = read(viewer('RealSize.tsx')).match(/const cx = Math.max\(1150[\s\S]*?<\/svg>/)[0];
  return 'const formatMm = mm => Math.round(mm)/10 + " cm";\n' +
    'export function Scale({w,h,posterUrl}) { ' + svg.replace('realSizeTitle(manifest.dimensions)', '"how big it is really"') + '</div>); }';
}
const alias = {
  '@artefax/design/button-class':design('src/button-class.ts'),
  '@artefax/viewer':viewer('HudToggle.tsx'),
  'room-camera':viewer('gallery/tour/TourView.tsx'),
  'painting-facts':ui('IarcaPaintingDetails.tsx'),
  'tour-ui':ui('GuidedTour.tsx')
};
const thumbs = {};
const plugin = {name:'painting-room',setup(build) {
  build.onResolve({filter:/^(?:@artefax\/(?:design\/button-class|viewer)|room-camera|tour-ui|painting-facts)$/}, a => ({path:alias[a.path]}));
  build.onResolve({filter:/^(?:room-data|room-scale)$/}, a => ({path:a.path,namespace:'studio'}));
  build.onLoad({filter:/.*/,namespace:'studio'}, a => ({
    contents: a.path === 'room-data' ? layout + '\nexport const data = '+JSON.stringify({tour,installed,studio,thumbs}) : scaleDiagram(),
    loader:'tsx',resolveDir:__dirname
  }));
  build.onLoad({filter:/\/(?:GuidedTour|TourMenu|CollectionGrid)\.tsx$/}, a => ({contents:adapt(path.basename(a.path)),loader:'tsx'}));
  build.onLoad({filter:/\/tour\/TourView\.tsx$/}, a => ({
    contents:edit(read(a.path), 'toRoom: (id) => api.current?.toRoom(id)', 'toRoom: (id,o) => api.current?.toRoom(id,o)'), loader:'tsx'
  }));
  // The next input may arrive before the first redraw after an instant jump.
  // Keep the ray for floor taps and painting selection aligned with the new pose.
  build.onLoad({filter:/\/tour\/tour-scene\.ts$/}, a => ({
    contents:edit(read(a.path), 'current = target;', 'current = target; apply(); camera.updateMatrixWorld();'), loader:'ts'
  }));
  // The single-room camera helper needs the platform schema. This two-room tour uses suite.ts.
  build.onLoad({filter:/\/gallery\/camera\.ts$/}, a => ({
    contents:edit(edit(read(a.path), /^import \{ wallPoint,.*;$/m, ''), /export function standPoint\([\s\S]*?\n\}/, ''), loader:'ts'
  }));
  build.onLoad({filter:/\/tour-state\.ts$/}, () => ({contents:places(),loader:'ts'}));
  build.onLoad({filter:/\.css$/}, () => ({contents:'',loader:'js'}));
}};
async function build() {
  // Full photographs can include a mount or wall. Use just the upright paint
  // surface on the wall and on the corresponding collection tile.
  const sharp = require('sharp');
  for (const {id} of installed) {
    const file = local('../../chelsea-sara/motion/'+id+'-front.webp');
    const bytes = await sharp(file).resize(288,288,{fit:'inside',withoutEnlargement:true})
      .webp({quality:79}).toBuffer();
    thumbs[id] = 'data:image/webp;base64,'+bytes.toString('base64');
  }
  const type = fs.readFileSync(design('fonts/InterVariable-latin.woff2')).toString('base64');
  const css = ['@font-face{font-family:RoomInter;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,'+type+') format("woff2")}',
    read(local('base.css')),read(viewer('hud.css')),read(viewer('gallery/tour/tour-view.css')),
    read(ui('guided-tour.css')), read(ui('iarca-painting.css')), read(local('room.css'))].join('\n');
  const styles = (await esbuild.transform(css,{loader:'css',minify:true})).code;
  const output = await esbuild.build({
    entryPoints:[local('mount.tsx')],bundle:true,format:'iife',jsx:'automatic',write:false,
    target:['chrome110','safari16.4','firefox115'],minify:true,nodePaths:[modules],plugins:[plugin],
    define:{'process.env.NODE_ENV':'"production"',ROOM_STYLES:JSON.stringify(styles)},
    legalComments:'inline',banner:{js:'/*! '+read(local('Inter-OFL.txt'))+' */'}
  });
  const result = output.outputFiles[0].text;
  assert(!/look closer|artefax|\/showcase\/|\/account\b|\/exhibits\b|\/Users\//i.test(result), 'A host-specific reference survived the standalone build.');
  fs.writeFileSync(local('../../chelsea-sara/visite.js'), result);
  console.log(works.length, 'paintings,', tour.length, 'guided stops,', result.length, 'bytes');
}
build().catch(error => {console.error(error);process.exitCode=1;});
