import {Inspection} from './tactum/inspection.js'
let hd
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import {SparkRenderer,SplatMesh} from '@sparkjsdev/spark'
const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.04,90),el=r.domElement
document.body.append(el);scene.background=new T.Color(0xd5cfc4)
onresize=()=>{r.setPixelRatio(Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(8500000/(innerWidth*innerHeight))));r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};onresize()
const spark=new SparkRenderer({renderer:r,enableLod:false,blurAmount:.22,preBlurAmount:0});scene.add(spark)
const splat=new SplatMesh({url:'gallery.spz',fileType:'spz'});scene.add(splat)
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],V=T.Vector3,nav=$('nav'),card=$('#card'),tools=$('#tools'),leave=$('#leave')
let works=[],mode='loading',sel,keys={},yaw,pitch,drag,last=0,restore,transition
function set(i){let [x,z,a]=[[0,-5.8,Math.PI],[.21,1.4,Math.PI],[0,7,0],[0,-6.35,0]][i];cam.position.set(x,1.58,z);yaw=a;pitch=.035;cam.rotation.set(pitch,yaw,0,'YXZ')}
set(0)
// Draw the framed works after the translucent wall splats, with their own depth buffer.
const hanging=new T.Scene()
let key=new T.DirectionalLight(0xfffaf5,0),ambient=new T.AmbientLight(0xffffff,1.65)
const lights=[-1,1].map(sign=>{let l=new T.DirectionalLight(0xfff8ef,2.1);l.position.set(sign,1,.1);hanging.add(l);return l})
hanging.add(ambient)
const studio=new T.Scene(),eye=cam.clone(),controls=new OrbitControls(eye,el)
controls.enabled=false;controls.enableDamping=false;controls.minDistance=.15;controls.maxDistance=10;controls.zoomToCursor=true
const fill=new T.AmbientLight(0xffffff,Math.PI)
studio.add(key,fill)
const beam={value:new V()},strength={value:0}
function studioPaint(source){
 const paint=source.clone();paint.depthWrite=false
 paint.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{beam,strength})
  shader.fragmentShader='uniform vec3 beam; uniform float strength;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>','vec3 flatN=normal;\n#include <normal_fragment_maps>')
    .replace('#include <opaque_fragment>',`
     // Tactum V07-D, repère caméra et rugosité du GLB.
     float rough=clamp(roughnessFactor,.43,.94);
     float incidence=max(0.,dot(flatN,beam));
     float gain=.61/max(.30,incidence);
     float sheenLocal=pow(max(dot(normal,normalize(beam+normalize(vViewPosition))),0.),mix(96.,10.,rough));
     float relief=gain*(max(0.,dot(normal,beam))-incidence);
     outgoingLight=diffuseColor.rgb*(1.+strength*relief);
     if(dot(diffuseColor.rgb,diffuseColor.rgb)>.0001)
       outgoingLight+=vec3(strength*.205*pow(1.-rough,1.45)*sheenLocal);
     #include <opaque_fragment>`)
 }
 return paint
}
const oldResize=onresize;onresize=()=>{oldResize();eye.aspect=cam.aspect;eye.updateProjectionMatrix();if(mode==='inspect')center()}
async function load(i){
 const entry=window.iarcaModels[i]
 $('aside').textContent='Loading '+entry.title+' · '+(i+1)+' / '+window.iarcaModels.length
 const g=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('works/'+entry.name+'/painting.glb')).scene
 let box=new T.Box3().setFromObject(g,true),size=box.getSize(new V());console.log('Dimensions',i,size.toArray())
 const model=window.iarcaModels[i]
 if(size.toArray().some((v,k)=>Math.abs(v-model.frame[k]/100)>.003))throw Error('Incorrect dimensions')
 g.traverse(o=>{if(o.material?.map)o.material.map.anisotropy=8})
 let sign=model.sign,root=new T.Group(),pos=new V(sign<0?-3.015:2.93,1.55,model.z)
 root.add(g);hanging.add(root);root.position.copy(pos);root.rotation.y=-sign*Math.PI/2
 let hit=new T.Mesh(new T.PlaneGeometry(size.x,size.y),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));hit.position.z=size.z+.003;root.add(hit)
 let sh=document.createElement('canvas');sh.width=sh.height=512;let cc=sh.getContext('2d');cc.filter='blur(10px)';cc.fillRect(22,22,468,468)
 let shadow=new T.Mesh(new T.PlaneGeometry(size.x+.17,size.y+.19),new T.MeshBasicMaterial({map:new T.CanvasTexture(sh),transparent:true,opacity:.33,depthWrite:false}));shadow.position.copy(pos);shadow.position.y-=.028;shadow.rotation.copy(root.rotation);hanging.add(shadow)
 const paints=[]
 g.traverse(o=>{if(o.material?.name.startsWith('Wonder')&&o.material.normalMap&&o.material.roughnessMap)paints.push([o,o.material,studioPaint(o.material)])})
 if(!paints.length)throw Error('Painting material not found')
 works[i]={paints,root,hit,pos,sign,size,shadow,i,title:model.title}
}
async function init(){await splat.initialized;for(const [i,model] of window.iarcaModels.entries()){
 await load(i)
 const button=document.createElement('button')
 button.textContent=model.title;button.onclick=()=>show(works[i]);$('#artworks').append(button)
 }

 $('aside').remove();nav.hidden=false;mode='walk';window.ready=true}
