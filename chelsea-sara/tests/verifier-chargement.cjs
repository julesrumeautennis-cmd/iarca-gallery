const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const url=process.argv[2];
assert(url,'Pass a gallery URL to the loading test.');
const total = require('../catalogue.json').filter(work=>work.room).length;
const errors = [];
const frames = /\/(?:room|zoom|oeuvres)\/([^/]+)\.glb(?:\?.*)?$/;
const state = async page => page.locator('#gallery-progress').evaluate(bar => ({
  hidden: bar.hidden, value: Number(bar.getAttribute('aria-valuenow')),
  min: bar.getAttribute('aria-valuemin'), max: bar.getAttribute('aria-valuemax'),
  role: bar.getAttribute('role'), status: document.getElementById('loading').textContent,
  installed: (window.installedWorks || []).filter(Boolean).length
}));
async function setup(browser, touch=false) {
  const page=await browser.newPage({
    viewport: touch ? {width:667,height:375} : {width:1280,height:800},
    reducedMotion: touch ? 'reduce' : 'no-preference', hasTouch: touch, isMobile: touch,
    deviceScaleFactor:1
  });
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  const requested=[], held=new Map();
  await page.route(frames,route=>{
    const name=route.request().url().match(frames)[1];
    requested.push(name);
    const n=requested.length;
    if(touch || n>total-2){held.set(n,route);return;}
    return route.continue();
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#gallery-progress',{state:'attached'});
  assert.equal((await state(page)).hidden,true,'Progress should be hidden on the Collection page');
  await page.evaluate(()=>{
    const bar=document.getElementById('gallery-progress'), loading=document.getElementById('loading');
    window.progressEvents=[];window.oldMessages=[];
    new MutationObserver(()=>{
      if(loading.textContent)window.oldMessages.push(loading.textContent);
      if(!bar.hidden)window.progressEvents.push(Number(bar.getAttribute('aria-valuenow')));
      if(bar.getAttribute('aria-valuenow')===bar.getAttribute('aria-valuemax')){
        if(!bar.hidden)window.endShown ??= performance.now();
        else window.endHidden ??= performance.now();
      }
    }).observe(document.getElementById('stage'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','aria-valuenow']});
  });
  await page.click('#enter-gallery');
  await page.waitForSelector('#gallery-progress',{state:'visible'});
  await page.waitForSelector('#tour-step',{state:'visible'});
  return {page,held,requested};
}
async function checkLayout(page, label, count, reduced=false) {
  const s=await state(page);
  assert.equal(s.hidden,false);
  assert.equal(s.role,'progressbar');
  assert.equal(s.min,'0'); assert.equal(s.max,String(total));
  assert.equal(s.value,count); assert.equal(s.installed,count); assert.equal(s.status,'');
  assert.equal(await page.innerText('#gallery-progress [data-loaded]'),String(count));
  assert.equal(await page.innerText('#gallery-progress [data-total]'),String(total));
  await page.waitForFunction(n=>{
    const track=document.querySelector('.gallery-progress-track'),fill=document.querySelector('.gallery-progress-fill');
    return Math.abs(fill.getBoundingClientRect().width - track.getBoundingClientRect().width*n/Number(document.getElementById('gallery-progress').getAttribute('aria-valuemax')))<.5;
  },count);
  // Wait for Chrome to present the resized WebGL surface before taking a screenshot.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
  const pos=await page.evaluate(()=>{
    const el=id=>document.getElementById(id), bar=el('gallery-progress');
    const b=bar.getBoundingClientRect();
    const visible=node=>!!node.getClientRects().length && getComputedStyle(node).visibility!=='hidden';
    const overlap=node=>{
      const r=node.getBoundingClientRect();
      return visible(node)&&Math.min(b.right,r.right)>Math.max(b.left,r.left)&&Math.min(b.bottom,r.bottom)>Math.max(b.top,r.top);
    };
    const ids=['room-help','welcome-tip','tour-step','browse-works','visit-menu'];
    return {
      width:innerWidth,height:innerHeight,bar:[b.width,b.height],
      dx:b.x+b.width/2-innerWidth/2, dy:b.y+b.height/2-innerHeight/2,
      overlapping:ids.filter(id=>overlap(el(id))),welcome:visible(el('welcome-tip')),
      animations:bar.getAnimations({subtree:true}).filter(a=>a.playState==='running').map(a=>a.animationName||a.transitionProperty)
    };
  });
  console.log(label,JSON.stringify({count,...pos}));
  if(process.env.CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAPTURE_DIR,label+'.jpg'),quality:85});
  assert(Math.abs(pos.dx)<=2 && Math.abs(pos.dy)<=2, label+' center mismatch');
  assert.deepEqual(pos.overlapping,[],label+' control overlap');
  if(pos.height<460)assert.equal(pos.welcome,false,'Landscape welcome should wait for completion');
  if(reduced)assert.deepEqual(pos.animations,[],'Reduced motion still has running animations');
}
async function waitCount(page, expected){
  await page.waitForFunction(n=>(window.installedWorks||[]).filter(Boolean).length===n,expected,{timeout:120000});
  if(expected!==total) await page.waitForFunction(n=>document.getElementById('gallery-progress').getAttribute('aria-valuenow')===String(n),expected);
}
async function completed(browser,reduce=false){
  const {page,held,requested}=await setup(browser);
  try{
    await waitCount(page,total-2);
    await checkLayout(page,'desktop-partial',total-2);
    assert.equal(held.size,2);
    await held.get(total-1).continue(); await waitCount(page,total-1);
    await page.setViewportSize({width:390,height:844});
    await checkLayout(page,'phone-pending',total-1);
    await page.setViewportSize({width:667,height:375});
    await checkLayout(page,'landscape-pending',total-1);
    if(reduce)await page.emulateMedia({reducedMotion:'reduce'});
    await held.get(total).continue(); await waitCount(page,total);
    if(reduce)assert.equal(await page.locator('#gallery-progress').evaluate(el=>getComputedStyle(el).opacity),'1');
    await page.waitForFunction(()=>window.ready&&document.getElementById('gallery-progress').hidden);
    const final=await state(page);
    assert.equal(final.value,total);
    assert.equal(final.status,'');
    await page.locator('#welcome-tip').waitFor({state:'visible'});
    const log=await page.evaluate(()=>({values:[...new Set(progressEvents)],messages:[...new Set(oldMessages)],terminalMs:Math.round(endHidden-endShown)}));
    console.log('Complete',JSON.stringify({final,log}));
    assert.deepEqual(log.messages,[],'Old loading messages were visible');
    assert(log.values.includes(total-2) && log.values.includes(total-1) && log.values.includes(total));
    assert(log.terminalMs>=(reduce?300:480) && log.terminalMs<1800);
    assert(log.values.every((v,i,a)=>v>=0 && v<=total && (!i || v>=a[i-1])));
    await page.click('#browse-works');
    await page.evaluate(()=>{window.progressEvents.length=0;});
    await page.click('#enter-gallery'); await page.waitForSelector('#tour-step');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal((await state(page)).hidden,true);
    assert.deepEqual(await page.evaluate(()=>window.progressEvents),[],'Cached entry showed the bar again');
    assert.equal(requested.length,total);
    console.log('Cached re-entry passed without a progress flash or new model requests.');
  }finally{await page.close();}
}
async function earlyTour(browser){
  const {page,held}=await setup(browser,true);
  try{
    await page.setViewportSize({width:390,height:844});
    await checkLayout(page,'touch-portrait-0',0,true);
    await page.setViewportSize({width:667,height:375});
    await checkLayout(page,'reduced-landscape-0',0,true);
    await page.tap('#room-help');await page.waitForSelector('#visit-guide[open]');
    assert.equal(await page.locator('#gallery-progress').isVisible(),false,'The bar must not overlap help');
    await page.tap('#visit-guide button');await page.waitForSelector('#visit-guide',{state:'hidden'});
    assert.equal(await page.locator('#gallery-progress').isVisible(),true,'The bar should resume when help closes');
    await page.tap('#tour-step');
    const start=await state(page);
    console.log('Immediately after Start with all frames held',JSON.stringify(start));
    assert.equal(start.hidden,true,'Progress remained visible while the first tour work was pending');
    await held.get(1).continue();
    await page.waitForFunction(()=>document.querySelector('#tour-step').innerText==='Next');
    assert.equal((await state(page)).hidden,true);
    assert.equal((await state(page)).status,'');
    assert.deepEqual(await page.evaluate(()=>window.oldMessages),[]);
    console.log('Immediate Start, interrupted loading and reduced-motion landscape passed.');
  }finally{await page.close();}
}
async function failure(browser){
  const page=await browser.newPage();
  try{
    await page.route('**/visite.js',route=>route.abort());
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.click('#enter-gallery');
    await page.waitForSelector('#loading:not(:empty)');
    assert.match(await page.innerText('#loading'),/could not open the gallery/i);
    assert.equal(await page.locator('#gallery-progress').isVisible(),false);
    console.log('A blocked gallery script showed the recovery message in #loading without an orphaned bar.');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const failures=[];
    for(const test of [completed,earlyTour,failure,...(process.argv.includes('--both')?[browser=>completed(browser,true)]:[])]){
      try{await test(browser);}catch(error){failures.push(error);console.error(test.name,error);}
    }
    assert.deepEqual(errors,[]);
    assert.equal(failures.length,0);
    console.log('All gallery progress checks passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
