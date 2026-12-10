import * as T from 'three'
import {QuadTree} from './QuadTree.js'
import {TactumRenderer} from './TactumRenderer.js'

const elevation=Math.PI/7
const rest=new T.Vector3(-Math.cos(elevation)/Math.SQRT2,Math.sin(elevation),-Math.cos(elevation)/Math.SQRT2)
export class Inspection {
  constructor(model,work){
    this.work=work
    this.fadeRestShadows=model.name==='Red-Guardian'
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera()
    this.url='works/'+model.name+'/hd/'
    this.abort=new AbortController()
    this.open(model).catch(e=>{if(!this.closed){console.warn(e);this.failed=true}})
  }
  async open(model){
    const response=await fetch(this.url+'metadata.json',{signal:this.abort.signal})
    if(!response.ok)throw Error('HD metadata unavailable')
    const meta=await response.json()
    if(this.closed)return
    const dr=meta.dataRegion
    // Native Tactum uses XZ for the canvas, Y for height. Map the data rectangle
    // onto the GLB's painted face in metres, leaving its oak frame untouched.
    const sx=model.canvas[0]/100/dr.width,sy=model.canvas[1]/100/dr.height
    const depth=.060-this.work.size.z/2
    this.toStudio=new T.Matrix4().set(
      sx,0,0,sx*(.5-dr.x-dr.width/2),
      0,0,-sy,sy*(dr.z+dr.height/2-.5),
      0,meta.pixelSizeMM*meta.canvasSize/1000,0,depth,
      0,0,0,1)
    this.inverse=this.toStudio.clone().invert()
    this.tree=new QuadTree({maxLevel:meta.maxLevel})
    this.terrain=new TactumRenderer(this.scene,meta,{tileBaseUrl:this.url,heightChannel:'D',segments:256,shadowMapSize:2048,usePCSS:true})
    this.maxLevel=meta.maxLevel
    this.terrain.setLightDir(rest)
  }
  render(renderer,eye,aim,fade,power,lampUV){
    const t=this.terrain
    if(!t||eye.position.z<.032)return
    const c=this.camera
    c.position.copy(eye.position).applyMatrix4(this.inverse)
    c.fov=eye.fov
    c.updateMatrixWorld(true)
    // Preserve the original projection and depth, including during a tilted zoom.
    c.projectionMatrix.copy(eye.projectionMatrix).multiply(eye.matrixWorldInverse).multiply(this.toStudio).multiply(c.matrixWorld)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    const light=aim.clone().applyQuaternion(eye.quaternion)
    light.set(light.x,Math.max(.12,light.z),-light.y).normalize().lerp(rest,1-fade).normalize()
    if(t._lightDir.distanceToSquared(light)>1e-9)t.setLightDir(light)
    this.tree.update(c,renderer.domElement.height,128,400,.5)
    t.update(this.tree.leaves,false)
    const {width,height}=renderer.domElement
    const scale=1/Math.min(width,height)
    t.lamp.set(lampUV.x*width*scale,lampUV.y*height*scale,scale,fade)
    let level=-1,missing=false
    for(const e of t.pool.values()){
      // Red Guardian self-shadows in diagonal bands at the default light angle.
      // Fade just the projected shadows with the lamp, including on newly loaded tiles.
      if(this.fadeRestShadows)e.mat.uniforms.shadowIntensity.value=fade
      e.mat.uniforms.lightStrength.value=1+fade*(power-1)
      if(e.mesh.visible)level=Math.max(level,e.node.level)
      if(e.failed)missing=true
    }
    this.failed=missing
    this.level=level
    if(t._texCache.size>680&&!t.tilesInFlight){
      const used=new Set()
      for(const {mat} of t.pool.values())for(const key of ['heightMap','albedoMap'])used.add(mat.uniforms[key].value)
      for(const [url,texture] of t._texCache){
        if(t._texCache.size<=530)break
        if(!used.has(texture)){texture?.dispose();t._texCache.delete(url)}
      }
    }
    t.renderShadowMap(renderer)
    renderer.render(this.scene,c)
  }
  dispose(){
    this.closed=true
    this.abort.abort()
    const t=this.terrain
    if(!t)return
    t.closed=true
    for(const [k,e] of t.pool)t._disposeEntry(k,e)
    for(const cache of [t._texCache,t.geoCache,t.edgeCache]){
      for(const obj of cache.values())obj?.dispose()
      cache.clear()
    }
    for(const obj of [t._blackTex,t._greyTex,t.wireMat,t._shadowRT])obj.dispose()
    this.scene.clear()
  }
}