init().catch(e=>{$('aside').textContent=e.message;console.error(e)})
function show(w){if(mode!=='walk'||!w)return;sel=w;mode='card';keys={};drag=null;nav.hidden=true;card.hidden=false;$('#photo').src='works/'+window.iarcaModels[w.i].name+'/photo.webp';$('#photo').alt=w.title;$('h1').textContent=w.title;const {canvas,frame}=window.iarcaModels[w.i]
 const cm=v=>v.map(x=>Number(x.toFixed(2))).join(' × ')+' cm'
 $('#size').innerHTML='Canvas · '+canvas.map(x=>Number((x/2.54).toFixed(2))).join(' × ')+' in<br>'+cm(canvas)
 $('#frame').innerHTML='Framed dimensions<br>'+cm(frame)
 const report=$('#report');report.href=window.iarcaModels[w.i].report;report.title='Open relief report · '+w.title;report.setAttribute('aria-label',report.title+' (opens in a new tab)');$('#view').focus()}
all('nav button').forEach((b,i)=>b.onclick=()=>i<4?set(i):show(works[i-4]))
function distance(){return Math.max(sel.size.y/Math.max(.46,1-2*(Math.min(innerWidth,innerHeight)<700?116:108)/innerHeight),1.13*sel.size.x/cam.aspect)/(2*Math.tan(cam.fov*Math.PI/360))+.08}
function center(){controls.target.set(0,0,0);eye.position.set(0,0,distance());eye.up.set(0,1,0);controls.update()}
function pose(t){
 const w=sel,n=new V(-w.sign,0,0);w.root.position.copy(w.pos).addScaledVector(n,.30*t)
 cam.position.lerpVectors(restore.pos,w.pos.clone().addScaledVector(n,.3+Math.min(4.95,distance())),t);cam.quaternion.slerpQuaternions(restore.rot,w.root.quaternion,t)
 w.shadow.material.opacity=.33-.21*t
}
function animate(back){transition={start:performance.now(),back};mode='animation'}
$('#view').onclick=()=>{if(mode!=='card')return;hd=new Inspection(window.iarcaModels[sel.i],sel);card.hidden=true;restore={pos:cam.position.clone(),rot:cam.quaternion.clone()};animate(false)}
function close(){if(mode==='card'){card.hidden=true;nav.hidden=false;mode='walk'}else if(mode==='inspect'){releaseLamp();hd?.dispose();hd=null;$('#hdStatus').hidden=true;for(const [mesh,original] of sel.paints){mesh.material=original;mesh.renderOrder=0}controls.enabled=false;lamp.hidden=hint.hidden=tools.hidden=leave.hidden=true;sel.root.add(sel.rootModel);sel.rootModel.position.set(0,0,0);animate(true)}}
leave.onclick=$('#close').onclick=close;card.onclick=e=>{if(e.target===card)close()};$('#reset').onclick=center
function inspect(){for(const [mesh,,paint] of sel.paints){mesh.material=paint;mesh.renderOrder=5}fade=0;sel.rootModel=sel.root.children[0];studio.add(sel.rootModel);sel.rootModel.position.z=-sel.size.z/2;center();controls.enabled=true;mode='inspect';tools.hidden=leave.hidden=false;power.value=300;showLamp()}
const lamp=$('#lamp'),hint=$('#hint'),aim=new V(),power=$('#power')
const lampUV=new T.Vector2()
let lx=0,ly=1,held=null
function place(x,y){
 const cx=innerWidth/2,cy=innerHeight/2,rx=Math.max(1,Math.min(cx-28,innerHeight*.52)),ry=Math.max(1,cy-54)
 lx=T.MathUtils.clamp(x,-(cx-27)/rx,(cx-27)/rx);ly=T.MathUtils.clamp(y,-(cy-27)/ry,(cy-27)/ry)
 let px=cx+lx*rx,py=cy-ly*ry
 if(py<74&&px<leave.getBoundingClientRect().right+28)py=78
 const rect=tools.getBoundingClientRect()
 if(px>rect.left-24&&px<rect.right+24)py=Math.min(py,rect.top-26)
 ly=(cy-py)/ry
 lampUV.set(px/innerWidth,1-py/innerHeight)
 lamp.style.left=px+'px';lamp.style.top=py+'px'
 lamp.style.setProperty('--angle',Math.atan2(lx,ly)+'rad')
 aim.set(lx,ly,Math.max(.218,1.25-.768*Math.hypot(lx,ly))).normalize()
}
function showLamp(){held=null;lamp.hidden=false;hint.hidden=false;place(0,1);setPower()}
function setPower(){lamp.style.setProperty('--glow',power.value/500);$('#percent').textContent=Math.round(power.value/5)+'%'}
power.oninput=setPower
let fade=0
function releaseLamp(){
 held=null;lamp.classList.remove('moving')
 if(mode==='inspect'){lamp.style.left='50%';lamp.style.top='54px';lamp.style.setProperty('--angle','0rad')}
}
lamp.onpointerdown=e=>{if(held!==null)return;e.preventDefault();held=e.pointerId;place(0,1);lamp.setPointerCapture(held);hint.hidden=true;lamp.classList.add('moving')}
lamp.onpointermove=e=>{if(held!==e.pointerId)return;place((e.clientX-innerWidth/2)/Math.max(1,Math.min(innerWidth/2-28,innerHeight*.52)),(innerHeight/2-e.clientY)/Math.max(1,innerHeight/2-54))}
lamp.onpointerup=lamp.onpointercancel=lamp.onlostpointercapture=e=>{if(held===e.pointerId)releaseLamp()}
lamp.onkeyup=lamp.onblur=()=>{if(held==='keyboard')releaseLamp()}
addEventListener('blur',releaseLamp)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseLamp()})
lamp.onkeydown=e=>{let v={ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowLeft:[-.1,0],ArrowRight:[.1,0],Home:[-lx,1-ly]}[e.key];if(v&&(held===null||held==='keyboard')){e.preventDefault();if(held===null)place(0,1);held='keyboard';hint.hidden=true;place(lx+v[0],ly+v[1])}}
lamp.ondblclick=()=>place(0,1)
addEventListener('resize',()=>{if(mode==='inspect')place(held===null?0:lx,held===null?1:ly)})
const ray=new T.Raycaster()
function pick(e){ray.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),cam);return works.find(w=>ray.intersectObject(w.hit,false).length)}
el.onpointerdown=e=>{if(mode==='walk'){drag=[e.clientX,e.clientY,yaw,pitch];el.setPointerCapture(e.pointerId)}}
el.onpointermove=e=>{if(mode!=='walk')return;if(drag){yaw=drag[2]-(e.clientX-drag[0])*.004;pitch=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.004,-1.48,1.48)}else el.style.cursor=pick(e)?'pointer':'grab'}
el.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5)show(pick(e));drag=null};el.onpointercancel=()=>drag=null
function move(f,t){let p=cam.position;p.z=T.MathUtils.clamp(p.z-Math.cos(yaw)*f-Math.sin(yaw)*t,-8.3,8.45);let w=p.z>6.4?1.25:2.05;p.x=T.MathUtils.clamp(p.x-Math.sin(yaw)*f+Math.cos(yaw)*t,-w,w)}
el.onwheel=e=>{if(mode==='walk')move(T.MathUtils.clamp(-e.deltaY*.004,-.48,.48),0)}
onkeydown=e=>{if(e.key==='Escape'){if(mode==='walk')set(0);else close()}else if(mode==='walk')keys[e.key.toLowerCase()]=1};onkeyup=e=>keys[e.key.toLowerCase()]=0;onblur=()=>keys={}
for(const v of all('[data-key]')){v.onpointerdown=e=>{v.setPointerCapture(e.pointerId);keys[v.dataset.key]=1};v.onpointerup=v.onpointercancel=()=>keys[v.dataset.key]=0}
r.autoClear=false
r.setAnimationLoop(ms=>{let d=Math.min(.08,(ms-last)/1000)*2.1;last=ms
 if(mode==='walk'){move(d*((keys.z||keys.w||keys.arrowup||0)-(keys.s||keys.arrowdown||0)),d*((keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||keys.q||0)));cam.rotation.set(pitch,yaw,0,'YXZ')}
 if(mode==='animation'){let t=T.MathUtils.clamp((ms-transition.start)/1050,0,1);t=t*t*(3-2*t);pose(transition.back?1-t:t);if(t===1){if(transition.back){nav.hidden=false;mode='walk'}else inspect()}}
 r.clear();r.render(scene,cam);r.clearDepth();r.render(hanging,cam)
 if(mode==='inspect'){fade=T.MathUtils.clamp(fade+(held===null?-1:1)*d*3.6,0,1)
  strength.value=fade*fade*(3-2*fade)*power.value/300
  beam.value.copy(aim)
  key.position.copy(aim).applyQuaternion(eye.quaternion)
  key.intensity=1.6*strength.value
  fill.intensity=Math.PI-key.intensity*aim.z
  r.clearDepth();r.render(studio,eye)
  if(hd){
   hd.render(r,eye,aim,fade*fade*(3-2*fade),power.value/300,lampUV)
   const label=$('#hdStatus'),pending=!hd.terrain||hd.terrain.tilesInFlight>0
   label.hidden=eye.position.z<.032||(!pending&&!hd.failed)
   const message=hd.failed?'HD unavailable · Standard view':'Loading HD…'
   if(label.textContent!==message)label.textContent=message
   label.dataset.level=hd.level??-1
  }
 }
})
