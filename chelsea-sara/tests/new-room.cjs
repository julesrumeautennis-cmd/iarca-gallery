// Run without a URL for the sparse CI checkout. With a URL, exercise the
// actual room meshes, mobile gestures and native colour and relief viewer.
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const {once} = require('node:events');
const {chromium} = require('playwright');
const catalogue = require('../catalogue.json');
const {capture} = require('./new-collection.cjs');

async function serve() {
  const root = path.resolve(__dirname,'..');
  const mime = {'.js':'text/javascript','.html':'text/html; charset=utf-8','.webp':'image/webp','.json':'application/json'};
  const server = http.createServer((request,response) => {
    const name = new URL(request.url,'http://localhost').pathname;
    const file = path.join(root,name === '/' ? 'index.html' : name);
    if (!file.startsWith(root+path.sep) || !mime[path.extname(file)] || !fs.existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('content-type',mime[path.extname(file)]);
    fs.createReadStream(file).pipe(response);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server;
}
async function run(suites) {
  const server = process.argv[2] ? null : await serve();
  const url = server ? 'http://127.0.0.1:'+server.address().port+'/' : process.argv[2].split('#')[0];
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    for (const suite of suites) {
      const errors = [];
      const open = async (width,height,{touch=width<600,flat=!!server}={}) => {
        const page = await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
        page.setDefaultTimeout(45000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('request', request => {
          if (/artefax/i.test(new URL(request.url()).hostname)) errors.push('External application request');
        });
        // Only disable the room context. This tests the real no-WebGL route,
        // with no mock tour components or fake model files.
        if (flat) await page.addInitScript(() => {
          const context = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type,...args) {
            if (this.matches('.afx-tour-canvas') && /^webgl/.test(type)) return null;
            return context.call(this,type,...args);
          };
        });
        return page;
      };
      console.log('Checking',suite.name);
      await suite({url,open,live:!server,capture,catalogue});
      assert.deepEqual(errors,[]);
    }
  } finally { await browser.close(); server?.close(); }
}
function check(suites) {
  run(suites).catch(error=>{console.error(error);process.exitCode=1;});
}
module.exports = {check};
if (require.main === module) check([
  require('./verifier-chargement.cjs'),require('./verifier-tour.cjs'),require('./verifier-salles.cjs'),require('./verifier-guide.cjs')
]);
