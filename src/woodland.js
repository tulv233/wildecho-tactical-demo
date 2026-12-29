import {bend} from './thunderBend.js'
import {habitats} from './habitats.js'
import * as T from 'three'

// Paint soil, trails and tree shade in a single world-space atlas. Detail is
// sampled in the shader, so zooming in does not magnify the coarse mask.
export function createWoodland(parent,moss){
 const map=document.createElement('canvas')
 map.width=1520;map.height=1280
 const ctx=map.getContext('2d')
 ctx.setTransform(2,0,0,2,660,520)
 ctx.fillStyle='#53724f';ctx.fillRect(-330,-260,760,640)
 let seed=19293
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function wash(x,z,r,hex){
  const g=ctx.createRadialGradient(x,z,0,x,z,r)
  g.addColorStop(0,hex);g.addColorStop(1,hex+'00')
  ctx.fillStyle=g;ctx.fillRect(x-r,z-r,r*2,r*2)
 }
 for(let i=0;i<1250;i++){
  const x=rand()*760-330,z=rand()*640-260
  wash(x,z,5+rand()*35,i%3===0?'#283f38':x>100?'#b9a967':z>85?'#a59345':'#85a664')
 }
 // The authored basin is much wider than the first courtyard read. Keep a
 // broad, slightly warm clearing under the exploration frame so the playable
 // space reads as one valley floor instead of a small patch surrounded by
 // dark wallpaper. The darker outer wash still preserves the forest ring.
 wash(11,5,46,'#a99c6d')
 const trail=(points,width)=>{
  ctx.lineJoin=ctx.lineCap='round'
  ctx.beginPath()
  for(const [x,z] of points)ctx.lineTo(x,z)
  for(const [scale,col] of [[2.3,'#c7b36a34'],[1.55,'#c5a45550'],[.96,'#d3ac7e92']]){
   ctx.lineWidth=width*scale;ctx.strokeStyle=col;ctx.stroke()
  }
 }
 function patch(x,z,rx,rz,hex,opacity){
  ctx.save();ctx.translate(x,z);ctx.scale(rx,rz);ctx.globalAlpha=opacity
  wash(0,0,1.35,hex);ctx.restore()
 }
 trail([[85,-37],[113,-61],[134,-63],[bend.x,bend.z+4],[175,-96],[194,-114]],2.2)
 patch(bend.x,bend.z,12,10,'#314564',.98)
 patch(bend.x,bend.z,6,5,'#9984bf',.75)
 for(const h of habitats){
  patch(h.x,h.z,10,9,'#294644',.88)
  patch(h.x,h.z,5,5,h.hue,.58)
 }
 const atlas=new T.CanvasTexture(map)
 atlas.colorSpace=T.SRGBColorSpace
 const ground=new T.MeshStandardMaterial({map:moss,roughness:.92,bumpMap:moss,bumpScale:.052})
 ground.onBeforeCompile=s=>{
  s.uniforms.woodland={value:atlas}
  s.vertexShader='varying vec2 meadow;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   meadow=(modelMatrix*vec4(position,1.)).xz;
   vMapUv=meadow*.27;
   vBumpMapUv=vMapUv;`)
  s.fragmentShader='uniform sampler2D woodland; varying vec2 meadow;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec3 grain=texture2D(map,vMapUv).rgb;
   vec3 broad=texture2D(map,meadow*.034+grain.rg*.096).rgb;
   vec2 bend=(broad.rg-.15)*2.6+(grain.rg-.15)*1.3;
   vec3 tint=texture2D(woodland,(meadow+bend+vec2(330.,260.))/vec2(760.,640.)*vec2(1.,-1.)+vec2(0.,1.)).rgb;
   vec2 rim=vec2(370.,310.)-abs(meadow-vec2(50.,60.));
   float verge=smoothstep(-3.,26.,min(rim.x,rim.y)+(broad.g-.15)*20.);
   tint=mix(vec3(.075,.135,.093),tint,verge);
   diffuseColor.rgb*=tint*(.4+grain.g*1.6+broad.g*1.8);`)
 }

 function populate(crown,foliage,wood,bark){
  const clearings=[[bend.x,bend.z],...habitats.map(h=>[h.x,h.z]),[-30,18],[43,-18],[-31,39],[-270,-208],[348,-208],[-275,302],[366,302],[-296,82],[414,120]]
  const clusters=new Map(),dummy=new T.Object3D()
  const pixels=ctx.getImageData(0,0,map.width,map.height).data
  // Keep the forest frame legible without filling the whole far basin with
  // overlapping crowns. The authored routes stay intact, while the distant
  // floor becomes readable as part of the same valley.
  for(let i=0;i<1450;i++){
   let x=rand()*748-324,z=rand()*628-254
   if(i>=1010){
    if(i%2)x=(i%4===1?-319:419)
    else z=(i%4===0?-249:369)
   }
   for(let j=0;j<10;j++){
    const X=x+rand()*24-12,Z=z+rand()*24-12
    // Keep the playable clearing readable from the elevated exploration
    // camera. The surrounding forest still frames the basin, while the
    // closest tree ring no longer hides the ranger, companions and route
    // changes that happen around the central watercourt.
    const basinDistance=Math.hypot(X-11,Z-5)
    if(X< -324||X>424||Z< -254||Z>374||basinDistance<58)continue
    if(basinDistance>150&&rand()<.48)continue
    if(clearings.some(([cx,cz])=>(cx-X)**2+(cz-Z)**2<81))continue
    const idx=(Math.floor(Z*2+520)*map.width+Math.floor(X*2+660))*4
    if(i<1080&&pixels[idx]>pixels[idx+1]+7)continue
    // Keep the near forest as a frame instead of a curtain. The wide valley
    // camera now reaches the outer basin, so the first tree ring needs a
    // lower silhouette to keep the ranger, companions and landmarks legible.
    // Farther trees retain their full height and preserve the sense of scale.
    const nearRing=basinDistance<118?.68+.32*Math.max(0,basinDistance-58)/60:1
    const h=(3+rand()**2*13)*(Z>105?1.25:1)*(basinDistance>150?.76:1)*nearRing
    const key=Math.floor(X/64)+','+Math.floor(Z/64)
    if(!clusters.has(key))clusters.set(key,[])
    clusters.get(key).push([X,Z,h])
    wash(X,Z,h*.46,'#10272a')
    wash(X-h*.17,Z+h*.25,h*.34,'#253c32')
   }
  }
  for(const trees of clusters.values()){
   const leaves=new T.InstancedMesh(crown,foliage,trees.length)
   const trunks=new T.InstancedMesh(wood,bark,trees.length)
   const tint=new T.Color()
   trees.forEach(([x,z,h],i)=>{
    dummy.position.set(x,-.08,z)
    dummy.rotation.set(0,rand()*6.28,(rand()-.5)*.14)
    dummy.scale.set(h*1.25,h,h*1.25)
    dummy.updateMatrix()
    leaves.setMatrixAt(i,dummy.matrix);trunks.setMatrixAt(i,dummy.matrix)
    tint.set(z>95&&rand()<.33?'#ffac56':x>80?'#b3efe6':'#c4ef9e').multiplyScalar(.9+rand()*.8)
    leaves.setColorAt(i,tint)
   })
   parent.add(trunks,leaves)
  }
  atlas.needsUpdate=true
 }
 return {ground,trail,populate,patch}
}
