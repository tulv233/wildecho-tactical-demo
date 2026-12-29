import {plantGlades} from './bloom.js'
import * as T from 'three'
import { createWoodland } from './woodland.js'
import { createValley } from './valley.js'

export function createCourt(world, high, steps) {
 const group=new T.Group()
 world.add(group)
 const COURT_MIN_X=-320, COURT_MIN_Z=-250, COURT_W=741, COURT_H=621
 const tex=name=>{
  const t=new T.TextureLoader().load(new URL('../assets/'+name+'.webp',import.meta.url).href)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
 }
 const vista=tex('court'),moss=tex('moss')
 moss.wrapS=moss.wrapT=T.RepeatWrapping
 let seed=3271
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function mesh(g,m,x,y,z,parent=group){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
 }
 const woodland=createWoodland(group,moss)
 const stone=(color,scale=.23,rounded=false)=>{
  const m=new T.MeshStandardMaterial({map:moss,bumpMap:moss,bumpScale:.09,roughness:.84,color})
  m.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec4 coord = vec4(position,1.);
    #ifdef USE_INSTANCING
     coord=instanceMatrix*coord;
    #endif
    vec3 pos=(modelMatrix*coord).xyz;
    vMapUv=${rounded?'uv*vec2(1.65,1.)':'(pos.xz+pos.y*vec2(.63,.87))*'+scale.toFixed(3)};
    vBumpMapUv=vMapUv;`)
  }
  m.customProgramCacheKey=()=>String(scale)+rounded
  return m
 }
 const rock=stone('#87a3c7',.32,true),ground=woodland.ground,step=stone('#92adbd',.36)
 const floor=mesh(new T.PlaneGeometry(COURT_W+20,COURT_H+20,120,100),ground,COURT_MIN_X+(COURT_W-1)/2,-.02,COURT_MIN_Z+(COURT_H-1)/2)
 const positions=floor.geometry.attributes.position
 for(let i=0;i<positions.count;i++)positions.setZ(i,(rand()-.5)*.037)
 floor.geometry.computeVertexNormals();floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
 const original=high.material,stepOriginal=steps.children.map(c=>c.material)
 // A shared grid smooths the river stones across triangular faces.
 const rubble=new T.SphereGeometry(1,24,15)
 const p=rubble.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const r=1+.105*Math.sin(x*4+y*5)*Math.cos(z*4)+.042*Math.cos(x*9-z*8)+.03*Math.sin(y*12+x*4)
  p.setXYZ(i,x*r,Math.sign(y)*Math.pow(Math.abs(y),.89)*r,z*r)
 }
 rubble.computeVertexNormals()
 const dummy=new T.Object3D(),boulders=[]
 for(let i=0;i<260;i++){
  const a=rand()*6.283, r=10+rand()*2
  const x=11+Math.sin(a)*r,z=5+Math.cos(a)*r
  const w=1+rand()*1.4,h=.49+rand()**2*(Math.cos(a)<-.6?.5:1.5)
  // Leave an actual entrance between the banks at the meadow approach.
  if(z>10&&x>2.2&&x<13.4||Math.abs(z-7)<2.4)continue
  boulders.push([x,-.42,z,w,h,1.5])
 }
 const plants=[],colors=[],indices=[]
 function leaf(a,b,c,d,color){
  const n=plants.length/3
  plants.push(...a,...b,...c,...d)
  indices.push(n,n+1,n+2,n,n+2,n+3)
  const v=new T.Color(color)
  for(const f of [.42,.85,1.3,.72])colors.push(v.r*f,v.g*f,v.b*f)
 }
 function fern(x,y,z,s){
  for(let j=0;j<9;j++){
   const a=j*2.4+rand(),dx=Math.cos(a)*s,dz=Math.sin(a)*s,h=.38+rand()*.54
   const at=(t,w=0)=>[x+dx*t-dz*w,y+s*h*(1.73*t-1.26*t*t),z+dz*t+dx*w]
   leaf(at(0),at(.4,.013),at(1),at(.5,-.013),0xa8bb5e)
   for(let k=1;k<10;k++){
    const t=k*.09,w=.154*Math.sin(t*3.14)
    for(const f of [-1,1])leaf(at(t),at(t+.02,w*f*.6),at(t+.13,w*f),at(t+.068),j%3?0x82b442:0x498352)
   }
  }
 }
 for(let i=0;i<140;i++){
  const a=rand()*6.28,r=7+rand()*3
  fern(11+Math.sin(a)*r,0,5+Math.cos(a)*r,.35+rand()*.95)
 }
 for(const [x,z] of [[7.4,8],[7.2,7],[8,8.7],[12.9,9.4],[13.3,9.5],[8.7,10],[14.8,7.1],[14.6,7],[16.1,2],[6,2],[7.4,6],[10.7,6.2],[12,1.5],[11.4,1.4]]){
  fern(x,0,z,.35+rand()*.4)
  for(let j=0;j<9;j++){
   const X=x+rand()-.5,Z=z+rand()-.5,r=.04+rand()*.17
   boulders.push([X,0,Z,r,r*.62,r*.8])
   const h=rand()*.25+.16
   leaf([X,0,Z],[X+.012,h*.5,Z],[X,h,Z],[X-.01,h*.4,Z],0x739335)
   for(let k=0;k<5;k++){
    const dx=.055*Math.cos(k*1.26),dz=.055*Math.sin(k*1.26)
    leaf([X,h,Z],[X+dx*.6+dz*.46,h+.02,Z+dz*.6-dx*.46],[X+dx,h+.037,Z+dz],[X+dx*.6-dz*.46,h+.02,Z+dz*.6+dx*.46],j%2?0xd6b3ff:0xffde75)
   }
  }
 }
 // Low plants and stones continue onto the outer shelves so a wider camera
 // reveals a real basin instead of a decorative border around the core.
  for(let i=0;i<560;i++){
   const x=COURT_MIN_X+.35+rand()*(COURT_W-.7),z=COURT_MIN_Z+.35+rand()*(COURT_H-.7),s=.018+rand()*.066
  boulders.push([x,0,z,s,s*.41,s*.72])
  leaf([x,.02,z],[x+.06,.024,z+.08],[x+.16,.03,z+.1],[x+.1,.026,z+.02],i%2?0xcc842f:0xc1a144)
 }
  for(let i=0;i<92;i++){
   const z=rand()*6+2,x=rand()*4+10.25,r=.055+rand()**3*.24
  boulders.push([x,-.008,z,r,r*.62,r*.75])
 }
 // A second ring of broken bank stones gives the enlarged basin a readable
 // edge and makes the playable boundary feel like a natural shelf.
 for(const [x,z,s] of [
  [-11.3,-15.1,1.4],[-5,-15.5,1.05],[2,-15.4,1.25],[9,-15.5,1.0],[17,-15.3,1.35],[25,-15.2,1.0],[33.6,-14.0,1.4],
  [34.1,-8,1.1],[34.3,0,1.35],[34.1,8.5,1.0],[34.2,17,1.4],[33.6,25.5,1.15],[26,26.2,1.3],[18,26.5,1.0],[10,26.3,1.4],[2,26.4,1.05],[-6,26.2,1.35],[-11.2,24.1,1.1],[-11.5,16,1.4],[-11.4,8,1.0],[-11.5,0,1.35],[-11.4,-8,1.1],
  [.6,-2.2,1.2],[3.2,-2.4,.8],[7.1,-2.5,1.1],[14.8,-2.3,.9],[19.2,-2.4,1.15],[21.4,-1.2,.75],[21.6,3.2,1.1],[21.4,8.1,.9],[21.2,12.6,1.25],[18.4,13.6,.75],[12.7,13.5,1.05],[6.2,13.3,.9],[1.2,12.8,1.2],[.5,8.4,.8],[.4,3.6,1.05]]){
  const o=mesh(rubble,rock,x,-.18,z);o.scale.setScalar(s);o.castShadow=o.receiveShadow=true
 }

 const stones=new T.InstancedMesh(rubble,rock,boulders.length)
 boulders.forEach(([x,y,z,w,h,d],i)=>{
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=rand()*6;dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix)
 })
 stones.castShadow=stones.receiveShadow=true;group.add(stones)
 // Ferns and blooms along the mouth of the trail frame the clearing.
 for(let i=0;i<98;i++){
  const z=12+rand()*17,x=6-(z-13)*.45+(i%2?1:-1)*(3.8+rand()*5)
  fern(x,0,z,.3+rand()*.93)
 }
 const leaves=new T.BufferGeometry()
 // Four distant silhouettes give the enlarged basin a sense of direction.
 // They are deliberately simple landmarks rather than UI markers, so players
 // can navigate by the shape of the valley and decide which bank to scout.
 const landmarkGlow=new T.MeshBasicMaterial({color:0x91f4dd,transparent:true,opacity:.78})
 const landmarkBronze=new T.MeshStandardMaterial({color:'#a8834d',metalness:.42,roughness:.42})
 function cairn(x,z,scale=1){
  const g=new T.Group();g.position.set(x,-.03,z);group.add(g)
  for(let i=0;i<3;i++){
   const o=new T.Mesh(rubble,rock);o.position.set((i%2-.5)*.18*scale,.18+i*.31*scale,Math.sin(i*2.4)*.12*scale)
   o.scale.setScalar((.46-i*.07)*scale);o.rotation.y=i*1.7;g.add(o)
  }
  const ring=new T.Mesh(new T.TorusGeometry(.24*scale,.018*scale,6,18),landmarkGlow)
  ring.rotation.x=Math.PI/2;ring.position.y=.99*scale;g.add(ring)
 }
 function ruinedPillar(x,z,scale=1){
  const g=new T.Group();g.position.set(x,-.04,z);group.add(g)
  const base=new T.Mesh(new T.CylinderGeometry(.62*scale,.76*scale,.34*scale,7),rock);base.position.y=.17*scale;g.add(base)
  const shaft=new T.Mesh(new T.CylinderGeometry(.34*scale,.46*scale,2.1*scale,7),step);shaft.position.y=1.18*scale;shaft.rotation.z=.035;g.add(shaft)
  const cap=new T.Mesh(new T.BoxGeometry(.9*scale,.18*scale,.9*scale),rock);cap.position.set(.12*scale,2.22*scale,-.04*scale);cap.rotation.z=-.12;g.add(cap)
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 }
 function reedFence(x,z,scale=1){
  const g=new T.Group();g.position.set(x,-.03,z);group.add(g)
  for(let i=0;i<7;i++){
   const h=(.9+(i%3)*.22)*scale
   const reed=new T.Mesh(new T.CylinderGeometry(.035*scale,.055*scale,h,5),new T.MeshStandardMaterial({color:i%2?'#879a4d':'#b5ae5a',roughness:.92}))
   reed.position.set((i-3)*.24*scale,h/2,Math.sin(i*1.4)*.18*scale);reed.rotation.z=(i%2?-.08:.06);g.add(reed)
  }
 }
 cairn(-8.8,-11.8,1.35)
 ruinedPillar(30.2,-8.8,1.18)
 ruinedPillar(-8.7,15.8,.92)
 reedFence(8.4,23.5,1.2)
 // A second ring of silhouettes makes the outer basin readable from the core.
 // Each landmark is intentionally simple so it stays a bearing, not a map pin.
 cairn(-16.8,-18.7,1.42)
 ruinedPillar(38.2,-14.8,1.2)
 ruinedPillar(-16.7,28.2,1.05)
 reedFence(30.5,29.5,1.4)
 cairn(38.1,27.4,1.18)
 // The second shelf ring keeps the expanded edge readable from an elevated
 // camera. These silhouettes are bearings, so they stay sparse and leave
 // enough uninterrupted ground for free movement.
 cairn(-25.3,-27.2,1.55)
 ruinedPillar(51.8,-24.8,1.34)
 reedFence(2.5,-28.6,1.55)
 ruinedPillar(-25.8,5.4,1.18)
 reedFence(51.4,8.8,1.5)
 cairn(-25.5,38.1,1.42)
 ruinedPillar(1.5,40.1,1.18)
 reedFence(30.7,39.2,1.55)
 cairn(51.4,38.2,1.28)
 // Far shelves stay sparse so the enlarged basin reads as a place with depth,
 // instead of a wall of repeated low-poly props.
 cairn(-38.2,-39.2,1.72)
 ruinedPillar(64.2,-37.5,1.55)
 reedFence(16.5,-40.2,1.8)
 ruinedPillar(-38.5,8.5,1.38)
 reedFence(66.1,16.6,1.75)
 cairn(-37.8,49.1,1.58)
 ruinedPillar(15.5,52.1,1.42)
 reedFence(55.8,49.2,1.8)
 cairn(65.2,49.5,1.42)
 // The last shelf is intentionally quiet. These distant silhouettes are the
 // first things visible in the wide establishing view and give the basin a
 // far shore that can be walked to, rather than a painted backdrop.
 cairn(-73,-62,1.95)
 ruinedPillar(101,-60,1.72)
 reedFence(18,-66,2.05)
 ruinedPillar(-73,18,1.56)
 reedFence(108,34,1.95)
 cairn(-71,86,1.82)
 ruinedPillar(20,98,1.62)
 reedFence(91,92,2.05)
 cairn(111,91,1.62)

 // Distinct outer shelves keep the new space legible at the normal camera
 // height. Broad moss stains and taller fern clusters mark the water's three
 // tributaries without adding labels or a minimap.
 const shelfPatch=woodland.patch
 shelfPatch(-12,9,6.2,3.2,'#214e4b',.34)
 shelfPatch(30,-9,5.6,4.4,'#254b4d',.31)
 shelfPatch(-14,26,5.5,4.6,'#315647',.32)
 shelfPatch(31,23,6.4,4.8,'#3c5547',.22)
 shelfPatch(-23,-25,6.2,4.2,'#254b4d',.28)
 shelfPatch(46,-23,7.2,4.8,'#274f4b',.28)
 shelfPatch(-23,36,6.8,4.9,'#315647',.28)
 shelfPatch(45,35,7.1,5.2,'#3c5547',.24)
 shelfPatch(-36,-37,8.4,5.8,'#254b4d',.22)
 shelfPatch(61,-35,8.1,5.4,'#315647',.22)
 shelfPatch(-36,47,8.8,6.6,'#315647',.22)
 shelfPatch(58,47,9.4,6.7,'#3c5547',.2)
 shelfPatch(-66,-60,11.5,8.2,'#254b4d',.19)
 shelfPatch(96,-58,12.4,8.5,'#315647',.18)
 shelfPatch(-67,82,12.2,9.6,'#315647',.18)
 shelfPatch(93,86,13.8,9.4,'#3c5547',.17)
 shelfPatch(-278,-210,18.5,12.8,'#254b4d',.16)
 shelfPatch(368,-208,20.2,13.2,'#315647',.15)
 shelfPatch(-275,302,19.2,14.6,'#315647',.16)
 shelfPatch(366,302,21.4,15.0,'#3c5547',.15)
 for(const [x,z,s] of [
  [-18,8,1.35],[-15,6,1.1],[-9,12,1.22],[-6,8,.9],
  [25,-11,1.18],[29,-14,.9],[35,-9,1.28],[34,-4,.82],
  [-18,23,1.15],[-18,29,1.3],[-11,22,.92],[-9,29,1.12],
  [27,20,1.2],[34,21,1.05],[30,27,1.28],
  [-25,-23,1.28],[-20,-28,1.05],[-12,-25,.92],[0,-28,1.18],[11,-29,.92],
  [23,-27,1.05],[35,-27,1.24],[47,-26,1.16],[52,-18,.9],[48,-8,1.12],
  [-25,0,1.12],[-25,12,.96],[-24,22,1.22],[-23,32,1.08],[-14,38,1.18],
  [-3,39,.94],[10,39,1.14],[23,39,1.02],[37,39,1.24],[49,34,1.12]]) fern(x,0,z,s)
 for(const [x,z,s] of [
  [-274,-208,1.55],[-249,-221,1.22],[-205,-238,1.35],[-140,-231,1.08],[-62,-242,1.28],
  [348,-210,1.45],[378,-227,1.3],[404,-205,1.55],[292,-237,1.1],[221,-232,1.3],
  [-274,286,1.55],[-250,321,1.38],[-288,347,1.58],[-196,359,1.12],[-110,344,1.42],
  [348,287,1.45],[378,321,1.35],[404,345,1.62],[292,353,1.2],[224,346,1.38]]) fern(x,0,z,s)

 leaves.setAttribute('position',new T.Float32BufferAttribute(plants,3))
 leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));leaves.setIndex(indices);leaves.computeVertexNormals()
 mesh(leaves,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x101805}),0,0,0).receiveShadow=true

 // Four quiet approach routes give the enlarged basin a readable structure.
 // They are visual trails rather than rails, so players can leave them and
 // discover the shelves between the landmarks.
 const route=woodland.trail
 route([[11,5],[3,-3],[-7,-11],[-18,-20],[-33,-31],[-48,-46]],2.65)
 route([[11,5],[20,-2],[31,-8],[43,-17],[60,-28],[75,-43]],2.25)
 route([[11,5],[4,13],[-5,21],[-16,29],[-31,38],[-47,51]],2.45)
 route([[11,5],[21,13],[32,22],[45,32],[61,44],[78,59]],2.2)
 route([[11,5],[1,-9],[-16,-24],[-35,-40],[-56,-55],[-75,-68]],2.35)
 route([[11,5],[28,-4],[48,-17],[68,-33],[88,-48],[108,-61]],2.2)
 route([[11,5],[8,28],[-2,47],[-19,65],[-42,82],[-68,96]],2.45)
 route([[11,5],[31,24],[52,43],[72,61],[91,78],[112,98]],2.25)
 // The new outer ring is still connected to the same basin. These long,
 // broken trails make the scale readable from the overlook and give the
 // player a reason to leave the ruin instead of circling a single courtyard.
 route([[11,5],[-8,-17],[-34,-37],[-65,-61],[-96,-83],[-116,-97]],2.55)
 route([[11,5],[42,-18],[76,-35],[109,-55],[142,-77],[166,-94]],2.35)
 route([[11,5],[-13,34],[-39,63],[-68,92],[-96,119],[-116,138]],2.5)
 route([[11,5],[43,33],[76,62],[108,91],[139,118],[166,141]],2.35)
 route([[11,5],[-43,5],[-76,13],[-106,27],[-120,46]],2.15)
 route([[11,5],[48,9],[83,13],[119,19],[151,28],[171,41]],2.15)
 // A second ring of broken trails makes the far shore a destination.  These
 // are intentionally bent rather than straight spokes so the player can lose
 // line of sight to the ruin, find a new overlook, and return from another
 // bearing.
 route([[-116,-97],[-157,-126],[-199,-156],[-214,-169]],2.25)
 route([[166,-94],[213,-121],[258,-148],[291,-169]],2.15)
 route([[-116,138],[-158,171],[-197,205],[-214,232]],2.3)
 route([[166,141],[214,174],[255,207],[291,235]],2.2)
 route([[-120,46],[-157,49],[-192,54],[-214,62]],2.05)
 route([[171,41],[216,47],[257,58],[291,73]],2.05)
 // Third-ring trails make the new perimeter a continuous valley. They bend
 // along the shelves so the player can leave the ruin's sightline, reach a
 // far shore, and return by a different bearing instead of walking to a
 // dead rectangle edge.
 route([[-214,-169],[-258,-194],[-294,-222],[-314,-240]],2.2)
 route([[291,-169],[338,-192],[382,-219],[412,-239]],2.15)
 route([[-214,232],[-259,263],[-296,314],[-314,351]],2.2)
 route([[291,235],[337,266],[378,315],[412,350]],2.15)
 route([[-214,62],[-259,66],[-296,82],[-316,103]],2.0)
 route([[291,73],[338,80],[380,101],[414,120]],2.0)
 route([[-314,-240],[-236,-247],[-136,-249],[-35,-245],[72,-248],[180,-247],[286,-244],[412,-239]],2.1)
 route([[-314,351],[-235,360],[-130,365],[-24,360],[84,366],[190,363],[300,356],[412,350]],2.1)
 route([[2,22],[-12,19],[-30,18],[-38,23],[-31,39],[-20,49],[-19,65]],2.4)
 route([[291,235],[334,272],[366,302]],2.6)
 route([[-214,232],[-243,260],[-275,302]],2.5)
 route([[291,-169],[321,-183],[348,-208]],2.4)
 route([[-214,-169],[-246,-186],[-270,-208]],2.5)
 const updateBlooms=plantGlades(group)
 const updateValley=createValley(group,moss,woodland)

 // Three outer biomes are deliberately sparse, then framed by strong forms.
 // They read as places a player can walk to without turning the basin into a
 // wall of repeated props.
 const cliffMat=new T.MeshStandardMaterial({color:'#4e6570',roughness:.96,emissive:'#182e3b',emissiveIntensity:.12})
 const cliffMoss=new T.MeshStandardMaterial({color:'#71917c',roughness:.98,emissive:'#203c2d',emissiveIntensity:.08})
 function cliffShelf(x,z,s,rot=0){
  const g=new T.Group();g.position.set(x,-.02,z);g.rotation.y=rot;group.add(g)
  for(let i=0;i<5;i++){
   const b=new T.Mesh(new T.DodecahedronGeometry((1.25-.12*i)*s,1),cliffMat)
   b.position.set((i-2)*1.15*s,.42*s+.1*Math.sin(i),Math.sin(i*1.6)*.48*s)
   b.scale.set(1.35,.7+.12*(i%2),.82);b.rotation.y=i*.61;b.castShadow=b.receiveShadow=true;g.add(b)
   const cap=new T.Mesh(new T.CylinderGeometry(.7*s,.9*s,.08*s,7),cliffMoss)
   cap.position.set(b.position.x,b.position.y+.64*s,b.position.z-.04*s);cap.rotation.y=i*.47;g.add(cap)
  }
 }
 cliffShelf(-103,-88,2.4,-.38);cliffShelf(144,-88,2.55,.42)
 cliffShelf(-105,126,2.55,.3);cliffShelf(145,128,2.7,-.3)
 // The outer shelf is framed by four larger rocklands.  Their scale is kept
 // low enough to preserve sight lines while giving the enlarged map a
 // readable natural boundary from the ground and from the overlook.
 cliffShelf(-194,-154,4.1,-.34);cliffShelf(264,-153,4.25,.38)
 cliffShelf(-194,211,4.25,.28);cliffShelf(264,214,4.45,-.28)
 cliffShelf(-302,-226,5.3,-.34);cliffShelf(394,-226,5.5,.38)
 cliffShelf(-302,333,5.45,.28);cliffShelf(394,333,5.7,-.28)
 const reedMat=new T.MeshStandardMaterial({color:'#91ad55',roughness:.96})
 function reedCove(x,z,s=1){
  for(let i=0;i<15;i++){
   const a=rand()*Math.PI*2,r=(1.2+rand()*4.5)*s,h=(.65+rand()*1.15)*s
   const reed=new T.Mesh(new T.CylinderGeometry(.032*s,.065*s,h,5),reedMat)
   reed.position.set(x+Math.cos(a)*r,.5*h,z+Math.sin(a)*r);reed.rotation.z=(rand()-.5)*.18;reed.castShadow=true;group.add(reed)
  }
 }
 reedCove(-101,30,1.4);reedCove(150,27,1.35);reedCove(-69,117,1.55)
 reedCove(-182,63,2.15);reedCove(250,67,2.1);reedCove(-55,207,2.2)
 reedCove(-277,86,2.8);reedCove(368,101,2.8);reedCove(-126,328,3.0);reedCove(166,-222,2.8)
 const rootFarMat=stone('#89a37e',.22)
 function farRootArch(x,z,s,flip=1){
  const curve=new T.CatmullRomCurve3([
   new T.Vector3(x-7*s,0,z+2*s),new T.Vector3(x-4*s,4.5*s,z+1.4*s),
   new T.Vector3(x,7.2*s,z),new T.Vector3(x+4*s,4.4*s,z-1.2*s),new T.Vector3(x+7*s,0,z-2*s)
  ])
  const root=new T.Mesh(new T.TubeGeometry(curve,28,.66*s,8,false),rootFarMat);root.castShadow=true;root.receiveShadow=true;group.add(root)
  for(const t of [.22,.5,.78]){const p=curve.getPointAt(t);const twig=new T.Mesh(new T.CylinderGeometry(.12*s,.22*s,2.4*s,6),rootFarMat);twig.position.copy(p);twig.rotation.z=(t-.5)*1.3;twig.rotation.x=.18*flip;twig.castShadow=true;group.add(twig)}
 }
 farRootArch(-78,121,1.25,1);farRootArch(113,118,1.05,-1)
 farRootArch(-176,204,2.15,1);farRootArch(226,201,2.05,-1)
 farRootArch(-268,286,3.15,1);farRootArch(338,286,3.0,-1)

 // World-space water. The mask packs wet, frozen and chasm cells. Smooth the
 // shoreline only near a transition so adjoining tiles have no internal seams.
 // Shafts above the far bank taper off toward the waterline.
 const rays=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q; void main(){
   float x=q.x-.42*q.y-.23;
   float light=exp(-x*x*26.)*(.7+.14*sin(x*117.)+.2*sin(x*48.)+.09*cos(x*366.));
   gl_FragColor=vec4(1.,.71,.32,light*.43*sin(3.14159*q.y));
  }`})
 mesh(new T.PlaneGeometry(9,7),rays,15,3.51,.25)
 const dust=[]
 for(let i=0;i<160;i++)dust.push(4+rand()*15,.16+rand()*4,rand()*9)
 const dustGeo=new T.BufferGeometry()
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(dust,3))
 const pollen=new T.Points(dustGeo,new T.PointsMaterial({color:0xffe39c,size:.027,transparent:true,opacity:.78,depthWrite:false}))
 group.add(pollen)
 const data=new Uint8Array(COURT_W*COURT_H*4),mask=new T.DataTexture(data,COURT_W,COURT_H)
 mask.magFilter=mask.minFilter=T.LinearFilter
 const pool=new T.ShaderMaterial({
  uniforms:{mask:{value:mask},vista:{value:vista},time:{value:0},moss:{value:moss}},
  vertexShader:`varying vec3 wp;
   void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:`
  varying vec3 wp;uniform float time;uniform sampler2D mask,vista,moss;
  // Narrow seams follow static crystal grain, independent of river flow.
  float fissure(vec2 p){
   vec2 base=floor(p),q=fract(p);
   float a=9.,b=9.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 k=vec2(float(i),float(j)),id=base+k;
    vec2 seed=fract(sin(vec2(dot(id,vec2(17.1,23.7)),dot(id,vec2(53.8,9.2))))*782.1);
    vec2 delta=k+.18+.64*seed-q;
    float d=dot(delta,delta);
    b=min(b,max(a,d));a=min(a,d);
   }
   return b-a;
  }
  void main(){
   vec2 p=wp.xz;
   float t=time*.7;
   float n=texture2D(moss,p*.43).r;
  vec4 bank=texture2D(mask,(p+vec2(${(-COURT_MIN_X+.5).toFixed(1)},${(-COURT_MIN_Z+.5).toFixed(1)}))/vec2(${COURT_W.toFixed(1)},${COURT_H.toFixed(1)}));
   float edge=max(bank.r,bank.g)+.22*min(bank.r,bank.g)+n*.45;
   if(bank.a>.41 && bank.a+n*.39>.50){
    float coal=texture2D(moss,p*.62+vec2(.08,-.17)*t).r;
    float glow=smoothstep(.12,.35,coal+n*.38)*bank.a;
    gl_FragColor=vec4(mix(vec3(.045,.012,.007),vec3(.86,.13,.012),glow),1.);
   }else if(bank.b>.47){gl_FragColor=vec4(vec3(.011,.026,.034)*(.1+n*4.+(1.-bank.b)*3.),1.);}
   else{
    if(edge<.51)discard;
    vec3 look=normalize(cameraPosition-wp);
    vec2 ripple=texture2D(moss,vec2(p.x*.18,p.y*.92)+vec2(.04,-.11)*t).rg-.16;
    float wave=sin(p.y*22.+t*2.+sin(p.x*6.+t)+ripple.r*5.);
    vec2 uv=vec2(.5-look.x*.6,look.y*.74)+ripple*.28+wave*.017;
    vec3 refl=texture2D(vista,clamp(uv,.01,.99)).rgb;
    vec3 water=mix(vec3(.008,.104,.136)+n*vec3(.24,.47,.42),refl,.23+.45*pow(1.-look.y,2.));
    // Broken streaks of sunlight under the open canopy on the eastern bank.
    float stripe=p.x-13.25+.18*(p.y-6.)+ripple.y*1.4;
    float sparkle=smoothstep(.62,.99,wave)*smoothstep(.015,.30,ripple.x);
    float caustic=abs(sin(7.*p.x+2.*p.y+t+ripple.x*5.)+sin(4.2*p.y-2.*p.x-t));
    water+=vec3(.44,.79,.83)*sparkle;
    water+=vec3(1.,.72,.34)*exp(-stripe*stripe*.52)*(.06+1.55*sparkle);
    water+=vec3(.08,.22,.21)*(1.-smoothstep(.02,.19,caustic));
    water+=vec3(.24,.52,.48)*(1.-smoothstep(.51,.64,edge));
    vec3 ice=vec3(.16,.58,.79)+.25*n;
    if(bank.g>.25){
     float cut=fissure(p*1.43+.043*n);
     float grain=1.-smoothstep(.003,.032,cut);
     ice+=grain*vec3(.54,.59,.65)+.26*refl+.12*(1.-smoothstep(.12,.44,cut));
     ice+=.22*pow(abs(sin(dot(p,vec2(3.,1.8))+.32*n)),38.);
    }
    gl_FragColor=vec4(mix(water,ice,smoothstep(.25,.7,bank.g)),1.);
   }
   #include <colorspace_fragment>
  }`})
 const water=mesh(new T.PlaneGeometry(COURT_W,COURT_H),pool,COURT_MIN_X+(COURT_W-1)/2,.045,COURT_MIN_Z+(COURT_H-1)/2)
 water.rotation.x=-Math.PI/2
 const bark=stone('#a1715a',.5),thorn=new T.ConeGeometry(.046,.22,8)
 const vines=new T.Group()
 for(let i=0;i<5;i++){
  const curve=new T.CatmullRomCurve3(Array.from({length:10},(_,k)=>{
   const a=i*1.3+k*.37
   return new T.Vector3(Math.cos(a)*(.38+.1*Math.sin(k)),k*.129,Math.sin(a)*.46)
  }))
  mesh(new T.TubeGeometry(curve,36,.048,7),bark,0,0,0,vines).castShadow=true
  for(let j=1;j<6;j++){
   const v=curve.getPoint(j/6)
   const q=mesh(thorn,bark,v.x*1.14,v.y+.04,v.z*1.14,vines)
   q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(v.x,.3,v.z).normalize())
  }
 }
 const plank=new T.BoxGeometry(.97,.15,.215)
 const blades=new T.BufferGeometry(),grass=[],bladeColors=[]
 for(let i=0;i<160;i++){
  const x=rand()-.5,z=rand()-.5
  const h=(.23+rand()*.42)*(1-.65*Math.hypot(x,z)),w=.016+rand()*.026
  grass.push(x-w,0,z,x+w,0,z,x+(rand()-.5)*.4,h,z+.15)
  const tip=new T.Color(i%3?'#8fa441':'#bdc965')
  bladeColors.push(.024,.064,.017,.039,.084,.021,tip.r,tip.g,tip.b)
 }
 blades.setAttribute('position',new T.Float32BufferAttribute(grass,3));blades.setAttribute('color',new T.Float32BufferAttribute(bladeColors,3));blades.computeVertexNormals()
 const straw=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const patch=new T.Group();group.add(patch)
 // Small ground-level marks make changed terrain legible from the normal
 // tactical camera. They deliberately stay quieter than spell effects so a
 // player can discover the rule from the space itself.
 const terrainFrameGeo=new T.BufferGeometry()
 terrainFrameGeo.setAttribute('position',new T.Float32BufferAttribute([
  -.43,0,-.43, .43,0,-.43, .43,0,-.43, .43,0,.43,
  .43,0,.43, -.43,0,.43, -.43,0,.43, -.43,0,-.43
 ],3))
 const terrainCrossGeo=new T.BufferGeometry()
 terrainCrossGeo.setAttribute('position',new T.Float32BufferAttribute([
  -.34,0,-.34, .34,0,.34, .34,0,-.34, -.34,0,.34
 ],3))
 const terrainRingGeo=new T.RingGeometry(.27,.31,16)
 const terrainMarkItems=[]
 const terrainMarkStyle={
  water:{frame:'#79e7ff',ring:'#b6f7ff',opacity:.32},
  ice:{frame:'#d5fbff',ring:'#9be7ff',opacity:.38},
  fire:{frame:'#ffb34e',ring:'#ff6b32',opacity:.40},
  rock:{frame:'#e1bf83',ring:'#f2d59f',opacity:.34}
 }
 function terrainMark(x,y,z,type){
  const style=terrainMarkStyle[type]
  if(!style)return
  const holder=new T.Group();holder.position.set(x,y+.055,z)
  const frame=new T.LineSegments(terrainFrameGeo,new T.LineBasicMaterial({
   color:style.frame,transparent:true,opacity:style.opacity,depthWrite:false
  }))
  const ring=new T.Mesh(terrainRingGeo,new T.MeshBasicMaterial({
   color:style.ring,transparent:true,opacity:style.opacity*.58,depthWrite:false,side:T.DoubleSide
  }))
  ring.rotation.x=-Math.PI/2
  holder.add(frame,ring)
  if(type==='ice'){
   const cross=new T.LineSegments(terrainCrossGeo,new T.LineBasicMaterial({
    color:'#ffffff',transparent:true,opacity:.19,depthWrite:false
   }))
   holder.add(cross)
  }
  if(type==='rock'){
   frame.rotation.z=Math.PI/4
   ring.scale.setScalar(1.12)
  }
  holder.userData={terrainMark:type,phase:(x*17.3+z*9.1)%6.28,baseOpacity:style.opacity}
  patch.add(holder);terrainMarkItems.push(holder)
 }
 // Anchor each tuft at its own world-space base, then turn the plume
 // towards the eye. Scorched soil still marks the live footprint from above.
 const flame=new T.ShaderMaterial({
  uniforms:pool.uniforms,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v;varying float phase;uniform float time;
   void main(){
    vec4 base=instanceMatrix[3];
    phase=fract(sin(dot(base.xz,vec2(54.73,13.15)))*187.27)*6.28;
    v=uv;
    vec4 eye=modelViewMatrix*base;
    float rise=.83+.25*sin(phase)+.12*sin(phase*2.+time*5.);
    eye.xy+=vec2((uv.x-.5)*1.14,(uv.y-.09)*rise*1.58);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying vec2 v;varying float phase;uniform sampler2D moss;uniform float time;
   void main(){
    float y=v.y,t=time*3.9+phase;
    float x=v.x-.5+.06*sin(t-y*9.)*y-.105*y*y;
    vec2 uv=vec2(x*.64+phase,y*.51-time*.53);
    float noise=texture2D(moss,uv).r+texture2D(moss,uv*1.81+time*.09).g*.49;
    float heat=.68-y*.96-abs(x)*1.62+(noise-.23)*.89+.073*sin(x*24.+t-9.*y);
    float alpha=smoothstep(-.09,.075,heat)*smoothstep(.0,.14,y);
    vec3 col=mix(vec3(1.,.18,.04),vec3(1.,.74,.085),smoothstep(.01,.41,heat));
    col=mix(col,vec3(1.,1.,.75),smoothstep(.38,.70,heat));
    float spark=fract(time*.82+phase);
    float ember=(1.-smoothstep(.004,.038,length(vec2(x+.14*sin(phase+spark*4.),(y-spark)*.72))))*(1.-spark);
    float haze=.27*exp(-dot(vec2(x,y-.28),vec2(x,y-.28))*14.);
    gl_FragColor=vec4(col+ember*vec3(.5,1.,.6),min(.97,alpha*.86+haze+ember)*smoothstep(.0,.07,y)*(1.-smoothstep(.83,1.,y)));
   }`})
 const fire=new T.PlaneGeometry(1.2,2.6)
 let rolling=null
 const rollingStone=mesh(rubble,rock,0,0,0)
 rollingStone.castShadow=true
 rollingStone.visible=false
 function roll({from,to,bridge},heightAt){
  const dx=to.x-from.x,dz=to.z-from.z
  const dest=patch.children.find(m=>m.geometry===rubble&&m.position.x===to.x&&m.position.z===to.z)
  if(!dest)return
  dest.visible=false
  rolling={dest,from,dx,dz,bridge,t:pool.uniforms.time.value,
   axis:new T.Vector3(dz,0,-dx).normalize(),start:heightAt(from.x,from.z)+.32}
  rollingStone.visible=true
 }
 function updateRoll(time){
  if(!rolling)return
  const {dest,from,dx,dz,axis,start,t,bridge}=rolling
  const f=Math.min(1,(time-t)/.57)
  if(f>=1||!dest.parent){
   dest.visible=true;rollingStone.visible=false;rolling=null
   return
  }
  const u=1-(1-f)**2,fall=bridge?Math.max(0,(f-.52)/.48):u
  rollingStone.position.set(from.x+dx*u,start+(dest.position.y-start)*fall+.22*Math.sin(f*Math.PI),from.z+dz*u)
  rollingStone.scale.set(.62,.73,.63).lerp(dest.scale,fall)
  rollingStone.quaternion.setFromAxisAngle(axis,(u-1)*Math.hypot(dx,dz)*1.95)
 }
 // Two staggered, view-facing layers let the vapour read both from the
 // shoreline and overhead. Use a single batch even when clouds overlap.
 // A remote route can change thousands of cells in one action.
 // Batch the planks and flames instead of creating an object per board.
 const batches=new Map()
 function batch(geometry,material,points){
  let obj=batches.get(geometry)
  if(!obj&&points.length===0)return
  if(!obj||obj.instanceMatrix.count<points.length){
   if(obj){obj.removeFromParent();obj.dispose()}
   obj=new T.InstancedMesh(geometry,material,Math.max(32,points.length))
   batches.set(geometry,obj);group.add(obj)
  }
  obj.count=points.length;obj.visible=!!points.length
  dummy.scale.setScalar(1)
  points.forEach(([x,y,z,a],i)=>{
   dummy.position.set(x,y,z);dummy.rotation.set(0,a,0);dummy.updateMatrix()
   obj.setMatrixAt(i,dummy.matrix)
  })
  obj.instanceMatrix.needsUpdate=true
  obj.computeBoundingSphere()
 }
 const steam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  uniforms:pool.uniforms,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v;varying float seed,opacity;uniform float time;
   void main(){
    v=uv;
    vec3 center=instanceMatrix[3].xyz;
    seed=dot(center,vec3(12.7,31.1,8.4));
    opacity=instanceMatrix[2][2];
    vec4 mv=modelViewMatrix*vec4(center,1.);
    mv.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
    mv.xy+=vec2(.11*sin(time+seed),.074*sin(time*1.45+seed));
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`varying vec2 v;varying float seed,opacity;uniform float time;uniform sampler2D moss;
   void main(){
    vec2 d=(v-.5)*2.;
    vec2 uv=v*.30+vec2(seed*.33-time*.04,seed*.17-time*.052);
    float noise=texture2D(moss,uv).g;
    float body=1.-smoothstep(.08,1.,dot(d,d)+.12*sin(d.x*6.+time)+.1*noise);
    vec3 color=mix(vec3(.51,.84,.88),vec3(.98,.98,.91),v.y+noise*.24);
    gl_FragColor=vec4(color,body*opacity*(.25+.25*noise));
   }`
 }),17*13*2)
 steam.frustumCulled=false;steam.count=0;group.add(steam)
 function sync(f,heightAt){
  const boards=[],flames=[]
  data.fill(0);patch.clear();terrainMarkItems.length=0
  steam.count=0
  for(const [key,turns] of f.mistTurns){
   const [x,z]=key.split(',').map(Number),y=heightAt(x,z)
   for(let j=0;j<2;j++){
    dummy.position.set(x+.11*j,y+.29+.43*j,z-.13*j)
    dummy.scale.set(1.94-.33*j,1.25-.12*j,turns===1?.55:1)
    dummy.rotation.set(0,0,0);dummy.updateMatrix()
    steam.setMatrixAt(steam.count++,dummy.matrix)
   }
  }
  steam.instanceMatrix.needsUpdate=true
  for(const [key,t] of f.cells){
   const [x,z]=key.split(',').map(Number)
   if(x<COURT_MIN_X||x>=COURT_MIN_X+COURT_W||z<COURT_MIN_Z||z>=COURT_MIN_Z+COURT_H)continue
   const y=heightAt(x,z)
   if(['water','river','ice','gap'].includes(t))data[((z-COURT_MIN_Z)*COURT_W+x-COURT_MIN_X)*4+(t==='ice'?1:t==='gap'?2:0)]=255
   if(t==='water'||t==='river')terrainMark(x,y,z,'water')
   if(t==='ice')terrainMark(x,y,z,'ice')
   if(t==='rock'){
    const o=mesh(rubble,rock,x,y+.32,z,patch);o.scale.set(.62,.73,.63);o.castShadow=true
    terrainMark(x,y,z,'rock')
   }
   if(t==='ford'){
    const o=mesh(rubble,step,x,y-.23,z,patch)
    o.scale.set(.59,.23,.62);o.castShadow=o.receiveShadow=true
    for(let i=0;i<3;i++){
     const a=i*2.2+.39
     mesh(rubble,rock,x+.48*Math.cos(a),.064,z+.48*Math.sin(a),patch).scale.set(.2,.114,.16)
    }
   }
   if(t==='plank')for(let i=0;i<4;i++)boards.push([x,.105,z+(i-1.5)*.24,i*.008])
   if(t==='vine'){const o=vines.clone();o.position.set(x,y,z);patch.add(o)}
   if(t==='vegetation')mesh(blades,straw,x,y,z,patch)
   if(t==='fire'){
    data[((z-COURT_MIN_Z)*COURT_W+x-COURT_MIN_X)*4+3]=255
    terrainMark(x,y,z,'fire')
    for(let i=0;i<3;i++){
     const a=i*2.094+x*7.28+z*3.41
     flames.push([x+.31*Math.cos(a),y+.09,z+.31*Math.sin(a),0])
    }
   }
  }
  batch(plank,bark,boards);batch(fire,flame,flames)
  mask.needsUpdate=true
 }
 // Inlaid bronze and a luminous helix echo the carved gate across the pool.
 function carve(actor,h){
  actor.clear()
  const metal=new T.MeshStandardMaterial({color:'#b89254',metalness:.47,roughness:.36})
  const rune=new T.MeshBasicMaterial({color:'#8fffee'})
  const core=new T.LatheGeometry([[.51,0],[.52,.1],[.41,.16],[.39,.25],[.33,.33],[.29,.76],[.33,.82],[.36,.88],[.34,.96],[0,1]].map(([x,y])=>new T.Vector2(x,y*h)),10)
  const slab=mesh(core,step,0,0,0,actor)
  slab.castShadow=true
  for(const [r,y] of [[.415,.18],[.385,.25],[.333,.82],[.36,.9]]){
   mesh(new T.TorusGeometry(r,.019,6,24),metal,0,h*y,0,actor).rotation.x=Math.PI/2
  }
  const curve=new T.CatmullRomCurve3(Array.from({length:75},(_,i)=>{
   const a=i*.182,r=.022+i*.00282
   return new T.Vector3(Math.cos(a)*r,h*.58+Math.sin(a)*r,.334)
  }))
  mesh(new T.TubeGeometry(curve,80,.014,6),rune,0,0,0,actor)
  mesh(new T.TorusGeometry(.249,.023,8,24),metal,0,h*.58,.263,actor)
  actor.rotation.z=h>1?-.19:.18
 }
 return {sync,group,carve,roll,enable(value){
   group.visible=value;high.material=value?step:original
   steps.children.forEach((o,i)=>o.material=value?step:stepOriginal[i])
  },update(time,focusDistance=0){
   pool.uniforms.time.value=time;updateBlooms(time);updateValley(time,focusDistance);updateRoll(time)
   pollen.position.set(.22*Math.sin(time*.28),.18*Math.cos(time*.43),.16*Math.sin(time*.57))
   for(const mark of terrainMarkItems){
    const d=mark.userData, wave=.5+.5*Math.sin(time*2.1+d.phase)
    mark.position.y=.055+.012*wave
    mark.children[0].material.opacity=d.baseOpacity*(.72+.28*wave)
    mark.children[1].material.opacity=d.baseOpacity*.58*(.66+.34*wave)
   }
  }}
}
