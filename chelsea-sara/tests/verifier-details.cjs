// Run against a served gallery. Pass --all for both close-ups of every painting.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.argv[2];
assert(url,'Please supply the gallery URL.');
const target=process.env.CAPTURE;
if(target)fs.mkdirSync(target,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:760},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error' && /WebGL|shader/i.test(m.text()))errors.push(m.text().slice(0,320));});
  let channels=new Set();
  page.on('response',r=>{
    const tile=r.url().match(/\/(albedo|D)\/(\d+)\/(\d+)\/(\d+)\.png/);
    if(tile&&r.ok())channels.add(tile[1]+tile[2]);
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const all=await page.evaluate(()=>window.iarcaCatalogue);
  assert.deepEqual(all.map(e => e.id),require('../catalogue.json').map(e => e.id));
  const list=process.argv.includes('--all')?all:all.filter(e=>['Pot-Study-Lines','Night-In-Haven','DSC-7207'].includes(e.id));
  const controls=page.locator('[data-inspection]');
  for(const work of list){
    const id=work.id;
    const meta=await page.request.get(new URL(work.hd+'metadata.json',page.url()).href);
    assert(meta.ok(),id+' missing native metadata');
    const {maxLevel}=await meta.json();
    assert(Number.isInteger(maxLevel) && maxLevel>0,id+' maximum native zoom');
    const shot=async name=>{if(target)await page.screenshot({path:path.join(target,id+'-'+name+'.jpg'),quality:90});};
    await page.locator('[data-work="'+id+'"]').click();
    assert.equal(await page.innerText('#card-title'),work.title);
    assert.equal(await page.isVisible('#card-canvas'),!!work.inches || work.record?.canvas === null);
    if(work.record?.canvas === null)assert.equal(await page.innerText('#card-canvas'),'Dimensions unconfirmed');
    if(work.inches)assert.equal(await page.innerText('#card-canvas'),work.inches.join(' × ')+' in');
    assert.equal(await page.isVisible('#card-source'),!!work.listing);
    if(work.listing)assert.equal(await page.getAttribute('#card-source','href'),work.listing);
    assert.equal(await page.locator('#card-description, #card-frame, #card-report, #card-date').count(),0);
    const start=Date.now();
    await page.click('#card-view');
    await controls.waitFor({state:'visible',timeout:30000});
    const interactive=Date.now()-start;
    assert.equal(await page.innerText('#reset-view'),'Full view');
    assert.equal(await page.innerText('#tilt-view'),'Tilt');
    assert.equal(await page.locator('iframe,[data-handlamp],[data-power]').count(),0);
    await page.waitForSelector('[data-inspection][data-settled=true]');
    await shot('front');
    for(const n of [1,2]){
      channels=new Set();
      await page.click('#detail-view');
      await page.waitForFunction(()=>document.querySelector('#detail-view').textContent.trim()==='Next detail'&&
         document.querySelector('[data-inspection]').dataset.settled==='true'&&
         !document.getElementById('reset-view').disabled);
      const nativeLevel=String(maxLevel);
      assert.equal(await controls.getAttribute('data-hd-level'),nativeLevel,id+' maximum detail');
      await page.waitForFunction(()=>document.querySelector('.transfer').hidden,null,{timeout:60000});
      // Check both original channels are reachable at the final level, after
      // the compressed first pass. A repeat detail may already be cached.
      if(n===1){
        const deadline=Date.now()+15000;
        while(Date.now()<deadline&&!(channels.has('D'+nativeLevel)&&channels.has('albedo'+nativeLevel)))await page.waitForTimeout(100);
        assert(channels.has('D'+nativeLevel)&&channels.has('albedo'+nativeLevel),id+' received '+[...channels]);
      }
      await page.waitForTimeout(175);
      await shot(n);
    }
    await page.click('#reset-view');
    await page.waitForSelector('#reset-view:disabled');
    await page.click('.preview-back');
    await page.waitForSelector('#collection-preview',{state:'hidden'});
    assert.equal(await page.innerText('#card-title'),work.title);
    await page.click('#card-close');await page.waitForSelector('#work-dialog',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log(id,interactive+' ms to controls, both details, native colour and depth, full view and return passed.');
  }
  console.log('Verified',list.length,'artworks.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
