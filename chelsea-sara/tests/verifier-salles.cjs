const assert = require('node:assert/strict');
const {chromium}=require('playwright');
const layout={works:require('../catalogue.json').filter(work=>work.room)};
(async()=>{
 const target=process.argv[2];
 assert(target,'Pass the gallery URL.');
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
 try{
  const page=await browser.newPage({viewport:{width:1380,height:940}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')console.error(r.failure()?.errorText,r.url())});
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
  await page.goto(target.split('#')[0]+'#sara');
  await page.waitForFunction(()=>window.ready,null,{timeout:150000});
  assert.equal(await page.locator('#label').textContent(),'Sara Hildén');
  const menu=page.locator('#visit-menu');
  async function showMenu(){if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();}
  await showMenu();
  const lamp=page.locator('#lamp');
  assert.equal(await lamp.textContent(),'Pendant on');
  await lamp.click();assert.equal(await lamp.textContent(),'Pendant off');
  await lamp.click();
  const installed=await page.evaluate(()=>window.installedWorks);
  assert.equal(installed.length,layout.works.length);
  const works=await page.evaluate(()=>window.iarcaCatalogue.filter(w=>w.room));
  assert.equal(works.length,installed.length);
  for(const work of works) {
    const model=installed.find(m=>m.id===work.id);
    for(const axis of [0,1]){
      assert(Math.abs(model.dimensions[axis]-work.canvas[axis]-.017)<.0004,work.id+' border');
      assert(Math.abs(work.frame[axis]-model.dimensions[axis])<.0004,work.id+' label');
    }
    assert(!/garden wall|stone wall|alcove/i.test(work.wall));
    if(work.id==='Pot-Study-Lines')assert.equal(model.anchor[0],6.297);
    if(work.id==='Night-In-Haven')assert.equal(model.anchor[0],0);
  }
  const names=await page.locator('#work-selector option').allTextContents();
  for(const name of ['Gallery window','Garden window','Stone wall'])assert(!names.includes(name));
  for(const name of ['Roof glazing','Opaline pendant','Long gallery']){
    await showMenu();await page.selectOption('#work-selector',{label:name});
    assert.equal(await page.locator('#label').textContent(),name);
  }
  await showMenu();await page.getByRole('button',{name:'Sara Hildén',exact:true}).click();
  await showMenu();await page.locator('#compare').click();
  assert(await page.locator('#stage').evaluate(n=>n.classList.contains('portrait')));
  assert(await page.locator('#ref').evaluate(n=>n.dataset.active==='sara'));
  await page.locator('#range').fill('43');
  assert((await page.locator('#ref').evaluate(n=>n.style.clipPath)).includes('57%'));
  await showMenu();await page.locator('#compare').click();
  const passage=page.getByRole('button',{name:'Passage',exact:true});
  const wheel=async delta=>{await page.locator('#scene').dispatchEvent('wheel',{deltaY:delta,cancelable:true,bubbles:true})};
  await showMenu();await passage.click();
  for(let i=0;i<5;i++) await wheel(-180);
  const inside=await page.evaluate(()=>info().position);
  assert(inside[2]>24,JSON.stringify(inside));
  for(let i=0;i<5;i++) await wheel(180);
  assert((await page.evaluate(()=>info().position))[2]<22);
  // A visitor standing to the side of the opening must meet the solid rear wall.
  await showMenu();await page.selectOption('#work-selector','9');
  for(let i=0;i<12;i++) await wheel(-180);
  const wall=await page.evaluate(()=>info().position);
  assert(wall[2]<22.1 && wall[2]>21.7,JSON.stringify(wall));
  // The door can also be used at walking speed on a narrow touch viewport.
  await page.setViewportSize({width:390,height:844});
  await showMenu();await passage.click(); for(let i=0;i<5;i++) await wheel(-170);
  assert((await page.evaluate(()=>info().position))[2]>24);
  await showMenu();await page.getByRole('button',{name:'Sara Hildén',exact:true}).click();await showMenu();await page.locator('#compare').click();
  assert(await page.locator('#ref').isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({target,works:layout.works.length,inside,blockedAt:wall,passed:[layout.works.length+' slim frames','both passage directions','solid wall','portrait comparison','mobile','direct entry']}));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
