// Run against the complete gallery with Chrome and Playwright.
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const site=process.argv[2];
assert(site,'Supply the gallery URL.');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    for(const [width,height,id] of [[390,844,'DSC-7207'],[844,390,'Pot-Study-Lines'],[1280,800,'DSC-7199']]){
      const p=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,reducedMotion:'reduce'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      // Observe the actual camera submitted to WebGL without adding test hooks to the site.
      await p.addInitScript(()=>{
        const gl=WebGL2RenderingContext.prototype,locs=new WeakSet();
        const location=gl.getUniformLocation;
        gl.getUniformLocation=function(program,name){
          const loc=location.call(this,program,name);
          if(loc&&name==='cameraPosition')locs.add(loc);
          return loc;
        };
        for(const key of ['uniform3f','uniform3fv']){
          const original=gl[key];
          gl[key]=function(loc,...values){
            if(locs.has(loc))window.position=typeof values[0]==='number'?values:Array.from(values[0]);
            return original.call(this,loc,...values);
          };
        }
      });
      const pos=()=>p.evaluate(()=>window.position);
      const click=selector=>width<1000?p.tap(selector):p.click(selector);
      const change=before=>p.waitForFunction(last=>window.position?.some((v,i)=>Math.abs(v-last[i])>.000001),before);
      await p.goto(new URL('#artwork/'+id+'/3d',site).href,{waitUntil:'domcontentloaded'});
      const controls=p.locator('[data-inspection]');
      await controls.waitFor();
      assert.equal(await p.innerText('#reset-view'),'Full view');
      assert.equal(await p.innerText('#tilt-view'),'Tilt');
      const initial=await pos();
      assert(initial?.length===3);
      await click('[aria-label="Zoom in"]');await change(initial);
      const zoom=await pos();
      await click('#tilt-view');await change(zoom);
      assert.equal(await p.getAttribute('#tilt-view','aria-pressed'),'true');
      const angled=await pos();
      await p.mouse.move(width*.48,height*.45);await p.mouse.down();
      await p.mouse.move(width*.58,height*.53,{steps:6});await p.mouse.up();
      await change(angled);
      const turned=await pos();
      assert(Math.abs(turned[1]-angled[1])>.0001,'Dragging in Tilt should change camera height.');
      await click('#reset-view');
      await p.waitForFunction(last=>window.position.every((v,i)=>Math.abs(v-last[i])<.00001),initial);
      assert.equal(await p.getAttribute('#tilt-view','aria-pressed'),'false');
      assert(await controls.evaluate(root=>{
        const b=root.getBoundingClientRect(),buttons=Array.from(root.querySelectorAll('button'));
        return b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&buttons.every(el=>{
          const r=el.getBoundingClientRect();
          return r.height>=44&&r.width>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
      }));
      await click('.preview-back');await p.waitForSelector('#collection-preview',{state:'hidden'});
      assert.equal(await p.evaluate(()=>history.state.artwork),id);
      await click('#card-close');await p.waitForSelector('#work-dialog',{state:'hidden'});
      assert(await p.isVisible('#enter-gallery'));
      assert.deepEqual(errors,[]);
      console.log(id,width+' × '+height,'direct link, zoom, Tilt, drag, Full view and both Back steps passed.');
      await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
