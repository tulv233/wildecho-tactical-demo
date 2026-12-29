import {tracks,trackText,trackPreview,trailToCast,safeStep,matchesTrack} from './src/wildTracks.js'
import {makeMill,millFed,turnMill,inlet} from './src/tideMill.js'
import {bend,atBend,bendPositions} from './src/thunderBend.js'
import {createBendScenery} from './src/bendScenery.js'
import {habitats,copper,escapePath,imprint} from './src/habitats.js'
import {createCourt} from './src/watercourt.js'
import {courtPlacement,courtSpray,trailGlints,courtSurge,footprint,reactionOverlay} from './src/courtPresence.js'
import {spring,openSpring,springApproach,springExit,castInCourt,prepareCourt,reconcileCourt,guards,captive,courtBounds,basinBounds,courtPath,guardedAt,flankFormation} from './src/courtRules.js'
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { createTacticalBattle } from './src/battle3d.js';
import { createElementState, canTraverse, resetElementState } from './src/elements.js';
import { createCreatureAvatar, updateCreatureAvatar, updateFollowers, createWildlife, updateWildlife, createRanger, getCreatureProfile, setCreatureEvolution, markCreatureAbility } from './src/creatureWorld.js';
import { createProgression, UPGRADE_OPTIONS, EVOLUTION_RULES, restoreCreatureResources } from './src/progression.js';
import { flagshipRoutes, openFlagshipRoute } from './src/flagshipRoutes.js';

import {creatureCatalog, enemyCatalog} from './src/catalog.js'
const copySkill=skill=>Array.isArray(skill)?skill.slice():({...skill});
const freshCreature=id=>{
 const c=creatureCatalog[id]
 const skills=(c.skills||[]).map(copySkill)
 const pp={}
 for(const raw of skills){
  const key=Array.isArray(raw)?(raw[4]||'basic'):(raw.key||raw.id||'basic')
  const max=movePP(key)
  if(Number.isFinite(max))pp[key]=max
 }
 return {...c,skills,skillPool:(c.skillPool||[]).map(copySkill),level:1,xp:0,maxHp:c.hp,bond:1,bondMethod:'初见',pp}
};
const state={creatures:[freshCreature('emberling'),freshCreature('brookit')],activeId:'emberling',flags:{water:false,ice:false,rock:false,wind:false,fire:false,volt:false},interacted:{},questStep:0,started:Date.now(),battle:null,won:false,currentLevel:0,levelProgress:0,completedLevels:{},runMode:'independent',levelPaths:new Set(),hiddenReward:false,routeResonance:null,elementTerrain:createElementState({vegetation:['2,8','3,8','4,8','5,8','6,8','7,8']}),survival:null,progression:createProgression(),pendingUpgrades:[],pendingLearns:[]};
const LEVELS=[
  {id:1,title:'初遇伙伴',subtitle:'发现、喂养、救助与招募',goal:'结识一位野生伙伴。',preset:['emberling'],start:[2,13]},
  {id:2,title:'以弱胜强',subtitle:'空间战术与伙伴分工',goal:'击败钢壳巨兽。',preset:['emberling','mossback','galeowl'],start:[0,1]},
  {id:3,title:'元素实验室',subtitle:'自由组合元素反应',goal:'完成三组实验挑战。',preset:['brookit','voltkit','frosthorn'],start:[0,0]},
  {id:4,title:'没有路的河谷',subtitle:'能力创造通路',goal:'抵达河谷对岸的晶洞。',preset:['brookit','mossback','galeowl'],start:[-3,7]},
  {id:5,title:'沉眠水庭 · 遗迹营救',subtitle:'旗舰试玩 · 河谷路线与多解法',goal:'救出月茸。',preset:['emberling','voltkit','brookit'],start:[2,22]}
];

// 古林远征的主色是冷蓝绿林影，暖色只留给火堆、斗篷和交互焦点。
const scene=new THREE.Scene();scene.background=new THREE.Color('#183f3d');scene.fog=new THREE.Fog('#183f3d',92,620);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,900);camera.position.set(20,23,25);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.24;document.getElementById('app').prepend(renderer.domElement);
import {abilities,spendAbility,hearths} from './src/fieldAbilities.js'
import {createPortraits} from './src/portraits.js'
const {portrait,animate:animatePortrait}=createPortraits(THREE,renderer)
// The basin is deliberately readable as one place. Let the exploration
// camera pull back far enough to show the outer shelves of the wide basin
// without changing the close tactical framing used during a fight.
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=8;controls.maxDistance=410;controls.maxPolarAngle=Math.PI*.44;controls.minPolarAngle=.4;
scene.add(new THREE.HemisphereLight('#95c8c2','#102b30',1.02));
// A restrained green fill keeps the stone faces readable in the forest shade.
// The PDF palette relies on cool reflected light, so this is a broad lift
// instead of another hard point source that would flatten the scene.
scene.add(new THREE.AmbientLight('#9bd1c0',.24));
const sun=new THREE.DirectionalLight('#f1c889',1.6);sun.position.set(-12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const forestRim=new THREE.DirectionalLight('#59a9a7',.46);forestRim.position.set(18,11,-20);scene.add(forestRim);
// Broad bounced light keeps the B-direction forest readable in the shadows,
// while the warm key still reserves the strongest contrast for the ruin.
const forestBounce=new THREE.PointLight('#6dbbb0',.34,42,2.1);forestBounce.position.set(-1,6,-1);scene.add(forestBounce);
// A distant warm opening in the canopy anchors the composition toward the
// ruin. It is intentionally soft and placed behind the branches so it reads
// as sunlight filtering through the forest instead of a UI marker.
const canopySunLight=new THREE.PointLight('#f1b967',.42,18,2.2);canopySunLight.position.set(15,10,-8);scene.add(canopySunLight);
const world=new THREE.Group();scene.add(world);const interactables=[];const keys={};
const canopySun=new THREE.Group();
const canopySunDisc=new THREE.Mesh(new THREE.CircleGeometry(2.5,32),new THREE.MeshBasicMaterial({color:'#ffd47a',transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide}));
canopySunDisc.position.set(17,13,-10);canopySunDisc.rotation.y=-.35;canopySun.add(canopySunDisc);
const canopySunGlow=new THREE.Mesh(new THREE.RingGeometry(2.65,3.25,40),new THREE.MeshBasicMaterial({color:'#f4b65d',transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide}));
canopySunGlow.position.copy(canopySunDisc.position);canopySunGlow.rotation.copy(canopySunDisc.rotation);canopySun.add(canopySunGlow);
world.add(canopySun);
let tacticalBattle=null; let followerActors=[]; let wildActors=[]; const terrainActors=new Map(); const recruitEffects=[];
function mat(color,rough=.9){return new THREE.MeshStandardMaterial({color,roughness:rough});}
function box(x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;world.add(m);return m}
function cyl(x,y,z,r,h,color){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.82,h,9),mat(color));m.position.set(x,y,z);m.castShadow=true;world.add(m);return m}
function tree(x,z,scale=1){cyl(x,1.8*scale,z,.42*scale,3.6*scale,'#4a3b32');const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(2.2*scale,1),mat('#174a43'));crown.position.set(x,4.1*scale,z);crown.castShadow=true;world.add(crown);const crown2=new THREE.Mesh(new THREE.DodecahedronGeometry(1.5*scale,0),mat('#236551'));crown2.position.set(x+.7*scale,5.0*scale,z+.2*scale);world.add(crown2)}// PDF-facing scenic pass. These layered silhouettes replace the single-poly
// look with painterly low-poly forms while keeping the same walkable layout.
const mossMat=()=>new THREE.MeshStandardMaterial({color:'#5d8367',roughness:.96});
const barkMat=()=>new THREE.MeshStandardMaterial({color:'#3d4d42',roughness:1});
function facetedPine(x,z,s=1,lean=0){
 const g=new THREE.Group();g.position.set(x,.02,z);g.rotation.z=lean;
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.34*s,.58*s,4.3*s,7),barkMat());trunk.position.y=2.1*s;trunk.castShadow=true;g.add(trunk);
 for(const [y,r,h,col] of [[3.2,2.5,3.5,'#164a43'],[4.45,2.05,3.15,'#1d5a4c'],[5.65,1.35,2.35,'#28705b']]){
   const crown=new THREE.Mesh(new THREE.ConeGeometry(r*s,h*s,7),new THREE.MeshStandardMaterial({color:col,roughness:.94}));crown.position.y=y*s;crown.rotation.y=.2; crown.castShadow=true;g.add(crown);
 }
 for(const side of [-1,1]){const root=new THREE.Mesh(new THREE.ConeGeometry(.18*s,.95*s,5),barkMat());root.position.set(side*.48*s,.35*s,.1);root.rotation.z=side*1.12;root.castShadow=true;g.add(root)}
 world.add(g);return g
}
for(const t of [[-19,-14,1.35,-.08],[-20,-3,1.1,.05],[-18,12,1.55,-.05],[23,-12,1.45,.08],[22,1,1.2,-.06],[19,14,1.65,.04],[-14,-17,.9,.03],[8,-17,1.05,-.04]])facetedPine(...t)
// Rounded leaf masses sit over the faceted pines and soften their cone tips.
// The overlapping silhouettes read closer to the layered B-direction canopy.
function broadCanopy(x,z,s=1){
 const g=new THREE.Group();g.position.set(x,4.45*s,z);
 for(const [dx,dy,dz,rx,ry,rz,col] of [
  [-.82,.1,.12,1.35,.82,.95,'#205947'],[.46,.25,-.08,1.55,.9,1.05,'#28664f'],[.05,.9,.1,1.08,.72,.84,'#33765b'],
  [1.05,-.2,.32,.82,.58,.72,'#1c4d43']
 ]){
  const leaf=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:col,roughness:.9}));
  leaf.position.set(dx*s,dy*s,dz*s);leaf.scale.set(rx*s,ry*s,rz*s);leaf.rotation.y=(dx+dz)*.5;leaf.castShadow=true;leaf.receiveShadow=true;g.add(leaf);
 }
 world.add(g);return g;
}
for(const t of [[-19,-14,1.35],[-20,-3,1.1],[-18,12,1.55],[23,-12,1.45],[22,1,1.2],[19,14,1.65],[-14,-17,.9],[8,-17,1.05]])broadCanopy(...t)
// Continuous mountain volumes sit behind the canopy. Their beveled silhouettes
// and broken strata keep the far view reading as a valley instead of a row of
// floating low-poly blocks. They are scenic only and never affect traversal.
const ridgeBackMat=new THREE.MeshStandardMaterial({color:'#294f59',roughness:.98,metalness:.01,emissive:'#102c34',emissiveIntensity:.12,flatShading:false});
const ridgeMidMat=new THREE.MeshStandardMaterial({color:'#3e686c',roughness:.96,metalness:.01,emissive:'#173b3f',emissiveIntensity:.09,flatShading:false});
function distantRidge(points,z,depth,material,bevel=.24){
 const shape=new THREE.Shape();shape.moveTo(points[0][0],0);shape.lineTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1]);
 shape.lineTo(points[points.length-1][0],0);shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel*.72,curveSegments:4});
 const mesh=new THREE.Mesh(geo,material);mesh.position.set(0,.02,z);mesh.castShadow=false;mesh.receiveShadow=false;world.add(mesh);return mesh;
}
distantRidge([[-35,0],[-35,4.2],[-30,5.4],[-26,4.9],[-22,7.1],[-17,5.9],[-12,8.2],[-7,6.8],[-2,9.6],[3,8.0],[8,9.2],[13,7.2],[18,8.7],[23,6.5],[28,7.9],[33,5.7],[39,6.4],[44,4.5],[48,0]],-27,4.8,ridgeBackMat,.3);
distantRidge([[-31,0],[-31,3.2],[-26,4.1],[-21,3.6],[-16,5.4],[-11,4.6],[-6,6.2],[-1,5.0],[4,6.0],[9,4.8],[14,5.8],[19,4.5],[24,5.4],[30,4.0],[36,4.7],[43,3.3],[47,0]],-22.3,2.6,ridgeMidMat,.2);
// Subtle triangulated faces sit on the front of each ridge. They keep the
// continuous silhouette while adding broad readable planes that shift from
// cool light on the crest to blue-green shadow at the valley floor.
function ridgeFacetSurface(points,z,depth,palette,alpha=1){
 const pos=[],cols=[],idx=[];const front=z+depth+.035;
 const cTop=new THREE.Color(palette[0]),cMid=new THREE.Color(palette[1]),cLow=new THREE.Color(palette[2]);
 const addVertex=(x,y,c)=>{pos.push(x,y,front);cols.push(c.r,c.g,c.b);return pos.length/3-1};
 for(let i=0;i<points.length-1;i++){
  const [x0,y0]=points[i],[x1,y1]=points[i+1];
  const midY=Math.max(.38,(y0+y1)*.45+.18*Math.sin(i*2.7));
  const mix=(y)=>y>5?cTop.clone().lerp(cMid,Math.min(1,(y-5)/4)):cMid.clone().lerp(cLow,Math.max(0,1-y/5));
  const a=addVertex(x0,y0,mix(y0)),b=addVertex(x1,y1,mix(y1)),c=addVertex(x1,midY,mix(midY)),d=addVertex(x0,midY,mix(midY));
  idx.push(a,b,c,a,c,d);
  const e=addVertex(x0,midY,mix(midY).multiplyScalar(.92)),f=addVertex(x1,midY,mix(midY).multiplyScalar(.92));
  const g=addVertex((x0+x1)*.5,.08,mix(.08).multiplyScalar(.82));
  idx.push(e,f,g,e,g,d);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.setIndex(idx);geo.computeVertexNormals();
 const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,transparent:alpha<1,opacity:alpha,flatShading:false}));mesh.castShadow=false;mesh.receiveShadow=false;world.add(mesh);return mesh;
}
ridgeFacetSurface([[-35,0],[-35,4.2],[-30,5.4],[-26,4.9],[-22,7.1],[-17,5.9],[-12,8.2],[-7,6.8],[-2,9.6],[3,8.0],[8,9.2],[13,7.2],[18,8.7],[23,6.5],[28,7.9],[33,5.7],[39,6.4],[44,4.5],[48,0]],-27,4.8,['#5b8790','#3e6873','#203f4a'],.52);
ridgeFacetSurface([[-31,0],[-31,3.2],[-26,4.1],[-21,3.6],[-16,5.4],[-11,4.6],[-6,6.2],[-1,5.0],[4,6.0],[9,4.8],[14,5.8],[19,4.5],[24,5.4],[30,4.0],[36,4.7],[43,3.3],[47,0]],-22.3,2.6,['#7da29b','#557d7d','#294f5b'],.46);
// Thin, irregular strata follow the mountain faces and catch the cool rim
// light, giving the far silhouettes surface depth without noisy detail.
const ridgeStrataMat=new THREE.MeshStandardMaterial({color:'#5c8580',roughness:1,transparent:true,opacity:.34,emissive:'#204b4a',emissiveIntensity:.08});
for(const [yy,zz,scale] of [[4.15,-26.72,1],[5.7,-26.58,1.06],[3.45,-21.98,.86]]){
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-31,yy,zz),new THREE.Vector3(-19,yy+.55,zz-.04),new THREE.Vector3(-7,yy-.25,zz+.02),new THREE.Vector3(5,yy+.7,zz-.06),new THREE.Vector3(18,yy-.2,zz+.03),new THREE.Vector3(33,yy+.4,zz-.02)]);
 const ridgeLine=new THREE.Mesh(new THREE.TubeGeometry(curve,28,.045*scale,5,false),ridgeStrataMat);ridgeLine.castShadow=false;ridgeLine.receiveShadow=false;world.add(ridgeLine);
}
function rockCluster(x,z,s=1){
 const g=new THREE.Group();g.position.set(x,.03,z);
 for(const [dx,dz,sc,rot] of [[0,0,1,.2],[-.72,.18,.66,1.1],[.62,.24,.56,2.3],[.12,-.62,.44,.4]]){
   const r=new THREE.Mesh(new THREE.IcosahedronGeometry(.72*s*sc,1),new THREE.MeshStandardMaterial({color:sc>.8?'#53655d':'#64796c',roughness:.98}));
   r.position.set(dx*s,.38*s*sc,dz*s);r.rotation.set(rot,.4+rot,.1);r.scale.y=.68;r.castShadow=true;r.receiveShadow=true;g.add(r);
   if(sc>.8){const cap=new THREE.Mesh(new THREE.IcosahedronGeometry(.62*s,1),mossMat());cap.scale.set(1,.12,.78);cap.position.set(dx*s,.82*s,dz*s+.02);cap.rotation.y=.3;g.add(cap)}
 }
 world.add(g);return g
}
for(const r of [[-5,-14,1.2],[-2,-10,.85],[2,-7,1.1],[7,-4,.95],[12,7,1.15],[14,7.8,.7],[-13,4,1.0]])rockCluster(...r)
// A few soft foreground strata break the hard silhouette of the nearest rocks
// while preserving their existing positions and collision footprint.
const shelfMat=new THREE.MeshStandardMaterial({color:'#71877a',roughness:.98,emissive:'#1d332c',emissiveIntensity:.06});
for(const [x,y,z,sx,sy,sz,rot] of [[-12,2.1,-16.1,3.2,.16,1.1,-.12],[-8.4,2.85,-14.1,2.5,.14,.82,.18],[-4.4,2.2,-12.2,2.1,.12,.7,-.22]]){
 const shelf=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,7,1),shelfMat);shelf.position.set(x,y,z);shelf.scale.set(sx,sy,sz);shelf.rotation.y=rot;shelf.rotation.z=(rot*.6);shelf.castShadow=true;shelf.receiveShadow=true;world.add(shelf);
 const cap=new THREE.Mesh(new THREE.CylinderGeometry(1.02,1.02,1,7,1),new THREE.MeshStandardMaterial({color:'#819b73',roughness:1,transparent:true,opacity:.82}));cap.position.set(x,y+sy*.8,z-.02);cap.scale.set(sx*.96,.055,sz*.94);cap.rotation.y=rot+.16;world.add(cap);
}
// Longitudinal bark ridges make the hero roots feel grown and weathered rather
// than machined tubes. The ridges follow the same curve and remain decorative.
const barkRidgeMat=new THREE.MeshStandardMaterial({color:'#2d4939',roughness:.98,emissive:'#10241a',emissiveIntensity:.1});
const barkHighlightMat=new THREE.MeshStandardMaterial({color:'#89a875',roughness:.94,emissive:'#21452d',emissiveIntensity:.1});
// A restrained moss texture is shared by the hero roots. Bump detail stays
// shallow so the bark reads as stylised low-poly art instead of visual noise.
const rootBarkTexture=new THREE.TextureLoader().load('./assets/moss.webp');
rootBarkTexture.wrapS=rootBarkTexture.wrapT=THREE.RepeatWrapping;rootBarkTexture.repeat.set(3.2,1.1);rootBarkTexture.anisotropy=4;
const rootBarkMat=()=>new THREE.MeshStandardMaterial({color:'#667258',map:rootBarkTexture,bumpMap:rootBarkTexture,bumpScale:.075,roughness:.94,emissive:'#1b3023',emissiveIntensity:.14});
function barkRidges(curve,radius){
 const samples=18;
 for(const [phase,matr,thick] of [[0,barkRidgeMat,.028],[2.1,barkRidgeMat,.023],[4.2,barkHighlightMat,.022]]){
  const pts=[];
  for(let i=0;i<=samples;i++){
   const t=i/samples,p=curve.getPointAt(t);
   const wobble=Math.sin(t*9+phase)*.06;
   pts.push(new THREE.Vector3(p.x+Math.cos(phase)*radius*.72+wobble,p.y+Math.sin(phase)*radius*.42,p.z+Math.sin(phase+1.1)*radius*.72));
  }
  const ridge=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),22,thick,5,false),matr);ridge.castShadow=true;world.add(ridge);
 }
}
function rootBridge(){
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-1,2,-16),new THREE.Vector3(2,6,-15),new THREE.Vector3(7,8,-13),new THREE.Vector3(12,6,-10),new THREE.Vector3(16,3,-8)]);
 const root=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.72,9,false),rootBarkMat());root.castShadow=true;root.receiveShadow=true;world.add(root);
 const moss=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.14,5,false),new THREE.MeshStandardMaterial({color:'#9ab980',roughness:.92,emissive:'#2b5734',emissiveIntensity:.14}));moss.position.y=.18;moss.castShadow=true;world.add(moss);
 barkRidges(curve,.72);
 for(const [t,side] of [[.18,-1],[.42,1],[.68,-1]]){const p=curve.getPointAt(t);const branch=new THREE.Mesh(new THREE.CylinderGeometry(.1,.24,3.4,6),barkMat());branch.position.copy(p);branch.rotation.z=side*.65;branch.rotation.x=.3;branch.castShadow=true;world.add(branch)}
}
rootBridge()
// A second, softer root arc frames the upper-right destination like the
// illustrated reference image.  The moss cap catches the warm key light and
// gives the ruin a clear visual endpoint before the player reaches it.
function canopyRootArc(){
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(4,6.8,-18),new THREE.Vector3(8,9.8,-14),new THREE.Vector3(14,10.8,-9),new THREE.Vector3(20,8.9,-6),new THREE.Vector3(24,6.2,-4)]);
 const root=new THREE.Mesh(new THREE.TubeGeometry(curve,36,1.05,10,false),rootBarkMat());root.castShadow=true;root.receiveShadow=true;world.add(root);
 const moss=new THREE.Mesh(new THREE.TubeGeometry(curve,36,.18,6,false),new THREE.MeshStandardMaterial({color:'#9fba82',roughness:.92,transparent:true,opacity:.92,emissive:'#2b5734',emissiveIntensity:.14}));moss.position.y=.14;moss.castShadow=true;world.add(moss);
 barkRidges(curve,1.05);
}
canopyRootArc()
function groundPatch(x,z,rx,rz,color,opacity=.42){const m=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.012,z);m.scale.set(rx,rz,1);world.add(m);return m}
for(const p of [[-1,2,8,5,'#294d47',.28],[7,6,5,3,'#31574d',.25],[-4,-13,5,3,'#1d4b4e',.22],[17,3,6,4,'#29463f',.2]])groundPatch(...p)
function waterSheet(x,z,rx,rz){const m=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshStandardMaterial({color:'#2d9aa1',roughness:.18,metalness:.08,transparent:true,opacity:.38,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.045,z);m.scale.set(rx,rz,1);world.add(m);return m}
waterSheet(-8,-10,2.6,11);waterSheet(-5,-5.5,2.4,2.1);waterSheet(.8,-5.2,2.2,1.2)
function ruinMasonry(){
 const stoneMat=new THREE.MeshStandardMaterial({color:'#64766e',roughness:.98});
 for(const side of [15.85,20.15]) for(let row=0;row<3;row++) for(let i=0;i<3;i++){
   const s=new THREE.Mesh(new THREE.IcosahedronGeometry(.62,1),stoneMat);s.scale.set(.9,.72,.55);s.position.set(side+(i-1)*.46,1.0+row*1.25,-.65+(i%2)*.05);s.rotation.set(.1*i,.4+row,.2);s.castShadow=true;world.add(s)
 }
 const arch=new THREE.Mesh(new THREE.TorusGeometry(2.15,.18,7,28,Math.PI),new THREE.MeshStandardMaterial({color:'#536860',roughness:.95}));arch.rotation.set(Math.PI/2,0,Math.PI);arch.position.set(18,3.45,3.98);arch.castShadow=true;world.add(arch)
 const rune=new THREE.Mesh(new THREE.TorusGeometry(1.1,.06,6,24),new THREE.MeshStandardMaterial({color:'#74d9d1',emissive:'#2b9d9b',emissiveIntensity:.8,roughness:.45}));rune.rotation.x=Math.PI/2;rune.position.set(18,2.55,3.86);world.add(rune)
}
ruinMasonry()
// A loose ring of distant trunks gives the clearing a framed, illustrated
// silhouette.  They sit outside the walkable pocket so the focal route stays
// readable while the scene gains a stronger sense of depth.
for(const t of [
  [-23,-16,1.55],[-20,-9,1.2],[-22,0,1.45],[-21,10,1.3],[-17,17,1.65],
  [22,-15,1.5],[20,-7,1.2],[22,2,1.6],[21,11,1.35],[17,17,1.7],
  [-12,-18,1.25],[1,-18,1.55],[11,-18,1.3]
]) tree(...t)
function beacon(x,z,color,label,id){const g=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(1.15,.85,.35,8),mat('#1c3435'));g.add(base);const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.5,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.72,roughness:.55}));orb.position.y=1.05;g.add(orb);g.position.set(x,.2,z);g.userData={id,label};world.add(g);interactables.push(g);return g}
// ground, river, cliffs, cave, ruins. The stone palette stays cool and
// moss-muted, leaving warm light for the campfire and the rescue focus.
box(0,-.35,0,54,.7,46,'#456f68');
// A shallow triangulated skin breaks the giant collision slab into painterly
// patches. It follows the same footprint, so it changes only the silhouette
// and material read, never traversal or battle height rules.
function forestFloorSkin(){
 const cols=18,rows=14,w=53.2,d=45.2;
 const pos=[],colors=[],indices=[];
 const palette=['#4c766a','#537e6d','#5b846f','#456e65','#638b72'];
 for(let z=0;z<=rows;z++) for(let x=0;x<=cols;x++){
  const px=-w/2+w*x/cols, pz=-d/2+d*z/rows;
  const n=Math.sin(x*1.7+z*.9)*.018+Math.cos(z*1.3-x*.4)*.014;
  pos.push(px,.038+n,pz);
  const c=new THREE.Color(palette[(x*7+z*11)%palette.length]);
  colors.push(c.r,c.g,c.b);
 }
 for(let z=0;z<rows;z++) for(let x=0;x<cols;x++){
  const i=z*(cols+1)+x,j=i+cols+1;
  indices.push(i,j,i+1,j,j+1,i+1);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:.01});
 const mesh=new THREE.Mesh(g,m);mesh.name='ForestFloorSkin';mesh.receiveShadow=true;world.add(mesh);return mesh;
}
forestFloorSkin();
box(-8,-.28,0,7,.15,42,'#1e5052');box(-8,.01,0,5,.12,42,'#2c7f8a');
for(let i=0;i<4;i++){box(11+i*1.8,1.2,-13+i*1.8,2.7,2.4,5,'#536864');box(12+i*1.8,3.4,-12.4+i*1.8,2.8,1.2,4.5,'#718179')}
// Break the straight cliff profile with offset ledges and slumped mossy slabs.
// They sit over the existing collision-safe silhouettes and make the river
// bank read as carved terrain from the elevated camera.
function cliffSlab(x,y,z,sx,sy,sz,rot=0){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;
 const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#536b65',roughness:.98}));stone.scale.set(sx,sy,sz);stone.rotation.set(.06,rot*.7,-.08);stone.castShadow=true;stone.receiveShadow=true;g.add(stone);
 const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(1.01,1),new THREE.MeshStandardMaterial({color:'#6d956f',roughness:1,transparent:true,opacity:.7}));moss.scale.set(sx*.98,sy*.14,sz*.92);moss.position.y=sy*.72;moss.rotation.y=.4;g.add(moss);
 world.add(g);return g
}
cliffSlab(-11.15,1.1,-16.8,2.5,.72,1.45,-.18);cliffSlab(-10.2,2.55,-14.8,1.9,.58,1.12,.24);cliffSlab(-6.1,1.05,-14.3,2.2,.62,1.2,.08);cliffSlab(-5.2,2.3,-12.5,1.5,.5,.92,-.3);
// Ruins read as old, damp stone rather than clean brown blocks.
for(let i=0;i<4;i++){box(17,1.6,-1+i*3,2,3.2,1.3,'#5d6b64');box(19,1.6,-1+i*3,2,3.2,1.3,'#53635f')}box(18,1.2,4,4,2.4,1.6,'#556760');box(18,3.2,-4,4,1.5,1.4,'#455955');
// Damp vertical streaks and climbing roots break the clean masonry rhythm.
function ruinCrack(x,y,z,h,rot=0){
 const crack=new THREE.Mesh(new THREE.PlaneGeometry(.065,h),new THREE.MeshBasicMaterial({color:'#243f3d',transparent:true,opacity:.52,depthWrite:false,side:THREE.DoubleSide}));
 crack.position.set(x,y,z);crack.rotation.y=rot;crack.rotation.z=.08;world.add(crack);return crack;
}
for(const c of [[16.15,2.1,-.68,1.8,.02],[18.02,2.35,-.69,2.25,-.04],[19.82,1.72,-.68,1.3,.03],[17.2,1.4,4.73,1.25,0],[19.25,1.7,4.73,.95,0]])ruinCrack(...c);
function ruinRoot(x,z,scale=1){
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,.18,z),new THREE.Vector3(x+.22*scale,.9,z+.03),new THREE.Vector3(x-.08*scale,1.9,z+.02),new THREE.Vector3(x+.3*scale,3.1,z+.01)]);
 const root=new THREE.Mesh(new THREE.TubeGeometry(curve,14,.075*scale,5,false),new THREE.MeshStandardMaterial({color:'#385343',roughness:.98}));root.castShadow=true;world.add(root);
 const tip=new THREE.Mesh(new THREE.ConeGeometry(.18*scale,.62*scale,5),new THREE.MeshStandardMaterial({color:'#6d956f',roughness:.96}));tip.position.set(x+.3*scale,3.18,z+.01);tip.rotation.z=-.3;world.add(tip);
}
for(const r of [[15.45,-.66,.9],[18.35,-.67,1.1],[20.45,-.66,.82],[16.6,4.71,.75],[19.7,4.71,.8]])ruinRoot(...r);
// The base ruin uses collision-safe blocks for the play space.  Irregular
// rubble, slumped caps and moss seams sit on top of that footprint so the
// landmark reads as a weathered structure instead of a row of boxes.
function ruinRubble(x,y,z,s=1,rot=0){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;
 const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#657a70',roughness:.96}));
 stone.scale.set(.72*s,.48*s,.38*s);stone.rotation.set(.08,rot*.7,-.12);stone.castShadow=true;stone.receiveShadow=true;g.add(stone);
 const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(1.01,1),new THREE.MeshStandardMaterial({color:'#829565',roughness:1,transparent:true,opacity:.78}));
 moss.scale.set(.68*s,.07*s,.34*s);moss.position.y=.42*s;moss.rotation.y=.3;g.add(moss);
 world.add(g);return g
}
for(const r of [[14.8,1.0,2.1,.8,-.24],[15.6,2.25,2.2,.62,.18],[20.8,1.05,2.3,.72,.3],[21.4,2.45,2.25,.58,-.2],[17.2,4.15,-.55,.75,.12],[19.1,4.35,-.5,.62,-.18]])ruinRubble(...r);
function mossSeam(x,y,z,w,h,rot=0){
 const seam=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:'#829565',transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}));
 seam.position.set(x,y,z);seam.rotation.set(0,rot,0);world.add(seam);return seam
}
for(const s of [[16.05,2.1,.31,.75,1.6,.02],[20.05,2.5,.32,.6,1.8,-.03],[17.2,1.1,4.71,1.1,.22,0],[19.3,1.6,4.72,.9,.18,0]])mossSeam(...s);
// A few readable landmarks from the art sheet. They are decorative only, so
// they do not change collision or route logic.
function stoneMoss(x,y,z,sx,sy,sz){const m=box(x,y,z,sx,sy,sz,'#60746c');const moss=box(x-.03,y+sy*.52,z+.02,sx*.78,.08,sz*.82,'#6f8d67');moss.rotation.y=.08;return m}
function rootArch(x,z,scale=1){
 const root=mat('#3b4e43');
 const left=new THREE.Mesh(new THREE.CylinderGeometry(.48*scale,.72*scale,7.2*scale,8),root);left.position.set(x-3.2*scale,3.5*scale,z);left.rotation.z=-.34;left.castShadow=true;world.add(left)
 const right=new THREE.Mesh(new THREE.CylinderGeometry(.44*scale,.68*scale,7.2*scale,8),root);right.position.set(x+3.2*scale,3.5*scale,z-.2);right.rotation.z=.34;right.castShadow=true;world.add(right)
 const crown=new THREE.Mesh(new THREE.CylinderGeometry(.52*scale,.68*scale,7.1*scale,8),root);crown.position.set(x,6.0*scale,z);crown.rotation.z=Math.PI/2;crown.castShadow=true;world.add(crown)
 const moss=new THREE.Mesh(new THREE.TorusGeometry(2.9*scale,.09*scale,5,18,Math.PI),mat('#6f8f67'));moss.rotation.set(Math.PI/2,0,0);moss.position.set(x,5.95*scale,z+.02);world.add(moss)
}
rootArch(3,-16,1.15)
stoneMoss(15,1.25,5,2.8,2.5,1.2);stoneMoss(20,1.25,5,2.8,2.5,1.2)
// Distant waterfall and shallow spray give the river a strong visual source.
const waterfallShape=new THREE.Shape();waterfallShape.moveTo(-2.2,0);waterfallShape.quadraticCurveTo(-1.7,.7,-1.95,1.8);waterfallShape.quadraticCurveTo(-1.55,3.1,-1.78,4.6);waterfallShape.lineTo(-1.46,7.2);waterfallShape.lineTo(-.58,7.2);waterfallShape.quadraticCurveTo(-.72,5.6,-.35,4.25);waterfallShape.quadraticCurveTo(-.05,2.8,-.28,1.35);waterfallShape.quadraticCurveTo(.05,.6,.2,0);waterfallShape.lineTo(2.35,0);waterfallShape.quadraticCurveTo(1.92,.7,2.08,1.65);waterfallShape.quadraticCurveTo(1.72,3.4,1.9,4.9);waterfallShape.lineTo(1.55,7.2);waterfallShape.lineTo(.55,7.2);waterfallShape.quadraticCurveTo(.68,5.4,.35,4.2);waterfallShape.quadraticCurveTo(.12,2.85,.2,1.65);waterfallShape.quadraticCurveTo(.26,.62,.45,0);waterfallShape.closePath();
const falls=new THREE.Mesh(new THREE.ShapeGeometry(waterfallShape,14),new THREE.MeshStandardMaterial({color:'#65bcc0',emissive:'#1a5d62',emissiveIntensity:.08,transparent:true,opacity:.56,roughness:.3,side:THREE.DoubleSide}));falls.position.set(-8,0,-19);world.add(falls)
const fallsFoam=new THREE.Mesh(new THREE.CylinderGeometry(2.1,.85,.12,20),new THREE.MeshStandardMaterial({color:'#b7eee0',transparent:true,opacity:.6,roughness:.25}));fallsFoam.position.set(-8,.09,-15.5);world.add(fallsFoam)
for(const [dx,dy,s] of [[-1.35,2.1,.7],[-.55,1.35,.95],[.45,2.45,.62],[1.28,1.55,.82]]){
 const foam=new THREE.Mesh(new THREE.CylinderGeometry(.08,.12,s,7),new THREE.MeshBasicMaterial({color:'#d9fff4',transparent:true,opacity:.34,depthWrite:false}));
 foam.position.set(-8+dx,dy,-18.62);foam.rotation.z=(dx*.08);world.add(foam);
}
const waterfallFill=new THREE.PointLight('#73dbd6',.48,13,2);waterfallFill.position.set(-8,3.5,-16.5);scene.add(waterfallFill);
// The fall now has a readable source. A shallow rock lip, an upstream ribbon
// and a broken foam edge connect the curtain to the river instead of leaving
// it suspended against the distant bank.
const fallSourceRock=new THREE.Mesh(new THREE.DodecahedronGeometry(1,2),new THREE.MeshStandardMaterial({color:'#4d7068',roughness:.97,emissive:'#173a38',emissiveIntensity:.08}));
fallSourceRock.position.set(-8,7.18,-19.08);fallSourceRock.scale.set(3.1,.38,1.1);fallSourceRock.rotation.set(.08,.22,-.04);fallSourceRock.castShadow=true;fallSourceRock.receiveShadow=true;world.add(fallSourceRock);
const fallSourceMoss=new THREE.Mesh(new THREE.TorusGeometry(1.55,.12,7,24,Math.PI*1.15),new THREE.MeshStandardMaterial({color:'#8ca978',roughness:.92,emissive:'#234b2e',emissiveIntensity:.12}));
fallSourceMoss.rotation.set(Math.PI/2,0,0);fallSourceMoss.position.set(-8,7.42,-19.02);fallSourceMoss.scale.set(1.65,.52,1);world.add(fallSourceMoss);
const fallSourceStream=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-8.05,8.05,-19.12),new THREE.Vector3(-8.02,7.65,-19.08),new THREE.Vector3(-8.0,7.18,-19.02)]),14,.22,7,false),new THREE.MeshPhysicalMaterial({color:'#9ce8e2',emissive:'#286c70',emissiveIntensity:.18,roughness:.16,transparent:true,opacity:.7,depthWrite:false,clearcoat:.4}));world.add(fallSourceStream);
const fallSourceFoam=[];
for(let i=0;i<14;i++){
 const foam=new THREE.Mesh(new THREE.SphereGeometry(.045+Math.random()*.055,7,5),new THREE.MeshBasicMaterial({color:'#e3fff4',transparent:true,opacity:.48,depthWrite:false}));
 foam.position.set(-9.25+Math.random()*2.5,7.3+Math.random()*.16,-19.03+Math.random()*.25);foam.userData={phase:Math.random()*6.28,base:foam.position.clone()};world.add(foam);fallSourceFoam.push(foam);
}
const waterfallMistCount=30,waterfallMistPositions=new Float32Array(waterfallMistCount*3),waterfallMistPhases=[];
for(let i=0;i<waterfallMistCount;i++){waterfallMistPositions[i*3]=-8+(Math.random()-.5)*4.2;waterfallMistPositions[i*3+1]=.18+Math.random()*2.5;waterfallMistPositions[i*3+2]=-18.7+Math.random()*.72;waterfallMistPhases.push(Math.random()*6.28)}
const waterfallMistGeometry=new THREE.BufferGeometry();waterfallMistGeometry.setAttribute('position',new THREE.BufferAttribute(waterfallMistPositions,3));
const waterfallMistMaterial=new THREE.PointsMaterial({color:'#d8fff3',size:.12,transparent:true,opacity:.28,depthWrite:false,sizeAttenuation:true});
const waterfallMistParticles=new THREE.Points(waterfallMistGeometry,waterfallMistMaterial);world.add(waterfallMistParticles);
// The concept frame reads as a layered water source instead of a single
// rectangle.  Several curved ribbons and a pale spray veil give the falls a
// hand-painted silhouette while remaining cheap enough for browser play.
const waterfallRibbons=[];
const waterfallChannels=[];
function waterfallRibbon(x,z,w,h,phase=0){
 const shape=new THREE.Shape();shape.moveTo(-w*.5,0);shape.quadraticCurveTo(-w*.2,h*.08,-w*.34,h*.34);shape.quadraticCurveTo(-w*.08,h*.58,-w*.18,h);shape.lineTo(w*.2,h);shape.quadraticCurveTo(w*.08,h*.62,w*.32,h*.34);shape.quadraticCurveTo(w*.42,h*.08,w*.5,0);shape.closePath();
 const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape,12),new THREE.MeshStandardMaterial({color:'#8bd9d6',emissive:'#255d61',emissiveIntensity:.16,transparent:true,opacity:.27,roughness:.18,side:THREE.DoubleSide,depthWrite:false}));
 mesh.position.set(x,.1,z);mesh.rotation.y=Math.PI;mesh.userData={phase,baseX:x};world.add(mesh);waterfallRibbons.push(mesh);return mesh;
}
waterfallRibbon(-9.25,-18.7,1.45,6.5,.2);waterfallRibbon(-8.15,-18.65,1.9,7.3,1.4);waterfallRibbon(-7.05,-18.6,1.3,5.8,2.8);
// Volumetric channels sit in front of the translucent silhouettes. Their
// changing radius and offset read as separate curtains when the camera orbits,
// while the ribbons keep the painterly PDF-style edge light.
const channelMat=new THREE.MeshPhysicalMaterial({color:'#83d9d6',emissive:'#1f6268',emissiveIntensity:.18,roughness:.2,metalness:.03,transparent:true,opacity:.42,depthWrite:false,clearcoat:.25,side:THREE.DoubleSide});
for(const [x,w,h,phase] of [[-9.45,.16,6.2,.2],[-8.78,.22,7.0,1.3],[-8.14,.28,7.25,2.4],[-7.48,.18,6.1,3.1],[-6.86,.13,5.45,4.2]]){
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,.24,-18.58),new THREE.Vector3(x+Math.sin(phase)*.12,h*.34,-18.64),new THREE.Vector3(x+Math.cos(phase)*.1,h*.72,-18.72),new THREE.Vector3(x+Math.sin(phase+1)*.08,h,-18.68)]);
 const channel=new THREE.Mesh(new THREE.TubeGeometry(curve,22,w,7,false),channelMat);channel.userData={phase,baseX:x,baseY:.24};channel.castShadow=false;world.add(channel);waterfallChannels.push(channel);
 for(let j=0;j<3;j++){
  const drop=new THREE.Mesh(new THREE.SphereGeometry(.055+.025*(j%2),7,5),new THREE.MeshBasicMaterial({color:'#d9fff4',transparent:true,opacity:.6,depthWrite:false}));
  drop.position.set(x+(j-1)*w*1.7,.65+j*h*.24,-18.72);drop.userData={phase:phase+j*1.7,baseX:drop.position.x,baseY:drop.position.y};world.add(drop);waterfallChannels.push(drop);
 }
}
const sprayVeil=new THREE.Mesh(new THREE.PlaneGeometry(8.2,3.8),new THREE.MeshBasicMaterial({color:'#d4fff2',transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide}));sprayVeil.position.set(-8,2.1,-16.8);sprayVeil.rotation.y=Math.PI;world.add(sprayVeil);
// Layered water and mist catch the cool forest light. These are deliberately
// low-poly shapes, but their overlapping transparent edges create a richer
// sense of depth than a single flat river plane.
const scenicRipples=[];
function waterRipple(x,z,rx,rz,phase=0){
 const ring=new THREE.Mesh(new THREE.RingGeometry(.45,.52,32),new THREE.MeshBasicMaterial({color:'#a9f0e6',transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));
 ring.rotation.x=-Math.PI/2;ring.position.set(x,.035,z);ring.scale.set(rx,rz,1);ring.userData={phase,rx,rz};world.add(ring);scenicRipples.push(ring);return ring
}
for(const r of [[-8,-13.8,2.1,1.2,0],[-8,-11.9,1.35,.72,1.8],[-8,-9.6,1.05,.6,3.2],[-5.9,-6.2,1.1,.55,.7],[.2,-5.2,1.3,.6,2.2]])waterRipple(...r)
// Tiny moving highlights make the river read as a living surface when the
// camera is rotated. They are sparse enough to keep tactical tiles legible.
const waterSparkleCount=34,waterSparklePositions=new Float32Array(waterSparkleCount*3),waterSparklePhases=[];
for(let i=0;i<waterSparkleCount;i++){
  const branch=i%3;
  waterSparklePositions[i*3]=-8+(branch===0?(-1.1+Math.random()*2.2):branch===1?(1.2+Math.random()*2.3):(-2.1+Math.random()*1.5));
  waterSparklePositions[i*3+1]=.12+Math.random()*.06;
  waterSparklePositions[i*3+2]=-15+Math.random()*19;
  waterSparklePhases.push(Math.random()*Math.PI*2);
}
const waterSparkleGeometry=new THREE.BufferGeometry();waterSparkleGeometry.setAttribute('position',new THREE.BufferAttribute(waterSparklePositions,3));
const waterSparkleMaterial=new THREE.PointsMaterial({color:'#e5fff4',size:.11,transparent:true,opacity:.2,depthWrite:false,sizeAttenuation:true});
const waterSparkles=new THREE.Points(waterSparkleGeometry,waterSparkleMaterial);waterSparkles.name='RiverSparkles';world.add(waterSparkles);
const mist=new THREE.Mesh(new THREE.PlaneGeometry(12,4.6),new THREE.MeshBasicMaterial({color:'#b8ece3',transparent:true,opacity:.07,depthWrite:false,side:THREE.DoubleSide}));mist.position.set(-8,2.1,-14.5);mist.rotation.x=-Math.PI/2;world.add(mist)
// Reeds break up the river edge and catch the amber/cyan palette from the
// art direction. Their small lean angles make the waterline feel inhabited
// without turning them into collision geometry.
function reedCluster(x,z,s=1,lean=0){
 const g=new THREE.Group();g.position.set(x,.02,z);g.rotation.y=lean;
 for(let i=0;i<5;i++){
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025*s,.045*s,1.05*s,5),mat(i%2?'#829565':'#527d61'));
  stem.position.set((i-2)*.13*s,.52*s,(i%2-.5)*.1*s);stem.rotation.z=(i-2)*.1;g.add(stem)
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.065*s,.22*s,5),mat('#d69a41'));
  tip.position.set((i-2)*.13*s,1.08*s,(i%2-.5)*.1*s);g.add(tip)
 }
 world.add(g);return g
}
for(const r of [[-10.5,-15.2,.9,-.18],[-10.1,-10.8,.7,.12],[-7.1,-7.1,.82,-.08],[-4.8,-5.5,.72,.18],[-1.5,-5.4,.64,-.16]])reedCluster(...r)
const scenicLights=[];
// A few warm markers around the ruin create the cool/warm focal contrast from
// the art direction while keeping the actual interaction world-led.  They are
// intentionally small, low-poly props rather than UI beacons.
const ruinLanterns=[];
function ruinLantern(x,z,phase=0){
 const g=new THREE.Group();g.position.set(x,.05,z);
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.055,.08,1.2,6),mat('#3d4b43'));post.position.y=.6;post.castShadow=true;g.add(post);
 const cap=new THREE.Mesh(new THREE.ConeGeometry(.18,.16,6),mat('#53685c'));cap.position.y=1.22;g.add(cap);
 const glow=new THREE.Mesh(new THREE.IcosahedronGeometry(.105,1),new THREE.MeshStandardMaterial({color:'#ffc45c',emissive:'#d88c37',emissiveIntensity:.95,roughness:.38}));glow.position.y=1.02;g.add(glow);
 const light=new THREE.PointLight('#ffc45c',.42,4.2,2);light.position.y=1.05;g.add(light);
 world.add(g);ruinLanterns.push({g,glow,light,phase});
}
ruinLantern(15.3,4.55,.2);ruinLantern(20.7,4.55,1.9);ruinLantern(18,-1.3,3.7);
function addRunePillar(x,z,rot=0){
 const g=new THREE.Group();g.position.set(x,.1,z);g.rotation.y=rot;
 const stone=new THREE.Mesh(new THREE.CylinderGeometry(.38,.55,2.8,7),mat('#536863'));stone.position.y=1.4;stone.castShadow=true;g.add(stone);
 const cap=new THREE.Mesh(new THREE.CylinderGeometry(.55,.43,.16,7),mat('#738d7a'));cap.position.y=2.82;g.add(cap);
 const rune=new THREE.Mesh(new THREE.BoxGeometry(.075,1.15,.035),new THREE.MeshStandardMaterial({color:'#73dbd6',emissive:'#73dbd6',emissiveIntensity:.3,transparent:true,opacity:.78}));rune.position.set(0,1.48,.4);g.add(rune);
 const rune2=rune.clone();rune2.rotation.z=.8;rune2.scale.set(.8,1,1);rune2.position.y=1.75;g.add(rune2);
 world.add(g);scenicLights.push({g,mat:rune.material,phase:Math.random()*6});return g
}
addRunePillar(14.2,1.7,.12);addRunePillar(21.8,1.7,-.18);addRunePillar(16.8,-3.9,.42)
// The old ruin gets a broken lintel and a readable threshold, giving the
// rescue site a strong silhouette when approached from the river.
const ruinLintel=box(18,4.5,-.05,6.8,.55,1.15,'#425955');ruinLintel.rotation.z=-.035;
for(const x of [15.2,21.1]){const cap=box(x,4.65,-.08,1.3,.24,1.3,'#71877a');cap.rotation.z=x<18?-0.08:.06}
const threshold=box(18,.12,4.82,4.4,.14,2.1,'#293f3f');threshold.material.color.offsetHSL(0,.02,-.06)
const runeGlow=new THREE.PointLight('#73dbd6',1.05,10,1.8);runeGlow.position.set(18,2.2,3.8);scene.add(runeGlow);const ruinKey=new THREE.PointLight('#e7b25f',.82,16,2);ruinKey.position.set(17,7,-.8);scene.add(ruinKey);scenicLights.push({light:runeGlow,phase:1.2},{light:ruinKey,phase:2.1})
// The rescue ruin is the visual destination. A shallow halo and three loose
// rune fragments establish a clear focal point before the player knows the
// route, echoing the PDF's warm action focus inside the cool forest palette.
const ruinHalo=new THREE.Mesh(new THREE.RingGeometry(2.3,2.42,48),new THREE.MeshBasicMaterial({color:'#73dbd6',transparent:true,opacity:.19,side:THREE.DoubleSide,depthWrite:false}));
ruinHalo.rotation.x=-Math.PI/2;ruinHalo.position.set(18,.065,3.86);world.add(ruinHalo)
const ruinHaloOuter=new THREE.Mesh(new THREE.RingGeometry(3.4,3.47,48),new THREE.MeshBasicMaterial({color:'#d69a41',transparent:true,opacity:.065,side:THREE.DoubleSide,depthWrite:false}));
ruinHaloOuter.rotation.x=-Math.PI/2;ruinHaloOuter.position.set(18,.052,3.86);world.add(ruinHaloOuter)
const ruinFragments=[];
for(const [x,y,z,s] of [[16.1,2.1,3.7,.18],[20.2,1.7,3.4,.14],[18.3,2.8,4.2,.11]]){
 const shard=new THREE.Mesh(new THREE.OctahedronGeometry(s,0),new THREE.MeshStandardMaterial({color:'#ffc45c',emissive:'#d69a41',emissiveIntensity:.75,roughness:.4}));
 shard.position.set(x,y,z);world.add(shard);ruinFragments.push({mesh:shard,phase:Math.random()*6})
}
scenicLights.push({halo:ruinHalo,phase:.4},{halo:ruinHaloOuter,phase:2.2})
// Hanging roots and fern-like wedges soften hard box edges along the path.
function fern(x,z,s=1,flip=1){const g=new THREE.Group();g.position.set(x,.02,z);for(let i=-1;i<=1;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.13*s,.9*s,5),mat(i===0?'#5e8b69':'#3c705f'));leaf.position.set(i*.18*s,.42*s,Math.abs(i)*.08);leaf.rotation.z=i*.65*flip;leaf.rotation.x=-.3;g.add(leaf)}world.add(g);return g}
for(const f of [[-3.6,-13.1,1.3,1],[-1.8,-14.2,.9,-1],[2.3,-13.6,1.1,1],[8.2,-6.9,.8,-1],[10.3,-5.8,1.2,1],[11.2,7.2,1,-1],[-2.2,7.9,.85,1]])fern(...f)
function canopyShaft(x,z,s=1){const beam=new THREE.Mesh(new THREE.ConeGeometry(.55*s,8*s,8,1,true),new THREE.MeshBasicMaterial({color:'#86cfc0',transparent:true,opacity:.028,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(x,5*s,z);beam.rotation.z=.12;world.add(beam);return beam}
for(const c of [[-8,-4,1.8],[4,-10,2.1],[10,8,1.5],[-15,3,1.6]])canopyShaft(...c)
// A restrained layer of drifting pollen gives the clearing a living canopy.
// It stays deliberately sparse so tactical silhouettes remain readable.
const moteCount=72,motePositions=new Float32Array(moteCount*3),motePhases=[];
for(let i=0;i<moteCount;i++){
  motePositions[i*3]=-24+Math.random()*48;
  motePositions[i*3+1]=1.2+Math.random()*8;
  motePositions[i*3+2]=-19+Math.random()*38;
  motePhases.push(Math.random()*Math.PI*2);
}
const moteGeometry=new THREE.BufferGeometry();moteGeometry.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
const moteMaterial=new THREE.PointsMaterial({color:'#d6f6bf',size:.11,transparent:true,opacity:.52,depthWrite:false,sizeAttenuation:true});
const motes=new THREE.Points(moteGeometry,moteMaterial);motes.name='CanopyPollen';world.add(motes);
// Fireflies sit lower than the canopy pollen and gather near the stream and
// ruin.  Their slow drift gives the clearing a living rhythm without adding a
// distracting marker over every interactable.
const fireflyCount=26,fireflyPositions=new Float32Array(fireflyCount*3),fireflyPhases=[];
for(let i=0;i<fireflyCount;i++){
  fireflyPositions[i*3]=-12+Math.random()*31;
  fireflyPositions[i*3+1]=.55+Math.random()*2.8;
  fireflyPositions[i*3+2]=-13+Math.random()*20;
  fireflyPhases.push(Math.random()*Math.PI*2);
}
const fireflyGeometry=new THREE.BufferGeometry();fireflyGeometry.setAttribute('position',new THREE.BufferAttribute(fireflyPositions,3));
const fireflyMaterial=new THREE.PointsMaterial({color:'#ffd878',size:.18,transparent:true,opacity:.72,depthWrite:false,sizeAttenuation:true});
const fireflies=new THREE.Points(fireflyGeometry,fireflyMaterial);fireflies.name='RuinFireflies';world.add(fireflies);
function flowerPatch(x,z,color,scale=1){
 const g=new THREE.Group();g.position.set(x,.02,z);
 const stemMat=mat('#527e62');
 for(let i=0;i<5;i++){
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.045,.34*scale,5),stemMat);stem.position.set((i-2)*.13*scale,.17*scale,(i%2-.5)*.16*scale);stem.rotation.z=(i-2)*.11;g.add(stem);
  const bloom=new THREE.Mesh(new THREE.IcosahedronGeometry(.12*scale,0),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.22,roughness:.62}));bloom.position.set((i-2)*.13*scale,.37*scale,(i%2-.5)*.16*scale);g.add(bloom);
 }
 world.add(g);return g
}
for(const p of [[-11,-12,'#f3c56b',1.05],[-4,-10,'#9ae6ca',.8],[9,5,'#e7a6cf',.9],[12,-1,'#f4d885',.72],[-18,7,'#9ec8f1',.85]])flowerPatch(...p)
// cave arch
for(let i=0;i<5;i++){cyl(-16+i*1.5,1.7,10,1.35,3.4,'#4b5149')}box(-13,2.7,10,7,1.5,2.6,'#4b5149');
// path stones
for(let i=0;i<10;i++)cyl(-1+i*1.4,0.05,8-i*1.25,.45,.12,'#718e79');
function campfire(){
 const g=new THREE.Group()
 g.userData={id:'camp',label:'营地'}
 world.add(g);interactables.push(g)
 const stones=new THREE.DodecahedronGeometry(.22),ash=mat('#8c8177')
 for(let i=0;i<9;i++){
  const rock=new THREE.Mesh(stones,ash)
  rock.position.set(Math.cos(i*.698)*.75,-.08,Math.sin(i*.698)*.75)
  rock.rotation.y=i;rock.castShadow=true;g.add(rock)
 }
 for(const sign of [-1,1]){
  const log=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,1.35,7),mat('#794230'))
  log.rotation.set(Math.PI/2,0,.78*sign);log.position.y=.02*sign;g.add(log)
 }
 const flame=new THREE.Group()
 for(let i=-1;i<=1;i++){
  const tip=new THREE.Mesh(new THREE.ConeGeometry(i?.26:.32,i?.82:1.25,6),new THREE.MeshBasicMaterial({color:i?'#ff7944':'#ffbb38'}))
  tip.position.set(i*.23,i?.49:.69,0);tip.rotation.z=-i*.23;flame.add(tip)
 }
 const heart=new THREE.Mesh(new THREE.ConeGeometry(.2,.65,5),new THREE.MeshBasicMaterial({color:'#fff3a0'}))
 heart.position.set(0,.43,.25);flame.add(heart);g.add(flame)
 g.userData.flame=flame
 return g
}
const legacyScenery=[...world.children]
const nodes={camp:campfire(),wild:beacon(-4,7,'#e2b66b','野生生物','wild'),river:beacon(-4,4,'#4aaeb7','河岸','river'),cave:beacon(-13,7,'#62d8cf','隐秘洞穴','cave'),ruin:beacon(14,4,'#62d8cf','遗迹入口','ruin'),cliff:beacon(-4,10,'#8fd8cf','风口崖','cliff')};

// The flagship encounter has three readable pieces of scenery that can be
// changed before or during the battle. They are physical landmarks rather
// than tutorial widgets, so a player can walk up, look, and try a companion.
function rootGate(){
 const g=new THREE.Group();g.position.set(12.4,.18,4.1);g.userData={id:'rootgate',label:'缠根石门'};
 const stone=mat('#536863');
 for(const x of [-.8,0,.8]){
  const vine=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,2.5,6),mat('#425e45'));
  vine.position.set(x,1.15,0);vine.rotation.z=(x*.22);vine.castShadow=true;g.add(vine)
 }
 const lintel=new THREE.Mesh(new THREE.BoxGeometry(2.7,.3,.55),stone);lintel.position.y=2.35;lintel.castShadow=true;g.add(lintel)
 const glow=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,6,18),new THREE.MeshBasicMaterial({color:'#73dbd6',transparent:true,opacity:.6}));glow.rotation.x=-Math.PI/2;glow.position.set(0,.05,.3);g.add(glow)
 world.add(g);interactables.push(g);return g
}
function runeDial(){
 const g=new THREE.Group();g.position.set(15.2,.15,1.55);g.userData={id:'runedial',label:'残缺符柱'};
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.23,.34,1.9,7),mat('#60746c'));stem.position.y=.95;stem.castShadow=true;g.add(stem)
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.045,6,18),new THREE.MeshStandardMaterial({color:'#73dbd6',emissive:'#73dbd6',emissiveIntensity:.45}));ring.rotation.x=Math.PI/2;ring.position.y=1.05;g.add(ring)
 const shard=new THREE.Mesh(new THREE.OctahedronGeometry(.18,0),new THREE.MeshStandardMaterial({color:'#73dbd6',emissive:'#73dbd6',emissiveIntensity:.8}));shard.position.y=1.55;g.add(shard)
 world.add(g);interactables.push(g);return g
}
function moveBoulder(){
 const g=new THREE.Group();g.position.set(8.2,.24,4.05);g.userData={id:'boulder',label:'压住裂隙的巨石'};
 const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.82,1),mat('#78685d'));rock.scale.set(1.2,.9,1);rock.castShadow=true;g.add(rock)
 const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(.68,0),mat('#829565'));moss.scale.set(1.25,.16,.72);moss.position.y=.56;g.add(moss)
 world.add(g);interactables.push(g);return g
}
// A wind-carved overlook is a real landmark in the flagship space.  It gives
// the player one more diegetic choice before the rescue fight.  The object is
// intentionally small and readable from the mossy ledge, so its affordance is
// discovered by walking up to it instead of by a tutorial card.
function overlook(){
 const g=new THREE.Group();g.position.set(9, .28, 7.0);g.userData={id:'overlook',label:'风蚀瞭望台'};
 const stone=mat('#6f8176');
 const base=new THREE.Mesh(new THREE.CylinderGeometry(.74,.92,.28,7),stone);base.castShadow=true;g.add(base);
 const shard=new THREE.Mesh(new THREE.ConeGeometry(.24,.92,6),new THREE.MeshStandardMaterial({color:'#8fb8a1',emissive:'#284d4a',emissiveIntensity:.6,roughness:.7}));
 shard.position.y=.56;shard.rotation.z=-.12;shard.castShadow=true;g.add(shard);
 for(const x of [-.42,.42]){
  const vane=new THREE.Mesh(new THREE.TorusGeometry(.22,.026,5,12),new THREE.MeshBasicMaterial({color:'#b5f4df',transparent:true,opacity:.55,depthWrite:false}));
  vane.position.set(x,.62,.05);vane.rotation.x=Math.PI/2;g.add(vane)
 }
 world.add(g);interactables.push(g);return g
}
const rootGateActor=rootGate(),runeDialActor=runeDial(),boulderActor=moveBoulder(),overlookActor=overlook();
for(const a of [rootGateActor,runeDialActor,boulderActor,overlookActor])a.visible=false

// Outer shelves are small, physical discoveries rather than map pins.  Each
// one gives the expanded basin a reason to be visited and can be solved by a
// matching partner ability.  The reward is a route flag and a little growth,
// so scouting the perimeter changes the rescue approach without replacing the
// core encounter.
function outerLandmark(x,z,kind,label,color){
 const g=new THREE.Group();g.position.set(x,.04,z);g.userData={id:'outer-landmark',outerKind:kind,label,baseLabel:label};
 const base=new THREE.Mesh(new THREE.CylinderGeometry(.72,.9,.22,8),mat('#263f3c'));base.castShadow=true;base.receiveShadow=true;g.add(base);
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,1.28,7),mat(kind==='wetland'?'#466e63':kind==='windcut'?'#597e72':'#6a6656'));stem.position.y=.72;stem.castShadow=true;g.add(stem);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.045,6,20),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.55,roughness:.36}));ring.rotation.x=Math.PI/2;ring.position.y=1.28;g.add(ring);
 const shard=new THREE.Mesh(new THREE.OctahedronGeometry(.18,0),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.82,roughness:.28}));shard.position.y=1.62;shard.castShadow=true;g.add(shard);
 // Distant shrines have silhouettes readable through the trees.
 const place=(geometry,material,y)=>{
  const m=new THREE.Mesh(geometry,material);m.position.y=y;m.castShadow=true;g.add(m);return m
 }
 if(kind==='moonwell'){
  const moon=place(new THREE.TorusGeometry(1.4,.16,12,52,4.38),ring.material,2.47)
  moon.rotation.z=.95
  const pool=place(new THREE.CylinderGeometry(1.62,1.7,.17,36),mat('#267785'),.16)
  pool.material.emissive.set('#105970')
  const rim=place(new THREE.TorusGeometry(1.66,.17,10,28),mat('#6b9084'),.23)
  rim.rotation.x=Math.PI/2
  shard.position.y=2.58;shard.scale.set(1.9,3,1.9)
 }else if(kind==='stormlens'){
  for(const side of [-1,1]){
   const wheel=place(new THREE.TorusGeometry(1.83,.082,10,60),side===1?ring.material:mat('#bc864d'),2.13)
   wheel.rotation.set(side*.63,.32,0)
  }
  shard.position.y=2.18;shard.scale.set(2.6,5.5,2.6)
  ring.scale.setScalar(2.4)
 }else if(kind==='rootarchive'){
  const bark=mat('#623a28')
  for(let i=0;i<5;i++){
   const points=Array.from({length:21},(_,j)=>{
    const t=j*Math.PI/20,a=4*t+i*1.257
    return new THREE.Vector3((1.85+.24*Math.sin(a))*Math.cos(t),(3.6+.3*Math.sin(a))*Math.sin(t),.32*Math.cos(a))
   })
   place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),50,i===0?.064:.19,8),i===0?ring.material:bark,0)
  }
  shard.scale.set(1.7,4,1.7);shard.position.y=2.1
 }else if(kind==='cairn'){
  const slate=mat('#586b72')
  for(let i=0;i<7;i++){
   const a=i*2.4,h=1.4+i*.46
   const spire=place(new THREE.CylinderGeometry(.28,.6,h,6),slate,h*.45)
   spire.position.x=2.7*Math.cos(a);spire.position.z=2.7*Math.sin(a)
   spire.rotation.z=.14*Math.cos(a)
   const crown=place(new THREE.CylinderGeometry(.31,.33,.09,6),ring.material,h*.84)
   crown.position.x=spire.position.x-.05*h*Math.cos(a);crown.position.z=spire.position.z
  }
  shard.scale.setScalar(2.5);shard.position.y=2
 }
 const halo=new THREE.Mesh(new THREE.RingGeometry(1.02,1.1,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=.025;g.add(halo);
 g.userData.halo=halo;world.add(g);interactables.push(g);return g
}
const tideMill=makeMill(THREE,world)
interactables.push(tideMill.root)
let wheelFed=false
const outerLandmarks=[
 tideMill.root,
 outerLandmark(-30,18,'wetland','西侧潮痕 · 水能让它苏醒','#63c9ff'),
 outerLandmark(43,-18,'windcut','东北风蚀台 · 风会回应回声','#b5f4df'),
 outerLandmark(-31,39,'stoneway','西南残柱 · 岩能移开封石','#c5a477'),
 outerLandmark(-270,-208,'moonwell','远端月井 · 水脉仍在呼吸','#8de8ff'),
 outerLandmark(348,-208,'stormlens','远端风暴镜 · 雷会唤醒它','#ffe272'),
 outerLandmark(366,302,'cairn','远端鸣石阵 · 岩层深处传来震动','#ffca86'),
 outerLandmark(-275,302,'rootarchive','远端根库 · 火能烧出旧路','#ff9a66')
];
outerLandmarks.forEach(a=>a.visible=false)





import {squads,encounter,formation,skillFor,waveCount,movePP,learnableMoves,moveLibrary,librarySkill,learnMove,equipMove} from './src/encounters.js'
const $=id=>document.getElementById(id)
const modal=$('modal'),canvas=renderer.domElement
const player=createRanger(THREE);player.scale.setScalar(1.12);world.add(player)
// Moonhare can join trials after the rescue, never its own rescue mission.
const six=Object.keys(creatureCatalog).slice(0,6)
const availableRosterIds=trial=>[...six,
 ...(trial&&records.seen.includes('moonhare')?['moonhare']:[]),
 ...((trial?records.seen.includes('thunderhart'):state.reserve?.thunderhart||state.creatures.some(c=>c.id==='thunderhart'))?['thunderhart']:[])]
const saveKey='wildecho.05',legacySaveKey='wildecho.04'
let records={done:{},seen:[],evolved:[],routes:[],best:0,checkpoint:null}
try{Object.assign(records,JSON.parse(localStorage.getItem(saveKey)||localStorage.getItem(legacySaveKey)||'{}'))}catch{}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(records))}catch{}}
function record(key,value){if(!records[key].includes(value))records[key].push(value);save()}
state.completedLevels=records.done
function cloneCreature(id){return freshCreature(id)}
const active=()=>state.creatures.find(c=>c.id===state.activeId)||state.creatures[0]
const bondValue=c=>Math.max(0,Math.min(5,Number(c?.bond)||0))
const bondHearts=c=>'♥'.repeat(bondValue(c))+'♡'.repeat(5-bondValue(c))
const bondLabel=c=>bondValue(c)>=4?'默契伙伴':bondValue(c)>=2?'开始信任':'刚刚相识'
const bondGift=c=>bondValue(c)>=5?'移动 +1 · 受伤 −4%':bondValue(c)>=3?'移动 +1 · 5 心减伤':'3 心解锁移动 +1'
const bonds={
 喂养:{start:3,story:'它记住了你分享的果实。',trait:'亲和 · 回合末为相邻队友回复 8 HP',bonus:{supportPower:4}},
 救助:{start:4,story:'它记住了你们一同赶走追兵的那一刻。',trait:'守护 · 相邻队友被直接攻击时减伤 8',bonus:{damageReduction:.04}},
 挑战:{start:2,story:'它承认了你在战斗中的勇气。',trait:'勇斗 · 贴身直接攻击伤害 +25%',bonus:{basicPower:4}}
}
// Recruitment records also unlock styles for players returning from earlier versions.
const unlockedStyles=id=>Object.keys(bonds).filter(m=>records.routes.includes('初遇 · '+m+' · '+creatureCatalog[id].name))
function applyBond(c,method,resonance=false){
 const b=bonds[method]
 if(!b)return c
 // A second encounter replaces only the previous temperament. Training
 // and the local habitat imprint are independent of this bonus.
 const bonuses={...c.bonuses}
 for(const [key,value] of Object.entries(c.bondBonus||{}))bonuses[key]=(bonuses[key]||0)-value
 const bondBonus={...b.bonus}
 if(resonance)bondBonus.supportPower=(bondBonus.supportPower||0)+2
 for(const [key,value] of Object.entries(bondBonus))bonuses[key]=(bonuses[key]||0)+value
 return Object.assign(c,{bond:b.start,bondMethod:method,bondStory:b.story,recruitTrait:b.trait,bonuses,bondBonus})
}
function knownMark(id){
 return habitats.find(h=>h.id===id&&records.routes.includes('花信 · '+h.mark))
}
function trialPartner(id,styles){
 const c=id==='moonhare'?rescuedMoon():applyBond(cloneCreature(id),styles[id])
 const h=knownMark(id)
 return h?imprint(c,h):c
}
function button(id,label,cls=''){return `<button class="btn ${cls}" id="${id}">${label}</button>`}
function dialog(kicker,title,body,footer=''){
 resetInput()
 $('interaction').classList.add('hidden')
 modal.innerHTML=`<div class="modal-card"><div class="level-kicker">${kicker}</div><h2>${title}</h2>${body}<div class="modal-actions">${footer}</div></div>`
 modal.classList.remove('hidden')
}
function close(){modal.classList.add('hidden');modal.innerHTML=''}
function paused(){return !modal.classList.contains('hidden')||!$('level-select').classList.contains('hidden')}
function showToast(text,gold=false){
 const t=document.createElement('div');t.className='toast'+(gold?' gold':'');t.textContent=text
 const layer=$('toast-layer');layer.replaceChildren()
 layer.appendChild(t);setTimeout(()=>t.remove(),2450)
}
let audioCtx
function sound(freq=470,end=190,length=.14){
 if(!audioCtx||audioCtx.state!=='running')return
 const o=audioCtx.createOscillator(),g=audioCtx.createGain(),now=audioCtx.currentTime
 o.type='triangle';o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(end,now+length)
 g.gain.setValueAtTime(.08,now);g.gain.exponentialRampToValueAtTime(.0001,now+length)
 o.connect(g).connect(audioCtx.destination);o.start();o.stop(now+length)
}
function unlock(){try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume()}catch{}}
window.addEventListener('pointerdown',unlock,{once:true});window.addEventListener('keydown',unlock,{once:true})
const menu=document.createElement('div');menu.id='level-select';menu.className='level-select hidden';$('app').appendChild(menu)
$('hud').insertAdjacentHTML('beforeend',button('level-menu-button','旅程','level-menu-button'))
$('level-menu-button').onclick=showLevelSelect
$('hud').insertAdjacentHTML('beforeend',button('survey','俯瞰','level-menu-button'))
$('survey').title='切换视角 (V)'
let surveying=false,hoverRoute=null,explorationYaw=-.32
function survey(on){
 surveying=on;hoverRoute=null
 $('survey').textContent=on?'跟随':'俯瞰'
 $('survey').setAttribute('aria-pressed',String(on))
}
$('survey').onclick=()=>{
 if(paused()||state.battle||fieldCast||state.glide)return
 if(!surveying)explorationYaw=controls.getAzimuthalAngle()
 survey(!surveying);frameCamera(false)
}
function showLevelSelect(){
 clearCast();resetInput()
 menu.innerHTML=`<div class="level-card"><div class="level-kicker">WILDECHO　 /　 V1.41 · 破阵冲锋</div><h1>野境回响</h1>
 <div class="modal-actions">${button('resume','返回游戏')}${records.checkpoint?button('load','续玩第 '+records.checkpoint.index+' 关','gold'):''}${button('dex','伙伴图鉴','secondary')}</div>
 <div class="level-grid"><button class="level-choice survival-choice" data-survival><span class="level-number">✧</span><span><b>回响生存挑战</b><small>自由编队 · 五波守林 · 波间强化</small></span><em>最高 ${records.best}/5 波</em></button>
 ${LEVELS.map(l=>`<button class="level-choice ${records.done[l.id]?'done':''}" data-level="${l.id}"><span class="level-number">${l.id}</span><span><b>${l.title}</b><small>${l.subtitle}</small></span><em>${records.done[l.id]?'已完成':'独立挑战'}</em></button>`).join('')}</div>
 <div class="level-foot">连续闯关继承队伍与招式。独立挑战可重新编队。</div></div>`
 menu.classList.remove('hidden');$('resume').onclick=()=>menu.classList.add('hidden')
 menu.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>startLevel(+b.dataset.level))
 menu.querySelector('[data-survival]').onclick=()=>pickTrial(squads[0].ids,showLevelSelect)
 if($('load'))$('load').onclick=()=>{const cp=records.checkpoint;state.creatures=structuredClone(cp.party);state.reserve=structuredClone(cp.reserve||{});state.stats=structuredClone(cp.stats||{kills:0,chains:0,push:0,fire:0,turns:0});state.started=Date.now();state.progression=createProgression({refreshes:cp.refreshes});state.activeId=state.creatures[0].id;state.previousRoute=cp.previousRoute||'';state.routeResonance=cp.routeResonance||null;startLevel(cp.index,true)}
 $('dex').onclick=showDex
}
function showDex(){
 menu.innerHTML=`<div class="level-card"><div class="level-kicker">FIELD NOTES　 /　 ${records.seen.length} 已结识</div><h1>伙伴图鉴</h1><div class="level-grid">
 ${Object.values(creatureCatalog).map(base=>{const owned=state.creatures.find(v=>v.id===base.id);const styles=unlockedStyles(base.id);const h=knownMark(base.id);const c=owned||state.reserve[base.id]||base;const p=getCreatureProfile(c);const moves=(c.skills||[]).map((_,i)=>{const s=skillFor(c,i);return s.name+' · '+(s.moveClass||'特殊')}).join(' · ');const evolution=owned?.evolved?`→ ${p.evolutionLabel}`:records.evolved.includes(base.id)?`→ ${p.evolutionLabel}`:'';return `<div class="level-choice">${portrait(c)}<span><b>${c.name} · ${c.explore} ${evolution}</b><small>${p.passive} · ${p.passiveLabel}</small>${h?`<small>✿ ${h.mark} · ${h.trait}</small>`:''}<small>招式　${moves}</small>${styles.length?`<small>试炼倾向　${styles.join(' · ')}　${styles.length}/3</small>`:''}${owned?`<small class="bond-line">关系　${bondHearts(c)} · ${bondLabel(c)}${c.recruitTrait?' · '+c.recruitTrait:''}</small>`:''}</span><em>${owned?'队伍中':records.seen.includes(base.id)?'已结识':'未结识'}</em></div>`}).join('')}</div><p>路线记录 · ${records.routes.join(' / ')||'尚未发现'}</p>${button('goBack','返回')}</div>`
 $('goBack').onclick=showLevelSelect
}
function pickTrial(initial,cancel){pickTeam(initial,startSurvival,cancel,true)}
function pickTeam(initial,done,cancel,trial=false){
 let ids=[...initial]
 const styles={}
 if(trial)for(const id of availableRosterIds(true)){
  const options=unlockedStyles(id)
  const last=state.creatures.find(c=>c.id===id)?.bondMethod
  if(options.length)styles[id]=options.includes(last)?last:options[0]
 }
 const paint=()=>{
 const tip=trial?'试炼从 Lv.1 开始。'+(records.seen.includes('moonhare')?'月茸保留最近一次营救获得的倾向。':'在遗迹救出月茸后即可邀请它参战。'):'换下的伙伴在本次冒险中保留成长。'
 menu.innerHTML=`<div class="level-card"><div class="level-kicker">FORMATION　 /　 ${ids.length} / 3</div><h1>选择出战伙伴</h1><p class="level-intro">点击已选伙伴可移出队伍。${tip}</p><div class="presets">${squads.map((s,i)=>button('squad'+i,s.name+'队')).join('')}</div>
 <div class="team-grid">${availableRosterIds(trial).map(id=>{const c=trial?trialPartner(id,styles):state.creatures.find(v=>v.id===id)||state.reserve[id]||creatureCatalog[id];return `<button data-member="${id}" class="upgrade-choice ${ids.includes(id)?'picked':''}"><b>${portrait(c)}${c.name} ${ids.includes(id)?'✓':''}</b><small>${c.recruitTrait||getCreatureProfile(c).passiveLabel+' · '+c.explore}</small>${c.track?`<small>${trackText(c.track)}</small>`:''}${c.mark?`<small>✿ ${c.mark} · ${c.markTrait}</small>`:''}${c.bond?`<small class="bond-line">${bondHearts(c)} · ${bondGift(c)}</small>`:''}</button>`}).join('')}</div>
 ${trial?ids.filter(id=>styles[id]).map(id=>`<div class="presets"><b>${creatureCatalog[id].name}</b>${unlockedStyles(id).map(m=>button('style-'+id+m,m,styles[id]===m?'gold':'secondary')).join('')}</div>`).join(''):''}
 <p>${squads.find(s=>s.ids.every(id=>ids.includes(id)))?.tip||'选满三只伙伴即可出发'}</p><div class="modal-actions">${button('cancelParty','返回','secondary')}${button('confirmParty','出发','gold')}</div></div>`
 menu.classList.remove('hidden')
 if(trial)for(const id of ids)for(const m of unlockedStyles(id)){
  $('style-'+id+m).onclick=()=>{styles[id]=m;paint()}
 }
 squads.forEach((s,i)=>$('squad'+i).onclick=()=>{ids=[...s.ids];paint()})
 menu.querySelectorAll('[data-member]').forEach(b=>b.onclick=()=>{const id=b.dataset.member;if(ids.includes(id))ids=ids.filter(v=>v!==id);else if(ids.length<3)ids.push(id);else{b.querySelector('small').textContent='请先点选已上阵的伙伴换下';return}paint()})
 $('cancelParty').onclick=()=>{menu.classList.add('hidden');cancel()}
 $('confirmParty').disabled=ids.length!==3
 $('confirmParty').onclick=()=>{menu.classList.add('hidden');done(ids,styles)}
 };paint()
}
function manage(done){
 pickTeam(state.creatures.map(c=>c.id),ids=>{
 for(const c of state.creatures)state.reserve[c.id]=c
 state.creatures=ids.map(id=>state.reserve[id]||cloneCreature(id));state.activeId=ids[0]
 refreshFollowerActors();updateHUD();done()
 },done)
}

function grow(xp){
 const gains=[]
 state.pendingLearns=[]
 state.growth=''
 for(const c of state.creatures){
  const result=state.progression.gainXp(c,xp)
  if(xp>0)c.bond=Math.min(5,bondValue(c)+(xp>=50?1:0))
  const ev=result.evolution
  if(ev){
   c.evolved=true;c.name=ev.name;c.evolutionId=ev.to;c.atk+=ev.stat.atk;c.maxHp+=ev.stat.hp;c.hp=c.maxHp
   gains.push(ev.description);record('evolved',c.id)
  }else if(result.levels.length)gains.push(c.name+' 升至 Lv.'+c.level)
  if(result.levels.length && learnableMoves(c,state.creatures).length)state.pendingLearns.push(c)
 }
 state.growth=gains.join('　');refreshFollowerActors();updateHUD()
}
// The flagship teaches through consequences in the shared world. Each major
// route can pay out once, so experimenting with an element is rewarded without
// turning an empty tile into an XP button.
function fieldGrowth(key,xp,verb){
 if(state.currentLevel!==5)return false
 state.fieldMilestones??=new Set()
 if(state.fieldMilestones.has(key))return false
 state.fieldMilestones.add(key)
 const before=state.creatures.map(c=>c.level)
 grow(xp)
 const leveled=state.creatures.some((c,i)=>c.level>before[i])
 if(leveled)showToast(verb+' · 伙伴升至 Lv.'+state.creatures[0].level+' · 可回忆招式',true)
 else showToast(verb+' · +'+xp+' XP',true)
 return true
}
function resolvePendingLearn(done){
 const c=state.pendingLearns.shift()
 if(!c)return done()
 const moves=learnableMoves(c,state.creatures).map(raw=>librarySkill(c,raw))
 const slots=c.skills.map((_,i)=>skillFor(c,i))
 function choose(i){
  const incoming=moves[i]
  const source=incoming.mentorId?'向'+incoming.mentorName+'学习 · 最多携带一招异系回响':incoming.moveClass==='变化'?'本系招式 · 战术移动':'本系招式 · 直接伤害 ×1.2'
  const choices=moves.map((s,n)=>button('learn'+n,s.icon+' '+s.name,n===i?'gold':'secondary')).join('')
  const replace=slots.map((s,n)=>s.id==='basic'?'':`<button class="upgrade-choice" data-learn-slot="${n}"><b>${s.icon} ${s.name}</b><small>${s.element} · ${s.moveClass} · ${s.cost} AP · ${s.desc}</small></button>`).join('')
  dialog('伙伴成长　 /　 Lv.'+c.level,c.name+' 想学一招',`<div class="presets">${portrait(c)}${choices}</div>
   <p>${source}<br>${incoming.element}系${incoming.moveClass} · ${incoming.cost} AP · 射程 ${incoming.range} 格 · ${incoming.maxPP} PP<br>${incoming.desc}</p>
   <p>用「${incoming.name}」替换哪一招？普攻保留。</p><div class="upgrade-grid">${replace}</div>`,button('skipLearn','暂不学习','secondary'))
  moves.forEach((_,n)=>$('learn'+n).onclick=()=>choose(n))
  modal.querySelectorAll('[data-learn-slot]').forEach(b=>b.onclick=()=>{
   if(!learnMove(c,state.creatures,incoming.key,Number(b.dataset.learnSlot)))return
   showToast(c.name+' 学会了 '+incoming.name,true);sound(520,980,.24);updateHUD();resolvePendingLearn(done)
  })
  $('skipLearn').onclick=()=>resolvePendingLearn(done)
 }
 choose(0)
}
function reward(reason,done){
 const openReward=()=>{
 const prog=state.progression,offers=new Map()
 let c=active()
 function paint(){
 if(!offers.has(c))offers.set(c,prog.offer(c))
 const cards=offers.get(c)
 dialog(reason,'选择一项强化',`<p>${state.growth||'先选接受强化的伙伴，每次只能拿走一张。'}</p>
 <div class="presets">${state.creatures.map((v,i)=>button('reward'+i,v.icon+v.name+' Lv.'+v.level,v===c?'gold':'secondary')).join('')}</div>
 <div class="upgrade-grid">${cards.map(u=>`<button class="upgrade-choice" data-upgrade="${u.id}"><b>${u.icon} ${u.name}</b><small>${u.description}</small></button>`).join('')}</div>`,
 button('skipUpgrade','跳过','secondary')+button('refreshUpgrade','刷新（余 '+prog.state.refreshes+'）'))
 state.creatures.forEach((v,i)=>$('reward'+i).onclick=()=>{c=v;paint()})
 $('refreshUpgrade').disabled=!prog.state.refreshes
 $('refreshUpgrade').onclick=()=>{offers.set(c,prog.refresh(c).choices);paint()}
 $('skipUpgrade').onclick=()=>{prog.skip(c);close();done()}
 modal.querySelectorAll('[data-upgrade]').forEach(b=>b.onclick=()=>{
 const r=prog.choose(c,b.dataset.upgrade);if(!r.ok)return
 state.activeId=c.id;showToast(c.name+' · '+r.upgrade.name,true);sound(360,900,.28);close();updateHUD();done()
 })
 };paint()
 }
 resolvePendingLearn(openReward)
}
function resetRun(ids){
 state.creatures=ids.map(id=>id==='moonhare'?rescuedMoon():cloneCreature(id));state.activeId=ids[0];state.reserve={};state.previousRoute=''
 state.progression=createProgression({refreshes:2});state.started=Date.now()
 state.pendingLearns=[];state.growth=''
 state.stats={kills:0,chains:0,push:0,fire:0,turns:0}
}
function enter(index,continuous=false,party=null){
 if(tacticalBattle){state.switching=true;tacticalBattle.finish(false);state.switching=false}
 close();menu.classList.add('hidden');resetInput();$('toast-layer').replaceChildren()
 clearCast(false);survey(false);useCourt(index===5);state.released=''
 const level=LEVELS[index-1]
 state.burnClock=0;state.glide=null;state.truce=false;state.infiltration='';fireSites.forEach(a=>a.visible=false)
 state.campVisits=new Set();state.currentLevel=index;state.runMode=index?'story':'survival'
 const carryResonance=continuous&&index===5?state.routeResonance:null
 state.levelProgress=0;state.won=false;state.levelPaths=new Set();state.fieldMilestones=new Set();state.hiddenReward=false;state.routeResonance=carryResonance;state.route=null;state.crossing=null
 if(!continuous)resetRun(party||level.preset)
 state.survival=index?null:{wave:0}
 explorationYaw=-.32
 const [x,z]=level?.start||[0,0];player.position.set(x,0,z);player.rotation.y=index===5?Math.PI:0
 state.elementTerrain=resetElementState()
 const f=state.elementTerrain
 stray.visible=index===5&&![...state.creatures,...Object.values(state.reserve)].some(c=>c.id==='frosthorn'&&c.bondMethod!=='初见')
 if(index!==5)for(let i=-10;i<=-6;i++)for(let j=-21;j<=21;j++)f.set(i,j,'river')
 if(index===4){f.set(-4,7,'vine');f.set(-12,7,'rock')}
 if([0,2,3].includes(index)){
  for(let i=-4;i<=4;i++)f.set(x+i,z-3,'vegetation')
  f.set(x-3,z,'rock');f.set(x+3,z,'rock')
  if(index===3)for(let i=-3;i<=3;i++)f.set(x+i,z-1,'river')
 }
 if(index===5){
  state.guardCooldown=0;state.scorchAt=0;state.lastSafe={x:2,z:22}
  prepareCourt(f,state.previousRoute)
  // The far landmarks begin as visible breaks in the basin. Reaching one and
  // answering it with the matching partner repairs that route in the same
  // field object used by the later battle. The gates are sparse so the player
  // can still scout around them and discover the landmarks without a quest
  // arrow.
  for(const p of [[-56,-55],[-35,-40],[-16,-24]])f.set(p[0],p[1],'gap')
  for(const p of [[88,-48],[68,-33],[48,-17],[28,-4]])f.set(p[0],p[1],'gap')
  for(const p of [[-68,96],[-42,82],[-19,65],[-2,47],[8,28]])f.set(p[0],p[1],'vine')
  if(stray.visible)openSpring(f)
  nodes.ruin.userData.label='遗迹守卫'
  positionLedge(9,7)
  high.visible=state.levelPaths.has('highwatch')
  ledgeSteps.visible=high.visible
 }else{
  high.visible=false
  ledgeSteps.visible=false
 }
 player.position.y=heightAt(player.position.x,player.position.z)
 rootGateActor.visible=index===5; runeDialActor.visible=index===5; boulderActor.visible=index===5; overlookActor.visible=index===5
 for(const a of outerLandmarks){a.visible=index===5;a.userData.label=a.userData.baseLabel;a.userData.halo.material.opacity=.18}
 if(index===5){
  // Keep the three landmarks in the same space as the rescue approach. Their
  // state is reset with the field so a replay is always readable and fair.
  rootGateActor.userData.label='缠根石门';runeDialActor.userData.label='残缺符柱';boulderActor.userData.label='压住裂隙的巨石';overlookActor.userData.label=state.levelPaths.has('highwatch')?'已回应的风蚀瞭望台':'风蚀瞭望台'
 }
 // The flagship is a living basin too. Keep the six existing wildlife actors
 // in-world so the outer shelves have creatures to watch and approach.
 for(const a of wildActors){
  const u=a.userData
  if(u.wander){
   u.spawn??=u.home.clone();u.home.copy(u.spawn);a.position.copy(u.home);u.trail=null;u.attuned=false;u.state='idle';u.happyTime=0
  }
  a.visible=index===5||index===1&&!u.habitat&&!u.storm
  if(u.habitat){
   a.position.copy(u.home);a.rotation.y=0;u.state='idle';u.met=false;u.waiting=false;u.path=null;u.free=false;u.version=-1
  }
 }
 for(const [k,v] of Object.entries(nodes))v.visible=index===4?['camp','wild','river','cave','cliff'].includes(k):index===1?k==='camp':index===5&&k==='ruin'
 if(index===4){
  // Re-open a quiet camp at the valley entrance so the inherited party can
  // bond, rest and swap skills before trying the crossing.
  nodes.camp.position.set(-1,.2,10)
  nodes.camp.userData.label='河谷营火 · 休息 / 编队'
 } else {
  nodes.camp.position.set(-1,.2,12)
  nodes.camp.userData.label='营地'
 }
 refreshFollowerActors();updateHUD();frameCamera(false);syncTerrain()
}
function startLevel(index,continuous=false){
 enter(index,continuous)
 if(index===2)startBattle('level2')
 if(index===3)startBattle('lab-1')
 if(index===4)showToast('靠近目标，按 E 互动。')
 // The rescue starts in the world. The player sees the water, gaps and ruin
 // before choosing a route by approaching the entrance or one of its landmarks.

}
function startSurvival(ids,styles={}){
 enter(0,false,ids)
 state.survival.styles={...styles}
 for(const c of state.creatures){
  applyBond(c,styles[c.id])
  const h=knownMark(c.id)
  if(h)imprint(c,h)
 }
 updateHUD();startSurvivalWave()
}
function startSurvivalWave(){
 state.survival.wave++;startBattle('survival-'+state.survival.wave)
}
function completeLevel(index,route){
 state.truce=false;state.completedLevels[index]=true;state.levelProgress=100
 if(index===4){
  // A route choice is a story flag, not only a line in the completion card.
  // Continuous play carries it into the ruins so the next approach can react.
  state.previousRoute=state.route||route;record('routes',route)
 }else if(index===5)record('routes',route)
 function checkpoint(){
 if(index<5)records.checkpoint={index:index+1,party:structuredClone(state.creatures),reserve:structuredClone(state.reserve),stats:structuredClone(state.stats),refreshes:state.progression.state.refreshes,previousRoute:state.previousRoute||'',routeResonance:state.routeResonance||null}
 save()
 }
 checkpoint();sound(400,1200,.32);updateHUD()
 function result(){
 dialog('CHAPTER　0'+index+'　 /　 已完成',LEVELS[index-1].title,(index===5?showcase(active(),active().bondStory):'')+`<p>${route}</p><p>${state.creatures.map(c=>c.icon+c.name+' Lv.'+c.level+(c.id==='moonhare'&&c.recruitTrait?' · '+c.recruitTrait:'')).join('　')}</p>`,
 button('backLevels','选择关卡','secondary')+button('replayLevel','重玩本关','secondary')+(state.creatures.some(c=>c.level>=2)?button('recall','招式回忆','secondary'):'')+(index<5?button('nextLevel','继续下一关','gold'):button('toTrial','挑战五波','gold')))
 if($('recall'))$('recall').onclick=()=>showMoveLibrary(()=>{checkpoint();result()})
 $('replayLevel').onclick=()=>startLevel(index);$('backLevels').onclick=showLevelSelect
 if(index<5)$('nextLevel').onclick=()=>startLevel(index+1,true)
 else $('toTrial').onclick=()=>pickTrial(state.creatures.map(c=>c.id),()=>{})
 }
 result()
}
function rescuedMoon(route=records.moonRoute||records.routes.slice().reverse().find(r=>r.endsWith('营救月茸'))||''){
 const moon=cloneCreature('moonhare')
 if(!route)return moon
 // The way the rare partner is rescued becomes its first battle tendency.
 // This keeps the final choice meaningful after the cutscene and gives
 // continuous runs a different reason to replay the approach.
 if(route.startsWith('回潮')){
  moon.bond=4;moon.bondMethod='回潮';moon.bondStory='记得水车的声音吗？它至今还会跟着那个节拍摇耳朵。'
  moon.recruitTrait='潮音倾向 · 技能射程 +1';moon.bonuses={...(moon.bonuses||{}),range:1}
 }else if(route.startsWith('守林之约')){
  moon.bond=5;moon.bondMethod='和平守林';moon.bondStory='它记住了你愿意先保护这片森林。';
  moon.recruitTrait='和鸣倾向 · 支援效果 +6';moon.bonuses={...(moon.bonuses||{}),supportPower:6}
 }else if(route.startsWith('双印共鸣')){
  moon.bond=3;moon.bondMethod='双印共鸣';moon.bondStory='火印和雷印同时亮起时，它第一次回应了你的呼唤。'
  moon.recruitTrait='共鸣倾向 · 元素威力 +5';moon.bonuses={...(moon.bonuses||{}),elementPower:5}
 }else if(route.startsWith('雾中潜行')){
  moon.bond=3;moon.bondMethod='雾中潜行';moon.bondStory='你们藏在白雾里，连水声都轻了下来。'
  moon.recruitTrait='轻步倾向 · 移动 +1';moon.bonuses={...(moon.bonuses||{}),move:1}
 }else if(route.startsWith('踏冰潜入')){
  moon.bond=3;moon.bondMethod='踏冰潜入';moon.bondStory='冰面映出两道月光。它跟着你的脚印走过了河。'
  moon.recruitTrait='踏雪倾向 · 移动 +1';moon.bonuses={...(moon.bonuses||{}),move:1}
 }else if(route.startsWith('落石为桥')){
  moon.bond=3;moon.bondMethod='落石为桥';moon.bondStory='石头落下时它吓了一跳，随后跟着你踏过裂谷。'
  moon.recruitTrait='岩心倾向 · 护甲 +4';moon.bonuses={...(moon.bonuses||{}),armor:4}
 }else if(route.startsWith('侧门突袭')){
  moon.bond=3;moon.bondMethod='侧门救援';moon.bondStory='它记住了你从阴影里找到它。';
  moon.recruitTrait='回声倾向 · 技能射程 +1';moon.bonuses={...(moon.bonuses||{}),range:1}
 }else{
  moon.bond=2;moon.bondMethod='正面救援';moon.bondStory='它记住了你挡在它面前。';
  moon.recruitTrait='勇敢倾向 · 普攻伤害 +4';moon.bonuses={...(moon.bonuses||{}),basicPower:4}
 }
 return moon
}
function rescue(route,witness){
 moon.visible=false
 records.moonRoute=route
 const partner=rescuedMoon(route)
 if(state.creatures.length===3){
  // Keep the witness in the trial party, then favor the spring rescue.
  const keepLast=state.creatures[2]===witness||(state.creatures[2].springBond&&state.creatures[1]!==witness)
  const [removed]=state.creatures.splice(keepLast?1:2,1)
  state.reserve[removed.id]=removed
 }
 state.creatures.push(partner);state.activeId=partner.id;record('seen',partner.id);refreshFollowerActors()
 fieldGrowth('moonhare-rescue',40,'月茸回应了回响')
 completeLevel(5,route)
}
const fireSites=hearths.map((p,i)=>{
 const site=new THREE.Group()
 site.position.set(p.x,0,p.z)
 site.userData={id:'fireSite',label:(i?'东':'西')+'侧火种 · 水 / 岩'}
 site.visible=false;world.add(site);interactables.push(site)
 return site
})
const fieldOptions=types=>abilities(state.creatures,types,state.activeId)
function activateAbility(option){
 if(!spendAbility(option))return false
 const {c,move}=option
 const actor=followerActors.find(a=>a.userData.creatureId===c.id)
 markCreatureAbility(actor,1.2)
 if(state.currentLevel!==5)showToast(c.name+' 改变了周围环境',true)
 callCreature(c)
 return true
}
function truceProgress(){
 for(const site of fireSites)site.visible=state.elementTerrain.get(site.position.x,site.position.z)==='fire'
 const completed=state.levelProgress===90
 const left=fireSites.filter(a=>a.visible).length
 nodes.ruin.userData.label=left?'守卫 · 调整计划':'守卫 · 兑现约定'
 state.levelProgress=90-40*left
 updateHUD()
 if(!left&&!completed){
  showToast('火种已熄灭，回到守卫身边接月茸。',true)
  fieldGrowth('truce-hearths',35,'守林之约得到了回应')
 }
}
function beginTruce(){
 close()
 state.truce=true
 const field=state.elementTerrain
 if(!state.levelPaths.has('fireWatch')){
  for(const {x,z} of hearths)if(!['water','ice','rock'].includes(field.get(x,z)))field.set(x,z,'fire')
  state.levelPaths.add('fireWatch')
 }
 truceProgress()
}
function quench(site){
 const options=fieldOptions(['水','岩'])
 if(!options.length)return showToast('没有伙伴能改变这里。')
 const option=options[0]
 if(!activateAbility(option))return
 state.elementTerrain.react(option.type,player.position,site.position)
 spawnRecruitEffect(site,option.c.color)
 truceProgress()
}
let fieldCast=null
const castBar=document.createElement('div')
castBar.id='castBar';castBar.className='hidden';$('app').appendChild(castBar)
const castNames={水:'涌泉',火:'引燃',冰:'凝霜',雷:'传电',风:'扬风',岩:'移岩'}
const reach=new THREE.Mesh(new THREE.RingGeometry(7.44,7.5,96),new THREE.MeshBasicMaterial({color:'#ffdb89',transparent:true,opacity:.72,depthWrite:false}))
reach.rotation.x=-Math.PI/2;reach.visible=false;world.add(reach)
function clearCast(reframe=true){
 const casting=!!fieldCast
 fieldCast=null;reach.visible=false;castBar.classList.add('hidden')
 document.body.classList.remove('casting')
 if(casting&&reframe&&!state.glide)frameCamera(false)
}
function beginCast(c,choice=0){
 if(state.glide)return
 const options=abilities([c],Object.keys(castNames),c.id)
 const option=options[choice]
 if(!option)return clearCast()
 if(!fieldCast&&!surveying)explorationYaw=controls.getAzimuthalAngle()
 survey(false);fieldCast={option};resetInput();frameCamera(false)
 reach.visible=true;reach.position.set(player.position.x,.1,player.position.z)
 castBar.classList.remove('hidden');document.body.classList.add('casting')
 castBar.innerHTML=options.map((o,i)=>button('talent'+i,o.move?.name||castNames[o.type],choice===i?'gold':'secondary')).join('')+
 '<span id="castText">选择落点</span>'+button('cancelCast','取消','secondary')+button('applyCast','施放','gold')
 options.forEach((o,i)=>$('talent'+i).onclick=()=>beginCast(c,i))
 $('cancelCast').onclick=()=>clearCast()
 $('applyCast').disabled=true
 $('applyCast').onclick=()=>{
  const {target,initiate}=fieldCast
  if(initiate){
   const index=option.c.skills.findIndex((_,i)=>{
    const move=skillFor(option.c,i)
    return option.move?move.key===option.move.key:move.element===option.type&&move.category!=='支援'
   })
   if(index===-1)return showToast('没有可用的攻击招式。')
   state.truce=false;fireSites.forEach(a=>a.visible=false)
   startBattle('final')
   tacticalBattle.select(option.c.id)
   state.battle.skill=skillFor(option.c,index)
   tacticalBattle.previewSkill(state.battle.skill)
   aim(target);return
  }
  if(useFieldOption(option,target))clearCast()
 }
}
function targetCast(target){
 const reaction=castInCourt(state.elementTerrain,fieldCast.option,player.position,target,true)
 Object.assign(fieldCast,{target,reaction})
 const count=reaction?.cells?.length||reaction?.mist?.length||0
 $('castText').textContent=reaction?.landing?'乘风飞渡':!reaction?'距离过远':
  reaction.roll?(reaction.roll.bridge?'落石为桥':'滚石移位'):
  reaction.mist?.length?(fieldCast.option.type==='风'?'移雾':'蒸雾 · 遮蔽视线'):
  count?count+' 格'+(reaction.cells?.some(c=>c.value==='plank')?' · 断桥升起':''):reaction.text
 const {type}=fieldCast.option
 const enemies=guards.filter(g=>[target,...(reaction?.conduction||[])].some(p=>g.x===p.x&&g.z===p.z))
 // Offensive casts enter initiative with a real skill preview. Costs and
 // damage are resolved once by combat, never by the exploration UI.
 fieldCast.initiate=!!reaction&&!state.released&&!state.truce&&enemies.length>0&&
  (type==='风'||(type==='雷'&&!count))
 fieldCast.curious=count&&!fieldCast.initiate&&!reaction.landing
  ? interestedWildlife(trackPreview(state.elementTerrain,reaction),target,reaction):null
 $('applyCast').textContent=fieldCast.initiate?'迎战':'施放'
 if(fieldCast.initiate)$('castText').textContent=type==='雷'?'传导 · '+enemies.length+' 个目标':'风刃 · 击退'
 else if(reaction?.blooms)$('castText').textContent=reaction.text
 else if(type==='雷'&&reaction&&!count)$('castText').textContent='没有接通目标'
 $('applyCast').disabled=!count&&!fieldCast.initiate&&reaction?.blooms!==2
}
function useFieldOption(option,target){
 const f=state.elementTerrain
 const reaction=castInCourt(f,option,player.position,target,true)
 if(!(reaction?.cells?.length||reaction?.mist?.length||reaction?.blooms===2)||!activateAbility(option))return false
 const actor=followerActors.find(a=>a.userData.creatureId===option.c.id)
 if(actor)actor.userData.lookAtPoint={x:target.x,z:target.z}
 if(option.type==='火'||(option.type==='水'&&reaction.mist?.length))state.burnClock=0
 if(reaction.landing){
  const {x,z}=reaction.landing
  state.glide={a:player.position.clone(),b:new THREE.Vector3(x,heightAt(x,z),z),t:0}
  player.rotation.y=Math.atan2(x-player.position.x,z-player.position.z)
 }else{
  const changed=castInCourt(f,option,player.position,target)
  if(state.currentLevel===5)for(const [a,path] of interestedWildlife(f,target,changed)){
   a.userData.trail={path,version:f.version}
   callCreature(creatureCatalog[a.userData.creatureId])
  }
 }
 syncTerrain()
 if(reaction.roll)court.roll(reaction.roll,heightAt)
 else surge.play(target,reaction)
 if(reaction.blooms===2){
  bendArt.flash(target,elapsed)
  callCreature(creatureCatalog.thunderhart)
  showToast('双花齐鸣 · 霆枝鹿低下了角。',true)
 }
 if(state.currentLevel===5){
  const x=Math.round(target.x),z=Math.round(target.z)
  if(reaction.roll)fieldGrowth('boulder',30,'河岸被重新铺开')
  else if(reaction.landing)fieldGrowth('gust-crossing',25,'风把队伍送过裂隙')
  else if(option.type==='火'&&x===12&&z===4)fieldGrowth('rootgate',25,'藤根让出了入口')
  else if(option.type==='雷'&&reaction.cells?.some(c=>c.value==='plank'))fieldGrowth(reaction.cells.some(c=>c.value==='plank'&&c.x===copper.x)?'copper-bridge':'rune-bridge',30,'断桥重新接通')
  else if(option.type==='冰'&&reaction.cells?.some(c=>c.value==='ice'))fieldGrowth('ice-route',25,'冰面承住了脚步')
  else if(reaction.mist?.length)fieldGrowth('moving-mist',15,'雾气改变了视线')
 }
 return true
}
function visitMill(){
 const f=state.elementTerrain,actor=tideMill.root
 const fed=millFed(f),wind=fieldOptions(['风'])[0],water=fieldOptions(['水'])[0]
 const ready=fed||wind
 const note=fed?'水声沿着石渠，一路流向沉眠水庭。':'上游的池塘和轮下的水槽之间，露出一截干燥的河床。'
 const lever=mode=>button(mode,(fed?'':wind.c.name+'鼓风 · ')+(mode==='ebb'?'退水，露出西滩':'放水，漫过哨岗'),mode==='flood'?'gold':'')
 dialog('月井支流','回潮水车','<p>'+note+'</p>',
  button('millBack','离开','secondary')+button('millTeam','编队','secondary')+
  (!fed&&water?button('prime',water.c.name+' · 引水','gold'):'')+
  (ready?(f.millMode!=='ebb'?lever('ebb'):'')+(f.millMode!=='flood'?lever('flood'):''):''))
 $('millBack').onclick=close
 $('millTeam').onclick=()=>manage(visitMill)
 if($('prime'))$('prime').onclick=()=>{
  close()
  if(useFieldOption(water,inlet)&&millFed(f))visitMill()
  else showToast('水流被挡住了。')
 }
 for(const mode of ['ebb','flood'])if($(mode))$(mode).onclick=()=>{
  if(!fed&&!activateAbility(wind))return
  if(!turnMill(f,mode,!fed))return
  close()
  actor.userData.label='已回应 · 回潮水车'
  spawnRecruitEffect(actor,'#96faff');syncTerrain();sound(280,730,.56)
  const msg=mode==='flood'?'水流涌向了守卫的脚下':'水庭西岸露出了石滩'
  if(!fieldGrowth('mill',30,msg))showToast(msg,true)
 }
}
function useFlagshipLandmark(actor){
 if(actor===tideMill.root)return visitMill()
 if(actor?.userData?.id==='outer-landmark'){
  const spec={
   wetland:['水','west-wetland','西侧潮痕被溪角的水晶点亮了 · 外圈水路显现'],
   windcut:['风','north-east-wind','风蚀台回应了风鸮 · 看见遗迹外墙的缺口'],
   stoneway:['岩','south-west-stone','残柱下的封石被苔背移开 · 找到一处安全落脚点'],
   moonwell:['水','far-west-well','远端月井重新流动 · 一条隐秘回水线接回遗迹'],
   stormlens:['雷','far-east-lens','风暴镜亮起 · 雷光传向水庭断桥'],
   cairn:['岩','far-south-cairn','群石共鸣 · 水庭西侧的封石沉入河床'],
   rootarchive:['火','far-north-grove','根库燃起 · 水庭石门的藤蔓也开始燃烧']
  }[actor.userData.outerKind]
  if(!spec)return
  if(state.fieldMilestones?.has(spec[1]))return showToast('这里的回响已经安静下来。')
  const option=fieldOptions([spec[0]])[0]
  if(!option)return showToast('需要一位'+spec[0]+'系伙伴。')
  if(!activateAbility(option))return
  const f=state.elementTerrain
  // Repair the physical route before recording the story flag. Empty/gap
  // cells become conductive water or raised planks, while existing scenery is
  // preserved so the landmark never erases a player-made cover or fire.
  openFlagshipRoute(f,actor.userData.outerKind)
  player.position.y=heightAt(player.position.x,player.position.z)
  state.levelPaths.add(spec[1]);state.routeResonance=option.c.id
  // The outer wind shelf and the local overlook are the same tactical
  // discovery from the player's point of view. Keep the high-ground route
  // explicit so entering the rescue encounter through the repaired shelf
  // consistently grants the intended opening position and readable preview.
  if(actor.userData.outerKind==='windcut')state.levelPaths.add('highwatch')
  state.fieldMilestones??=new Set()
  actor.userData.label='已回应 · '+actor.userData.baseLabel.split(' · ')[0]
  actor.userData.halo.material.opacity=.07
  spawnRecruitEffect(actor,option.c.color);syncTerrain();updateHUD();fieldGrowth(spec[1],25,spec[2]);sound(420,1120,.24)
  return
 }
 const [type,x,z,hint]=actor===rootGateActor?['火',12,4,'藤蔓深深扎进了石缝。']:
 actor===runeDialActor?['雷',15,2,'符文间跳过一丝电光。']:
 actor===boulderActor?['岩',8,4,'石下传来流水声。']:['风',9,7,'风从台阶下涌起。']
 const option=fieldOptions([type])[0]
 if(!option)return showToast(hint)
 if(actor!==overlookActor)return useFieldOption(option,{x,z})
 if(!activateAbility(option))return
 const f=state.elementTerrain
 player.position.set(9,heightAt(9,7),7)
 f.set(10,6,'plank');f.set(10,7,'plank')
 state.levelPaths.add('highwatch');state.routeResonance=option.c.id
 high.visible=true;ledgeSteps.visible=true
 player.position.y=heightAt(player.position.x,player.position.z)
 spawnRecruitEffect(actor,option.c.color);syncTerrain();frameCamera(false);updateHUD()
 fieldGrowth('highwatch',25,'风口打开了第二条观察线')
}
function showFinalApproach(){
 clearCast();state.truce=false
 fireSites.forEach(a=>a.visible=false)
 frameCamera(false)
 updateHUD()
 dialog('沉眠水庭','「别靠近它。」','<p>守卫横在月茸与河岸之间。</p>',
 button('leaveGate','退开','secondary')+button('edit','编队','secondary')+button('talkApproach','交涉')+(flankFormation(state.elementTerrain,player.position)?button('sideApproach','侧翼突袭'):'')+button('frontApproach','迎战','gold'))
 $('leaveGate').onclick=()=>{
  close();state.guardCooldown=elapsed+1
  // If cover expired inside the patrol, retrace a real path to safety.
  // Stopping at the first guarded step would immediately reopen this dialog.
  const field=state.elementTerrain
  if(guardedAt(field,player.position.x,player.position.z)){
   const steps=courtPath(field,player.position,state.lastSafe,'retreat')||
    courtPath(field,player.position,{x:11,z:9},'retreat')
   if(steps)state.walkOrder={steps,retreat:true}
  }
 }
 $('edit').onclick=()=>manage(showFinalApproach)
 $('frontApproach').onclick=()=>startBattle('final')
 if($('sideApproach'))$('sideApproach').onclick=()=>startBattle('final',true)
 $('talkApproach').onclick=talk
 function talk(){
 const witnesses=state.creatures.filter(c=>c.bondMethod==='救助'&&bondValue(c)>=4)
 const witness=witnesses.find(c=>c.mark)||witnesses[0]
 const proof=witness?.id==='thunderhart'?'<p>'+witness.name+'垂下枝角。守卫伸手触了触断开的金线。「是你解开了雷缚。」</p>':witness?.mark?'<p>守卫望向'+witness.name+'耳边的花。「原来是你把它带出了'+habitats.find(h=>h.id===witness.id).name+'。」</p>':witness?.springBond?'<p>霜角走到你身边。守卫认出了冷泉里失踪的小家伙，慢慢收起了利爪。</p>':
  witness?`<p>${witness.name}走上前，向守卫讲起你们一起赶走追兵的那天。</p>`:''
 dialog('遗迹守卫','「谁来守住林火？」',`<p>月茸正用月光压制林火。守卫在等你做出选择。</p>${proof}`,button('back','返回','secondary')+button('editTruce','编队')+(witness?button('witness','请'+witness.name+'作证','gold'):'')+button('truce','接手守林','gold'))
 $('back').onclick=showFinalApproach
 $('editTruce').onclick=()=>manage(talk)
 if(witness)$('witness').onclick=()=>rescue('守林之约 · '+witness.name+'作证，和平营救月茸',witness)
 $('truce').onclick=beginTruce
 }
}
const roles={火:'火场输出',水:'铺水治疗',雷:'传导爆发',岩:'掩体护卫',风:'机动击退',冰:'冻结控场',稀有:'全队庇护'}
function showcase(c,text){
 state.portraitSubject=c
 const moves=c.skills.map((_,i)=>skillFor(c,i))
 return `<div class="field-guide" style="--tone:${c.color}">
 <canvas class="specimen" width="240" height="240" aria-label="${c.name}的立体近景"></canvas>
 <div><b>${c.type}系　·　${roles[c.type]}</b><p data-wild-readout>${text}</p><small>野外能力　${c.explore}</small></div></div>
 <div class="guide-moves">${moves.map(m=>`<span>${m.icon} ${m.name}<small>${m.moveClass} · ${m.cost} AP</small></span>`).join('')}</div>`
}
function callCreature(c){
 const [start,end,length]=({火:[485,930,.19],水:[680,409,.24],雷:[1080,1540,.11],风:[770,1080,.26],岩:[220,122,.32],冰:[920,620,.32],稀有:[690,1360,.4]})[c.type]
 sound(start,end,length)
 setTimeout(()=>sound(end*.82,start*1.16,length*.76),length*770)
}
function meetStray(){
 const f=state.elementTerrain
 if(!f.stray)return
 if(player.position.distanceTo(stray.position)>2.7){
  const steps=springApproach(f,player.position)
  if(!steps)return showToast('去路被挡住了。')
  if(steps.length){state.walkOrder={steps,target:stray};return}
 }
 const c=creatureCatalog.frosthorn,open=springExit(f)
 callCreature(c)
 const line=open?'它试探着踏出一步，回头望向你。':f.get(6,8)==='fire'?'它在火光前缩起了蹄子。':'它一次次望向对岸，又退回泉心。'
 dialog('西岸冷泉','霜角',showcase(c,line),button('leaveSpring','退开','secondary')+
   button('feedSpring','递出清凉果',open?'secondary':'gold')+(open?button('saveSpring','领它上岸','gold'):''))
 $('leaveSpring').onclick=close
 $('feedSpring').onclick=()=>choose('喂养')
 if(open)$('saveSpring').onclick=()=>choose('救助')
 function choose(method){
  const current=state.creatures.find(v=>v.id===c.id)
  const story=method==='喂养'?'它咬住果子，呼出的寒气在泉面凝成冰花。':'它踩着你开出的路上了岸，轻轻碰了碰你的手。'
  const slots=state.creatures.map((v,i)=>button('rest'+i,'换下'+v.name)).join('')
  const gift=(method==='喂养'||matchesTrack(c.id,f,spring))?trackText(c.id):''
  dialog('西岸冷泉　 /　 '+method,'霜角愿意与你同行',`<p>${story}</p><p class="bond-line">${bonds[method].trait}</p>${gift?'<p>'+gift+'</p>':''}`,
    current||state.creatures.length<3?button('bringSpring','一起走','gold'):button('reserveSpring','留在后备','secondary')+slots)
  function join(slot){
   close()
   if(method==='喂养'){
    const reaction=castInCourt(f,{type:'冰',c},spring,spring)
    syncTerrain()
    surge.play(spring,reaction)
   }
   f.stray=null;stray.visible=false
   const member=current||state.reserve[c.id]||cloneCreature(c.id)
   const hearts=bondValue(member)
   applyBond(member,method)
   member.bond=Math.max(hearts,member.bond)
   member.springBond=true;member.bondStory=story
   if(matchesTrack(c.id,f,spring))member.track=c.id
   record('routes','初遇 · '+method+' · '+c.name);record('seen',c.id)
   state.reserve[c.id]=member
   if(slot>=0){
    const resting=state.creatures[slot]
    if(resting)state.reserve[resting.id]=resting
    state.creatures[slot]=member
    state.activeId=c.id
    refreshFollowerActors()
    const a=followerActors[slot]
    a.userData.state='happy';a.userData.happyTime=0
   }
   spawnRecruitEffect(stray,c.color);callCreature(c);updateHUD()
   fieldGrowth('frosthorn-'+method,30,'霜角加入了队伍')
  }
  if($('bringSpring'))$('bringSpring').onclick=()=>join(current?state.creatures.indexOf(current):state.creatures.length)
  else{
   $('reserveSpring').onclick=()=>join(-1)
   state.creatures.forEach((_,i)=>$('rest'+i).onclick=()=>join(i))
  }
 }
}
function meetNest(a){
 const u=a.userData,h=u.habitat
 const c=imprint(cloneCreature(h.id),h)
 u.met=true
 if(!u.free&&(u.path?.length||escapePath(state.elementTerrain,h,a.position))){u.waiting=true;return}
 const open=u.free
 const message=open?'它走出藏身处，轻轻碰了碰你的手。':h.clue
 callCreature(c)
 dialog(h.name,c.name,showcase(c,message)+'<p>✿ '+h.mark+' · '+h.trait+'</p>',
  button('leave','退开','secondary')+(open?button('welcome','伸出手','gold'):
   button('aid','赶走追兵')+button('lookAround','查看地形','gold')))
 $('leave').onclick=close
 if(open){
  $('welcome').onclick=()=>{close();state.wild=a;recruit('救助')}
 }else{
  $('lookAround').onclick=()=>{close();beginCast(active())}
  $('aid').onclick=()=>{close();state.wild=a;startBattle('level1-aid')}
 }
}
function interestedWildlife(field,target,reaction){
 const found=new Map()
 const occupied=new Set([player,...wildActors.filter(a=>a.visible&&a.userData.attuned)].map(a=>Math.round(a.position.x)+','+Math.round(a.position.z)))
 for(const a of wildActors){
  const u=a.userData
  if(!a.visible||!u.wander||u.attuned)continue
  const path=trailToCast(u.creatureId,field,a.position,target,reaction,occupied)
  if(!path)continue
  const end=path.at(-1)
  occupied.add(end.x+','+end.z)
  found.set(a,path)
 }
 return found
}
function followTracks(dt){
 const f=state.elementTerrain
 for(const a of wildActors){
  const u=a.userData,t=u.trail
  if(!a.visible||!t)continue
  const p=a.position,c=creatureCatalog[u.creatureId]
  if(t.path.length&&t.version!==f.version){
   t.version=f.version
   if(!matchesTrack(c.id,f,t.path.at(-1))||t.path.some(q=>!safeStep(f,q.x,q.z))){
    u.trail=null;u.state='idle';u.home.copy(p);continue
   }
  }
  if(!t.path.length){
   a.rotation.y=Math.atan2(player.position.x-p.x,player.position.z-p.z)
   continue
  }
  const q=t.path[0],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
  const k=d?Math.min(1,dt*5.6/d):1
  if(d>.01)a.rotation.y=Math.atan2(dx,dz)
  p.x+=k*dx;p.z+=k*dz;p.y=heightAt(p.x,p.z);u.state='move'
  if(k<1)continue
  t.path.shift()
  if(!t.path.length){
   t.arrived=elapsed;u.attuned=true;u.state='happy';u.happyTime=0
   spawnRecruitEffect(a,c.color);callCreature(c)
  }
 }
}
function showWildChoice(a){
 if(a.userData.habitat)return meetNest(a)
 const c=creatureCatalog[a.userData.creatureId],p=getCreatureProfile(c)
 callCreature(c)
 const lead=active(),resonance=lead?.type===c.type
 const track=state.currentLevel===5&&tracks[c.id],gift=a.userData.attuned&&trackText(c.id)
 const recommended=({brookit:'喂养',voltkit:'救助',galeowl:'挑战',mossback:'救助',frosthorn:'喂养',emberling:'挑战'})[c.id]
 const methodText={
  喂养:'分享清凉果，先建立亲和关系。',
  救助:'两只追兵围住了它。它会和你的伙伴并肩作战。',
  挑战:'接受一场公平的战斗，让它认可你的勇气。'
 }
 const methodButtons=['喂养','救助','挑战'].map(method=>`<button class="btn ${method===recommended?'gold':'secondary'}" data-recruit-method="${method}">${method}${method===recommended?' · 推荐':''}</button>`).join('')
 const resonanceText=resonance?`<p class="bond-line">${lead.icon} ${lead.name} 感知到同属性回响，结伴时默契会额外提升。</p>`:''
 dialog('林间相遇',c.icon+' '+c.name,showcase(c,gift||(track?track.hint:methodText[recommended]))+`<p>特性　${p.passive} · ${p.passiveLabel}</p><p>喂养能在回合末治疗邻伴，救助能保护邻伴，挑战能强化贴身攻击。</p>${resonanceText}`,button('leave','离开','secondary')+button('observeWild','观察')+methodButtons)
 $('leave').onclick=close
 $('observeWild').onclick=()=>modal.querySelector('[data-wild-readout]').textContent=gift||c.desc+' '+(track?track.hint:p.guide.approach)
 modal.querySelectorAll('[data-recruit-method]').forEach(choice=>choice.onclick=()=>{
  const method=choice.dataset.recruitMethod
  close();state.wild=a
  if(method==='挑战')startBattle('level1-wild')
  else if(method==='救助')startBattle('level1-aid')
  else recruit(method)
 })
}
function spawnRecruitEffect(actor,color){
 const group=new THREE.Group();group.position.copy(actor.position);group.position.y+=.25
 const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false})
 const rings=[.65,1.05,1.45].map((radius,i)=>{
  const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.035,6,24),material.clone());ring.rotation.x=-Math.PI/2;ring.position.y=i*.35;group.add(ring);return ring
 })
 const sparks=[];
 for(let i=0;i<8;i++){
  const spark=new THREE.Mesh(new THREE.IcosahedronGeometry(.09,0),material.clone());
  spark.userData.phase=i/8*Math.PI*2;spark.userData.radius=.7+(.35*(i%3));group.add(spark);sparks.push(spark)
 }
 world.add(group);recruitEffects.push({group,rings,sparks,t:0,material});
}
function updateRecruitEffects(dt){
 for(let i=recruitEffects.length-1;i>=0;i--){
  const fx=recruitEffects[i];fx.t+=dt;const p=Math.min(1,fx.t/.9),wave=Math.sin(p*Math.PI);
  fx.rings.forEach((ring,n)=>{ring.scale.setScalar(.45+p*(1.1+n*.35));ring.material.opacity=wave*(.78-n*.16)})
  fx.sparks.forEach((spark,n)=>{const angle=spark.userData.phase+fx.t*(1.8+n%2*.8);const radius=spark.userData.radius*(1-p*.7);spark.position.set(Math.cos(angle)*radius,wave*(.35+(n%3)*.18),Math.sin(angle)*radius);spark.scale.setScalar(.7+wave*.8);spark.material.opacity=wave})
  if(p>=1){fx.group.removeFromParent();fx.group.traverse(node=>{node.geometry?.dispose();node.material?.dispose()});fx.material.dispose();recruitEffects.splice(i,1)}
 }
}
function recruit(method){
 const a=state.wild,id=a.userData.creatureId
 const member=state.creatures.find(c=>c.id===id)
 const c=member||state.reserve[id]||cloneCreature(id)
 const h=a.userData.habitat
 const previousBond=bondValue(c)
 const lead=active(),resonance=lead?.type===c.type
 applyBond(c,method,resonance)
 if(a.userData.attuned)c.track=id
 c.bond=Math.min(5,c.bond+Number(resonance))
 if(resonance){c.recruitTrait+=' · 元素共鸣';state.levelPaths.add('resonance')}
 if(h){
  imprint(c,h);record('routes','花信 · '+h.mark)
  state.elementTerrain.clearedNests.add(h.id)
  c.bondStory=a.userData.free?'它记得你为它打开的归路。':'它记得你挡在追兵面前。'
 }
 if(a===stag){
  state.elementTerrain.bend.freed=true
  c.bondStory=method==='救助'?'铜花同声响起。它用角轻触你的掌心。':'雷云散了。它踏着还带电的水面追上你。'
  record('routes',method==='救助'?'洄湾 · 双花齐鸣':'洄湾 · 驯服雷暴')
  state.levelPaths.add('thunderbend')
 }
 record('routes','初遇 · '+method+' · '+creatureCatalog[id].name)
 if(resonance)markCreatureAbility(followerActors.find(actor=>actor.userData.creatureId===lead.id),1.15)
 spawnRecruitEffect(a,c.color);a.visible=false;record('seen',c.id)
 if(state.currentLevel===5){
  c.bond=Math.max(previousBond,c.bond);state.reserve[id]=c
  const finish=slot=>{
   close()
   if(slot>=0){
    const old=state.creatures[slot]
    state.reserve[old.id]=old;state.creatures[slot]=c;state.activeId=c.id
    refreshFollowerActors()
   }
   callCreature(c);fieldGrowth('encounter-'+a.uuid,a===stag?85:h?60:method==='喂养'?15:30,c.name+' · '+method)
   updateHUD()
  }
  dialog(h?h.name+'　 /　 ✿ '+h.mark:'林间相遇　 /　 '+method,c.name+(member?'与你更加默契':'愿意与你同行'),showcase(c,(c.track?trackText(c.track):c.bondStory)+' '+(h?h.trait:c.recruitTrait)),
    member?button('keepWild','继续探索','gold'):button('keepWild','留在后备','secondary')+state.creatures.map((v,i)=>button('swapWild'+i,'换下'+v.name)).join(''))
  $('keepWild').onclick=()=>finish(-1)
  if(!member)state.creatures.forEach((v,i)=>$('swapWild'+i).onclick=()=>finish(i))
  return
 }
 state.creatures.push(c);state.activeId=c.id
 refreshFollowerActors()
 const joined=followerActors.find(v=>v.userData.creatureId===c.id)
 joined.position.copy(a.position)
 joined.userData.state='happy';joined.userData.happyTime=0
 callCreature(c)
 const options=six.filter(id=>!state.creatures.some(member=>member.id===id))
 const pairs={brookit:'voltkit',voltkit:'brookit',galeowl:'mossback'}
 options.sort((a,b)=>Number(b===pairs[c.id])-Number(a===pairs[c.id]))
 dialog('图鉴已收录　 /　 '+method,c.name+' 加入队伍！',showcase(c,c.bondStory+' '+c.recruitTrait)+
  `<p>试炼已解锁「${method}」倾向。邀请第三位伙伴，升级后可互相传授招式。</p>
  <div class="support-list">${options.map(id=>{
   const m=creatureCatalog[id]
   return `<button class="cmd" data-support="${id}">${portrait(m)}<b>${m.name}</b><small>${roles[m.type]}</small></button>`
  }).join('')}</div>`)
 modal.querySelectorAll('[data-support]').forEach(btn=>btn.onclick=()=>{
 const third=btn.dataset.support
 const support=cloneCreature(third);support.bond=1;support.bondMethod='营地支援';state.creatures.push(support)
 grow(55);callCreature(support)
 reward(method+'成功 · '+c.name+' 加入队伍'+(resonance?' · 元素共鸣默契 +1':'') ,()=>completeLevel(1,c.name+' '+c.bondStory+' '+creatureCatalog[third].name+' 从营地赶来支援。'))
 })
}
function showCamp(){
 const moments={
  火:'把尾焰靠近营火，像是在替你守夜。',
  水:'用角尖画出一圈涟漪，水光映着你的脸。',
  雷:'尾巴噼啪作响，主动站到你的身边。',
  冰:'在草地上留下小小霜花，安静地靠着你。',
  岩:'背上的小花开了一朵，把最柔软的一面给你看。',
  风:'绕着营火盘旋一圈，把落叶吹成一条小路。',
  稀有:'抬头听着林中的回声，确认你还在身边。'
 }
 const render=()=>{
  const cards=state.creatures.map(c=>`<button class="upgrade-choice camp-companion" data-camp-companion="${c.id}" ${state.campVisits.has(c.id)?'disabled':''}><b>${c.icon} ${c.name} · ${bondLabel(c)}</b><small>${moments[c.type]||'它安静地陪在你身边。'}<br>默契 ${bondHearts(c)} · ${bondGift(c)}</small></button>`).join('')
  dialog('林间营火','训练伙伴',`<p>点选伙伴共度营火时光，每处营地可为每只伙伴增加 1 心默契。</p><div class="upgrade-grid camp-moments">${cards}</div><p class="level-foot">休息一次，全队获得 25 XP。休息会回复全队 HP 与招式 PP，升级时可以学会新招式，Lv.3 时进化。</p>`,button('leave','离开')+button('recall','招式回忆','secondary')+button('train','休息并训练','gold'))
  $('recall').onclick=()=>showMoveLibrary(render)
  modal.querySelectorAll('[data-camp-companion]').forEach(b=>b.onclick=()=>{
   const c=state.creatures.find(v=>v.id===b.dataset.campCompanion);if(!c)return
   const actor=followerActors.find(v=>v.userData.creatureId===c.id)
   if(actor){actor.userData.state='happy';actor.userData.happyTime=0}
   state.campVisits.add(c.id)
   const old=bondValue(c);c.bond=Math.min(5,old+1)
   showToast(c.name+' · '+(moments[c.type]||'它开心地回应了你。')+(c.bond>old?' · 默契 +1':''),true);sound(420,1120,.26);updateHUD();render()
  })
  $('leave').onclick=close
  $('train').onclick=()=>{close();state.creatures.forEach(c=>restoreCreatureResources(c,movePP));const old=active().level;grow(25);if(active().level>old||state.pendingLearns.length||state.growth)reward('营地 · 升级',()=>{});else showToast('休息完成 · HP / PP 全部恢复 · +25 XP',true)}
 }
 render()
}
function showMoveLibrary(back){
 let c=active(),chosen=null
 function paint(){
  const moves=moveLibrary(c,state.creatures).map(raw=>librarySkill(c,raw))
  const slots=c.skills.map((_,i)=>skillFor(c,i))
  const selected=moves.find(s=>s.key===chosen)||moves[0]
  chosen=selected?.key||null
  const pp=s=>Number.isFinite(s.maxPP)?(c.pp?.[s.key]??s.maxPP)+'/'+s.maxPP+' PP':'不限'
  const members=state.creatures.map(v=>button('recall-'+v.id,v.icon+v.name+' Lv.'+v.level,v===c?'gold':'secondary')).join('')
  const available=moves.map(s=>button('memory-'+s.key,s.icon+' '+s.name,s.key===chosen?'gold':'secondary')).join('')
  const equipped=slots.map((s,i)=>{
   const locked=s.id==='basic'||!selected||selected.mentorId&&slots.some((v,n)=>v.mentorId&&i!==n)
   return `<button class="upgrade-choice" data-equip="${i}" ${locked?'disabled':''}><b>${s.icon} ${s.name}</b><small>${s.element||'普通'} · ${s.moveClass} · ${s.cost} AP · ${pp(s)}<br>${s.id==='basic'?'普攻保留':s.desc}</small></button>`
  }).join('')
  const details=selected?`${selected.mentorId?'传授者 · '+selected.mentorName:'本系招式'}　${selected.element}系 · ${selected.moveClass} · ${selected.cost} AP · 射程 ${selected.range} 格 · ${pp(selected)}<br>${selected.desc}<br>选择下方招式替换。每只伙伴最多携带一招异系回响，换招不回复 PP。`:c.level<2?'升至 Lv.2 后可以回忆招式，也可以向同队伙伴学习异系回响。':'暂无可回忆的招式。'
  dialog('伙伴训练　 /　 招式回忆',c.name+' 的四个招式',`<div class="presets">${members}</div><div class="presets">${available}</div><p>${details}</p><div class="upgrade-grid">${equipped}</div>`,button('memoryBack','返回'))
  $('memoryBack').onclick=back
  state.creatures.forEach(v=>$('recall-'+v.id).onclick=()=>{c=v;chosen=null;paint()})
  moves.forEach(s=>$('memory-'+s.key).onclick=()=>{chosen=s.key;paint()})
  modal.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{
   const i=Number(b.dataset.equip)
   if(!selected||!equipMove(c,state.creatures,chosen,i))return
   showToast(c.name+' · '+slots[i].name+' → '+selected.name,true);sound(520,980,.24);updateHUD();chosen=slots[i].key;paint()
  })
 }
 paint()
}
function cross(o){
 const id=o.userData.id,f=state.elementTerrain
 const affinity={wild:['火','岩'],river:['水','冰'],cliff:['风'],cave:['岩']}[id]||[]
 const option=fieldOptions(affinity)[0]
 if(id==='cave'){
  if(!state.route)return showToast('先在对岸打开通路。')
  if(option&&activateAbility(option)){
   f.react('岩',player.position,{x:-12,z:7})
   state.hiddenReward=true;record('routes','洞中晶体')
  }
  grow(state.hiddenReward?70:50)
  reward(state.hiddenReward?option.c.name+'找到回响晶体 · +70 XP':'穿过河谷 · +50 XP',()=>completeLevel(4,state.route+(state.hiddenReward?' · 隐藏晶体':'')))
  return
 }
 if(!option)return showToast('这条路暂时过不去。')
 const z=o.position.z,lead=option.c
 if(!activateAbility(option))return
 state.route=({火:'烧藤放桥',岩:'搬石架桥',水:'踏浪',冰:'冰桥',风:'乘风飞渡'})[option.type]
 if(option.type==='冰')f.react('冰',player.position,{x:-8,z})
 if(option.type==='火')f.react('火',player.position,{x:-4,z})
 if(option.type==='岩')f.set(-4,z,'')
 state.routeResonance=lead.id
 state.levelPaths.add('resonance')
 if(id!=='cliff')for(let x=-10;x<=-6;x++)if(f.get(x,z)!=='ice')f.set(x,z,id==='wild'?'plank':'water')
 state.levelProgress=70;state.crossing={from:player.position.clone(),z,t:0};sound(200,630,.4);updateHUD()
}



// The wind route is a real, shared piece of terrain. Its irregular rock body
// reads as a natural shelf in exploration, while the top surface stays simple
// enough for the tactical height rules and pointer raycast.
const high=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#536a61',roughness:.98,emissive:'#1b332c',emissiveIntensity:.08}))
high.name='Mossy Ledge';high.scale.set(1.78,.22,1.48);high.castShadow=true;high.receiveShadow=true;world.add(high)
// Low steps and a broken moss cap make the ledge read as terrain instead of a
// floating battle marker. The group follows the ledge when local battles move
// the temporary high-ground anchor.
const ledgeSteps=new THREE.Group();ledgeSteps.name='LedgeSteps';world.add(ledgeSteps)
for(let i=0;i<3;i++){
 const step=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),mat(i===2?'#6f8e67':'#587a62'))
 step.scale.set(.68,.07+i*.045,.36);step.position.set(0,.06+i*.065,1.08+i*.48);step.rotation.y=i*.7;step.castShadow=true;step.receiveShadow=true;ledgeSteps.add(step)
}
const cap=new THREE.Mesh(new THREE.CylinderGeometry(1.28,1.42,.075,7),new THREE.MeshStandardMaterial({color:'#88a870',roughness:.96,emissive:'#294c34',emissiveIntensity:.1}))
cap.position.set(0,.43,.02);cap.rotation.y=.24;cap.castShadow=true;cap.receiveShadow=true;ledgeSteps.add(cap)
function positionLedge(x,z){high.position.set(x,.22,z);ledgeSteps.position.set(x,0,z)}
positionLedge(9,7)
high.visible=false;ledgeSteps.visible=false
// Raised planks are a shared piece of terrain, not a decorative bridge.
// Exploration, followers and the in-place battle all read this same height
// function, so crossing a repaired route creates a small but real high-ground
// advantage and makes the route choice matter after the interaction ends.
function heightAt(x,z){
 if(high.visible){
  const dx=x-high.position.x,dz=z-high.position.z
  for(let i=0;i<3;i++)if(Math.abs(dx)<.72&&Math.abs(dz-(1.08+i*.48))<.4)return .12+i*.11
  if(Math.abs(dx)<1.5&&Math.abs(dz)<1.5)return .44
 }
 const tile=state.elementTerrain?.get?.(Math.round(x),Math.round(z))
 return tile==='plank'?.18:tile==='ford'?.24:0
}
function startBattle(kind,flanking=false){
 if(!surveying&&!fieldCast&&!state.battle)explorationYaw=controls.getAzimuthalAngle()
 survey(false)
 clearCast(false);close();resetInput();$('interaction').classList.add('hidden')
 const flank=kind==='final'&&(flanking||player.position.z<3.5)?flankFormation(state.elementTerrain,player.position):null
 if(kind==='final'){
  if(flanking&&flank)state.levelPaths.add('hidden')
  else state.levelPaths.delete('hidden')
 }
 let {title,enemies}=encounter(kind,enemyCatalog,state.levelPaths.has('hidden'))
 if(kind==='level1-wild'){
  const species=creatureCatalog[state.wild.userData.creatureId]
  title='友谊切磋 · '+species.name
  const weak={水:'雷',雷:'岩',风:'冰'}[species.type]
  enemies=[{...enemies[0],wildSpecies:species,name:species.name,icon:species.icon,color:species.color,
   hp:Math.round(species.hp*.58),maxHp:Math.round(species.hp*.58),weak,resist:species.type==='水'?'火':species.type,
   range:species.type==='风'?4:3,atk:Math.round(species.atk*.75)}]
 }
 const party=[...state.creatures],field=state.elementTerrain
 if(kind==='level1-aid'){
  const guest=cloneCreature(state.wild.userData.creatureId)
  guest.hp=Math.ceil(guest.maxHp*.5)
  if(state.currentLevel===5){
   const helpers=party.filter(c=>c.id!==guest.id).slice(0,2)
   party.splice(0,party.length,...helpers)
   guest.wildSpecies=creatureCatalog[guest.id]
   guest.id+='-guest'
  }
  party.push(guest)
  const nest=state.wild.userData.habitat
  if(nest){
   guest.wildSpecies=imprint(cloneCreature(nest.id),nest);guest.bonuses={...guest.wildSpecies.bonuses}
   // Each species has to fight its own pursuers on the actual local terrain.
   const pack={galeowl:'lab-2',voltkit:'lab-1',mossback:'lab-3',frosthorn:'level2'}[nest.id]
   enemies=encounter(pack,enemyCatalog).enemies.map(e=>({...e,hp:Math.ceil(e.hp*.78),maxHp:Math.ceil(e.hp*.78)}))
  }
  title='与'+guest.name+'并肩作战 · 赶走追兵'
 }
 const positions=kind==='thunderbend'?bendPositions(party.length,field,player.position):formation(party,enemies,field,kind==='final'?{x:11,z:5}:player.position,kind)
 if(!positions)return showToast('岸边没有落脚处，先清理一下地面。')
 if(kind==='final'){
  positions.enemies=guards.slice(0,enemies.length)
  const used=[...positions.enemies,captive]
  const desired=flank||[[state.levelPaths.has('highwatch')?9:10,7],[11,6],[13,6]]
  positions.party=party.map((c,i)=>{
   const [x,z]=desired[i]
   for(let r=0;r<=16;r++)for(let u=x-r;u<=x+r;u++)for(let v=z-r;v<=z+r;v++){
    if(!basinBounds(u,v)||!field.walk(u,v)||(r<16&&field.get(u,v)==='fire')||used.some(p=>p.x===u&&p.z===v))continue
    const pos={x:u,z:v};used.push(pos);return pos
   }
   throw Error('战场没有落点')
  })
  for(const a of sentries)a.visible=false
 }
 if(kind==='final'){
  if(flank){

    title='侧翼切入 · 绕开正面重甲'
  }else if(state.levelPaths.has('highwatch')){
   // The wind lift is the highest-risk, highest-payoff approach.  One
   // companion begins on the real mossy ledge, where the shared height rule
   // grants the expected reach and damage advantage.  Other party members
   // remain in the formation below, creating a meaningful split-position
   // decision instead of a flat opening bonus.

   title='风蚀高台 · 俯冲先手'
  }else title='遗迹守卫 · 侧后破甲'
 }
 if(state.currentLevel===5&&kind.startsWith('level1-')){
   // A full expedition shares the clearing with the wild creature. Keep
   // formation's legal, disjoint cells, moving only the guest to its nest.
   const x=Math.round(state.wild.position.x),z=Math.round(state.wild.position.z)
   const spot=kind==='level1-wild'?positions.enemies[0]:positions.party.at(-1)
   if(field.walk(x,z)&&![...positions.party,...positions.enemies].some(p=>p!==spot&&p.x===x&&p.z===z))Object.assign(spot,{x,z})
 }else if(kind.startsWith('level1-')){
   const x=Math.round(state.wild.position.x),z=Math.round(state.wild.position.z)
   const px=Math.round(player.position.x),pz=Math.round(player.position.z)
   positions.party[0]=px===x&&pz===z?{x:x-1,z}:{x:px,z:pz}
   if(kind==='level1-wild')positions.enemies[0]={x,z}
   else{
     positions.party[1]={x,z}
     const bank=z+(pz>=z?-1:1)
     positions.enemies=[{x:x-1,z:bank},{x:x+1,z:bank}]
     // Standing water at the edge of the nest conducts normal lightning.
     for(let i=x-1;i<=x+1;i++)if(!field.get(i,bank))field.set(i,bank,'water')
   }
 }
 state.battle={kind,title,logs:[],skill:null,pos:null,hover:null,targetId:null}
 high.visible=state.currentLevel===5&&state.levelPaths.has('highwatch')||state.currentLevel!==5&&!kind.startsWith('level1-')
 ledgeSteps.visible=high.visible
 positionLedge(state.currentLevel===5?9:Math.round(player.position.x)-4,state.currentLevel===5?7:Math.round(player.position.z)+2)
 document.body.classList.add('fighting')
 state.visibleBeforeBattle=[...wildActors,...Object.values(nodes)].filter(a=>a.visible)
 for(const a of [...state.visibleBeforeBattle,...followerActors])a.visible=false
 player.visible=kind==='final'
 if(kind==='final'){
  state.watchFrom=player.position.clone()
  player.position.set(11,0,9);player.rotation.y=Math.PI
 }
 frameCamera(true)
 tacticalBattle=createTacticalBattle({THREE,scene,player,party,enemies,positions,field,heightAt,levelId:kind,initialAP:kind==='level1-wild'?3:4,
 seals:kind==='final'?[{x:7,z:2,element:'火'},{x:15,z:2,element:'雷'}]:[],
 onLog:text=>state.battle?.logs.unshift(text),onEnd:finishTacticalBattle})
 renderBattle()
}
function finishTacticalBattle(won,bs){
 const b=state.battle
 if(won){
  // PP belongs to the recruited creature and survives the next encounter.
  // A failed attempt intentionally leaves the pre-battle loadout untouched,
  // so retrying remains a fair tactical reset instead of a hidden penalty.
  for(const c of state.creatures){
   const u=bs.units.find(v=>v.id===c.id)
   if(u)c.pp={...(c.pp||{}),...Object.fromEntries(Object.entries(u.pp||{}).filter(([key,value])=>key!=='basic'&&Number.isFinite(value)))}
  }
 }
 state.battle=null;tacticalBattle=null;player.visible=true
 if(b.kind==='final'&&state.watchFrom){
  const p=state.watchFrom
  if(state.elementTerrain.walk(p.x,p.z))player.position.set(p.x,heightAt(p.x,p.z),p.z)
 }
 // Preserve the physical ledge after an encounter only when the wind route
 // was actually opened. Leaving the level or replaying the route hides it.
 high.visible=state.currentLevel===5&&state.levelPaths.has('highwatch')
 ledgeSteps.visible=high.visible
 document.body.classList.remove('fighting');$('battle').classList.add('hidden');$('battle').replaceChildren()
 for(const a of followerActors)a.visible=true
 if(state.switching)return
 if(state.currentLevel===5)for(const a of state.visibleBeforeBattle)a.visible=true
 frameCamera(false);syncTerrain();processEvents(bs)
 if(state.currentLevel===5)state.scorchAt=elapsed+2
 const wave=state.survival?.wave
 state.stats.turns+=bs.round
 if(wave)state.stats.kills+=bs.units.filter(u=>u.team==='enemy'&&!u.hp).length
 if(!won){
 if(wave)return trialResult(false)
 if(b.kind==='thunderbend')return meetStag()
 if(b.kind==='final'){
  for(const a of sentries)a.visible=true
  if(b.retreat){
   state.guardCooldown=elapsed+1
   if(guardedAt(state.elementTerrain,player.position.x,player.position.z)){
    const steps=courtPath(state.elementTerrain,player.position,{x:11,z:9},'retreat')
    if(steps)state.walkOrder={steps,retreat:true}
   }
   updateHUD();return
  }
 }
 if(b.kind.startsWith('level1-')){
   if(state.currentLevel===1){for(const a of wildActors)a.visible=!a.userData.habitat&&!a.userData.storm;nodes.camp.visible=true}
   return showWildChoice(state.wild)
 }
 dialog('重新集结',b.retreat?'已撤退':'伙伴需要休息','<p>本场重试恢复全队生命。可以调整阵容再战。</p>',button('backLevels','关卡')+(state.currentLevel>1?button('edit','编队','secondary'):'')+button('retry','重新挑战','gold'))
 const retry=()=>{state.creatures.forEach(c=>c.hp=c.maxHp);startBattle(b.kind,state.levelPaths.has('hidden'))}
 $('retry').onclick=retry;$('backLevels').onclick=showLevelSelect
 if($('edit'))$('edit').onclick=()=>manage(retry)
 return
 }
 sound(380,880,.24)
 for(const c of state.creatures){
 const u=bs.units.find(u=>u.id===c.id)
 c.hp=wave?Math.min(c.maxHp,Math.max(Math.ceil(c.maxHp*.35),u.hp+20)):c.maxHp
 }
 if(wave){
 records.best=Math.max(records.best,wave);save()
 if(wave===waveCount)return trialResult(true)
 grow(50);reward('第 '+wave+' 波守住了 · +50 XP · 回复 20 生命',startSurvivalWave);return
 }
 if(b.kind==='thunderbend')return recruit(state.elementTerrain.bend.freed?'救助':'挑战')
 if(b.kind==='level1-wild')return recruit('挑战')
 if(b.kind==='level1-aid')return recruit('救助')
 if(b.kind==='final'){
  fieldGrowth('final-battle',35,'战术击退了遗迹守卫')
  state.released=bs.sealsWon?'双印共鸣 · 营救月茸':state.levelPaths.has('hidden')?'侧门突袭 · 营救月茸':'正面突破 · 营救月茸'
  nodes.ruin.visible=false;state.truce=false;state.levelProgress=95
  showToast('月茸从荆棘间探出头。',true);updateHUD();return
 }
 grow(55)
 if(b.kind==='level2')return reward('击破钢甲 · +55 XP',()=>completeLevel(2,'钢壳巨兽倒下了。'))
 const n=+b.kind.slice(-1);state.levelProgress=n*33
 reward('实验 '+n+' 完成 · +55 XP',()=>{
 if(n===3)return completeLevel(3,'完成三场元素试炼。')
 dialog('元素实验室　 /　 0'+(n+1),n===1?'寒溪':'风口',`<p>实验场仍在变化。观察地面和敌人的位置，再决定下一步。</p>`,
 button('edit','调整编队')+button('begin','保持阵容','gold'))
 const go=()=>startBattle('lab-'+(n+1))
 $('begin').onclick=go;$('edit').onclick=()=>manage(go)
 })
}
function trialResult(won){
 const s=state.stats
 const build=state.creatures.map(c=>`<p>${c.icon} ${c.name} Lv.${c.level}　${Object.entries(c.build||{}).map(([id,n])=>UPGRADE_OPTIONS.find(u=>u.id===id).name+' ×'+n).join(' / ')}</p>`).join('')
 dialog('回响试炼　 /　 '+$('timer').textContent,won?'守林成功':'止步第 '+state.survival.wave+' 波',`<p>击倒 ${s.kills}　回合 ${s.turns}　传导 ${s.chains} 次　击退 ${s.push} 次　燃烧伤害 ${s.fire}</p>${build}`,
 button('backLevels','关卡')+button('edit','更换阵容')+button('retry','再来一局','gold'))
 const ids=state.creatures.map(c=>c.id)
 $('retry').onclick=()=>startSurvival(ids,state.survival.styles);$('edit').onclick=()=>pickTrial(ids,()=>{});$('backLevels').onclick=showLevelSelect
}
const handled=new WeakSet()
function processEvents(bs){
 for(const e of bs.feedbackHistory){
 if(handled.has(e))continue
 handled.add(e)
 if(e.kind==='reaction'){state.stats.chains+=(e.chainCount||0);state.stats.fire+=(e.fireDamage||0)}
 if(e.kind==='knockback')state.stats.push++
 if(e.kind==='charge'){
  // A restrained impact kick gives collision weight without disturbing the
  // tactical camera's persistent target or the player's input.
  const strength=e.outcome==='hit'||e.outcome==='crash'?.42:.22
  state.cameraKick=Math.max(state.cameraKick||0,strength)
 }
 if(e.kind==='bolt'){
  state.stats.chains+=e.chainCount||0
  bendArt.flash({...e.pos,y:heightAt(e.pos.x,e.pos.z)},elapsed)
  surge.play(e.pos,{conduction:e.cells})
  sound(195,39,.44)
 }
 if(!e.pos)continue
 if(e.damage!=null){
 if(e.text.startsWith('燃烧')&&bs.units.find(u=>u.id===e.unitId)?.team==='enemy')state.stats.fire+=e.damage
 const t=document.createElement('strong');t.className='float-hit';t.textContent=e.damage?'-'+e.damage:'格挡'
 const {x,y}=project(e.pos,2);t.style.left=x+'px';t.style.top=y+'px';$('app').append(t);setTimeout(()=>t.remove(),860)
 sound(190,55,.19)
 }
 }
}
const locate=u=>({x:Math.round(u.mesh.position.x),z:Math.round(u.mesh.position.z)})
const battleStatusText=u=>{
 const labels={wet:'潮湿',burning:'灼烧',stunned:'麻痹',paralyzed:'麻痹',frozen:'冻结',offBalance:'失衡',breached:'破甲',exposed:'暴露'};
 const seen=new Set();
 return Object.entries(u?.statuses||{}).filter(([id,v])=>v?.turns&&!(id==='paralyzed'&&u.statuses?.stunned?.turns)&&!(id==='stunned'&&u.statuses?.frozen?.turns)).map(([id,v])=>{if(seen.has(id))return '';seen.add(id);return (labels[id]||id)+(v.turns>1?v.turns:'')}).filter(Boolean).join(' · ');
}
// Ground casts must still reach cells hidden behind an enemy label or model.
const groundAim=s=>s&&(s.id==='dash'||s.id==='bridge'||(s.element==='岩'&&s.id==='cast'))
function chargePreview(bs,plan){
 return plan?.chargeLine!==undefined?plan.chargeLine:bs.threats.find(t=>t.kind==='charge')
}
function chargeCue(line,name){
 if(line===undefined)return ''
 if(!line)return '冲锋中断'
 const loss=line.selfDamage?' · 守卫 −'+line.selfDamage:''
 const prefix=line.slide?'滑冲':'冲锋'
 if(line.outcome==='hit')return (line.friendly?'误撞':prefix)+' → '+name(line.targetId)+(line.damage?' −'+line.damage:' 格挡')+loss
 if(line.outcome==='fall')return '冲锋坠崖'
 if(line.lethal)return '撞墙 · 守卫倒下'
 if(line.outcome==='burn')return '冲锋 · 烈焰击倒'
 return (line.outcome==='crash'?'撞墙':prefix+'扑空')+loss+' · 破甲'
}
function renderBattle(){
 if(!tacticalBattle)return
 const bs=tacticalBattle.state,b=state.battle,el=$('battle'),u=bs.selected
 processEvents(bs);syncTerrain()
 const allies=bs.units.filter(v=>v.team==='player'),foes=bs.units.filter(v=>v.team==='enemy'&&v.hp)
 if(!foes.some(v=>v.id===b.targetId))b.targetId=foes.sort((a,c)=>u.mesh.position.distanceTo(a.mesh.position)-u.mesh.position.distanceTo(c.mesh.position))[0]?.id
 const skill=b.skill
 const name=id=>bs.units.find(v=>v.id===id)?.name
 const bolt=bs.threats.find(t=>t.kind==='storm')
 const threat=bolt?(bolt.blooms===2?'⚡ 双花齐鸣 · 雷缚将解除':(bolt.enemyId?'⚡ 落雷 · ':'⚡ 回合末 · ')+(bolt.hits.map(h=>(h.ally?'⚠ ':'')+name(h.id)+' −'+h.damage).join('　')||(bolt.enemyId?'已避开':'地面锁定'))):bs.threats.filter(t=>t.kind==='attack'||t.kind==='escape').map(t=>name(t.enemyId)+(t.kind==='escape'?' → 入水灭火':' → '+name(t.targetId)+' −'+t.damage)).join('　')
 // Keep the objective diegetic. The seals remain discoverable in the scene,
 // but the HUD should not announce the alternate solution up front.
 const goal=bs.seals.length?'沉眠水庭 · 遗迹营救':b.title
 const cast=i=>{const s=skillFor(u,i),key=s.key||s.id,maxPP=movePP(key);return {...s,maxPP,pp:u.pp?.[key]??maxPP}}
 // `pos` is the committed click target. `hover` is a read-only tactical
 // preview, so moving the mouse can teach the player without spending AP or
 // accidentally changing the action that is ready to commit.
 const previewPos=b.hover||b.pos
 const plan=previewPos?tacticalBattle.check(skill,previewPos):null
 const entering=plan?.path&&bolt&&!bolt.blooms&&bolt.cells.some(p=>p.x===plan.pos.x&&p.z===plan.pos.z)
 // Make the shared height rule legible before the player commits.  The ledge
 // already changes positions and damage, but a player should be able to read
 // that advantage while deciding whether to spend AP.  Keep the wording
 // observational so a blocked shot does not promise damage that line of sight
 // still prevents.
 const selectedHeight=heightAt(u.mesh.position.x,u.mesh.position.z)
 const seesLowGround=foes.some(v=>selectedHeight>heightAt(v.mesh.position.x,v.mesh.position.z)+.05)
 const elevationCue=seesLowGround?'高地 · 远眺':''
 // Keep the forecast grounded in the same tactical calculation that resolves
 // the action.  Previously the hit list replaced most of plan.text, which
 // hid high-ground, cover and matchup information exactly when the player was
 // deciding whether a position was worth spending AP on.
 const tacticalHints=[...new Set(String(plan?.text||'').replace(plan?.reaction?.text||'','').split(' · ').filter(part=>
  /高地|低地|掩护|效果拔群|效果减弱|正面减伤|正甲失效|侧后破甲|孤立|失衡|暴露|火区|断崖坠落|传导/.test(part)
 ))]
 const impact=plan?.reaction?.impact
 if(plan?.reaction?.slide)tacticalHints.push('冰滑 +'+plan.reaction.slide+' 格')
 if(impact)tacticalHints.push(impact.kind==='enemy'?'相撞 · 双方失衡':impact.breaks?'撞碎掩体':'撞墙 · 失衡')
 if(elevationCue&&!tacticalHints.includes(elevationCue))tacticalHints.push(elevationCue)
 const tacticalHintText=tacticalHints.length?'　'+tacticalHints.join(' · '):''
 const stride=!skill&&bs.preview.cells.find(p=>p.track)
 const preview=entering?plan.text+tacticalHintText+'　⚠ 落点有雷':plan?.reaction?.blooms===2?plan.reaction.text+tacticalHintText:plan?.ok&&plan.hits?.length?
  (plan.lock?'回合末 · ':'')+plan.hits.map(h=>(h.ally?'⚠ ':'')+name(h.id)+' −'+h.damage+(h.stun?' · 控制':'')+(h.moved&&!h.fall?' · '+(skill?.id==='gustpull'?'牵引':'击退')+(Math.abs(h.x-h.from.x)+Math.abs(h.z-h.from.z))+' 格':'')).join('　')+
  (plan.reaction?.conduction?.length?'　⚡ 传导':'')+(plan.reaction?.mist?.length?'　蒸雾':'')+tacticalHintText+(plan.seals?.length?'　印记共鸣':''):
  (plan?.text||(stride?stride.track+' · 金色区域 0 AP':!bs.ap?'行动点已用完':skill?'选择落点':''))+tacticalHintText
 const status=bs.ap+' / '+bs.maxAP+' AP'
 const helping=skill?.category==='支援'
 const ground=groundAim(skill)
 const hpBar=(v,loss=0)=>{
  const after=Math.max(0,v.hp-loss)
  return `<span class="health"><i style="width:${after/v.maxHp*100}%;background:${after<v.maxHp*.2?'#ff856b':after<v.maxHp*.5?'#ffcf66':'#74eab2'}"></i><i style="width:${(v.hp-after)/v.maxHp*100}%"></i></span>`
 }
 const skillDetail=skill?`<strong>${skill.element||'普通'} · ${skill.moveClass}</strong>　${skill.moveClass==='变化'?'':'威力 '+skill.damage+' · '}命中 ${skill.accuracy}% · ${skill.range} 格　${skill.desc}${skill.mentorId?' · '+skill.mentorName+'传授':''}`:''
 const targetLine=!skill||helping||ground?'':`<div class="target-lineup" aria-label="选择敌人">${foes.map(v=>{
  const hit=plan?.hits?.find(h=>h.id===v.id)
  return `<button data-target="${v.id}" class="cmd target-cmd ${plan?.targetId===v.id?'picked':''}"><b>${v.name}</b> <span>${v.hp}${hit?.damage?' → '+Math.max(0,v.hp-hit.damage):''} HP</span>${hpBar(v,hit?.damage)}</button>`
 }).join('')}</div>`
 el.classList.remove('hidden')
 const combatCue=[chargeCue(chargePreview(bs,plan),name),threat,elevationCue].filter(Boolean).join('　')||getCreatureProfile(u).passiveLabel
 el.innerHTML=`<div class="turn"><b>${goal}</b>　回合 ${bs.round}　<strong>${status}</strong><span class="danger">${combatCue}</span></div>
 <div class="dock">
 <div class="lineup">${allies.map(v=>`<button data-creature="${v.id}" class="cmd party-slot ${(helping?plan?.target===v:u===v)?'picked':''}" ${!v.hp?'disabled':''}>${portrait(v)}<span><b>${v.name}</b> Lv.${v.level||1}${v.shield?' 🛡'+v.shield:''}<small>${v.hp}/${v.maxHp} HP ${battleStatusText(v)}</small>${hpBar(v,plan?.selfDamage&&v===u?plan.selfDamage:plan?.hits?.find(h=>h.ally&&h.id===v.id)?.damage||0)}</span></button>`).join('')}</div>
 ${targetLine}
 <div class="lineup skill-lineup">${[0,1,2,3].map(i=>{
 const s=cast(i),empty=s.pp<=0,pp=s.pp===Infinity?'∞':s.pp+'/'+s.maxPP
 return `<button title="${s.desc}" data-element="${s.element||'none'}" data-move-class="${s.moveClass}" data-skill="${i}" class="cmd skill-cmd ${skill?.key===s.key?'picked':''}" ${empty||bs.ap<s.cost||s.id==='skybolt'&&bs.pendingBolt?'disabled':''}><b><em>${s.element||'无'}</em>${s.name}</b><span>${s.cost} AP</span><small>${s.moveClass}　${empty?'PP 耗尽':'PP '+pp}</small></button>`
 }).join('')}</div>
 ${skill?`<div class="skill-detail">${skillDetail}</div>`:''}
 <div title="${plan?.text||''}" class="forecast ${plan&&!plan.ok?'danger':''}">${helping?'选择接受支援的伙伴 · ':''}${preview}</div>
 <div class="orders"><details class="notice"><summary>${b.logs[0]||'战斗记录'}</summary><div class="battle-log">${b.logs.map(line=>`<div>${line}</div>`).join('')||'暂无行动'}</div></details>
 ${button('retreat','撤退','secondary')}${button('move',helping?'取消':'移动')}${button('endTurn','结束回合',!bs.ap?'gold':'')}${button('commit',skill?'施放':'前往','gold')}</div></div>`
 // A hover preview never commits by itself. The player must click the cell,
 // which clears `hover` and writes the formal target to `pos`.
 // `check` also refreshes the shared world preview used by the SVG overlay.
 // Do not run a second check while hovering, otherwise the HUD would describe
 // the hovered cell while the world line silently snapped back to the old
 // committed target.
 const committedPlan=b.hover?null:plan
 $('commit').disabled=!!b.hover||!committedPlan?.ok
 el.querySelectorAll('[data-creature]').forEach(x=>x.onclick=()=>{
  if(!helping)return selectUnit(x.dataset.creature)
  b.pos=locate(allies.find(v=>v.id===x.dataset.creature));renderBattle()
 })
 el.querySelectorAll('[data-target]').forEach(x=>x.onclick=()=>{
  const targetUnit=foes.find(v=>v.id===x.dataset.target)
  if(!targetUnit)return
  b.targetId=targetUnit.id
  if(skill){b.pos=locate(targetUnit);b.hover=null}
  renderBattle()
 })
 el.querySelectorAll('[data-skill]').forEach(x=>x.onclick=()=>{
 const s=cast(+x.dataset.skill)
 if(s.key===skill?.key){resetAim();return}
 b.skill=s;b.hover=null;tacticalBattle.previewSkill(s)
 const target=foes.find(v=>v.id===b.targetId)
 b.pos=['heal','shield','tideguard','stoneguard','moonheal'].includes(s.id)?locate(u):groundAim(s)?null:locate(target)
 renderBattle()
 })
 $('commit').onclick=()=>{
 if(!plan?.ok)return
 if(skill){callCreature(u);tacticalBattle.useSkill(skill,b.pos)}else tacticalBattle.moveTo(b.pos)
 if(tacticalBattle)resetAim()
 if(plan.reaction?.roll&&state.currentLevel===5) court.roll(plan.reaction.roll,heightAt)
 else if(state.currentLevel===5&&!plan.lock)surge.play(plan.pos,plan.reaction)
 }
 $('move').onclick=resetAim
 $('endTurn').onclick=()=>{tacticalBattle.endTurn();if(tacticalBattle)resetAim()}
 $('retreat').onclick=()=>{b.retreat=true;tacticalBattle.finish(false)}
 updateHUD()
}
function selectUnit(id){if(tacticalBattle.select(id))resetAim()}
function resetAim(){state.battle.skill=null;state.battle.pos=null;state.battle.hover=null;tacticalBattle.preview();renderBattle()}
function aim(pos,unit){
 const b=state.battle;if(!b||paused())return
 b.hover=null
 if(unit?.team==='player'&&b.skill?.id!=='skybolt'&&!['heal','shield','tideguard','stoneguard','moonheal'].includes(b.skill?.id))return selectUnit(unit.id)
 if(unit?.team==='enemy'){
  b.targetId=unit.id
  if(b.skill)b.pos=locate(unit)
 } else if(unit?.team==='player'&&b.skill&&['heal','shield','tideguard','stoneguard','moonheal'].includes(b.skill.id)) {
  b.pos=locate(unit)
 } else b.pos=unit&&!b.skill?null:pos
 renderBattle()
}


import {decorateGrove} from './src/grove.js'
const legacyStart=world.children.length
const updateGrove=decorateGrove(THREE,world)
legacyScenery.push(...world.children.slice(legacyStart))
const court=createCourt(world,high,ledgeSteps)
const spray=courtSpray(court.group)
const glints=trailGlints(court.group)
const surge=courtSurge(court.group,heightAt)
const goldRim=new THREE.DirectionalLight('#ffe0a4',1.55)
goldRim.position.set(9,6,3);court.group.add(goldRim)
const shadeTexture=document.createElement('canvas')
shadeTexture.width=shadeTexture.height=64
const ctx=shadeTexture.getContext('2d')
const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
gradient.addColorStop(0,'#0b1019da');gradient.addColorStop(.46,'#0b101983');gradient.addColorStop(1,'#0b101900')
ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
const shadowGeo=new THREE.PlaneGeometry(1.75,1.45)
const shadeMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadeTexture),transparent:true,depthWrite:false})
const shades=Array.from({length:12},()=>{
 const m=new THREE.Mesh(shadowGeo,shadeMat);m.rotation.x=-Math.PI/2;court.group.add(m);return m
})
const sentries=encounter('final',enemyCatalog).enemies.map((enemy,i)=>{
 const a=createCreatureAvatar(THREE,{...enemy,armor:i===0},{scale:i?.64:.76})
 a.position.set(guards[i].x,0,guards[i].z)
 a.userData.id='sentry';a.userData.label=enemy.name
 world.add(a);interactables.push(a);return a
})
const moon=createCreatureAvatar(THREE,creatureCatalog.moonhare,{scale:1.04})
moon.position.set(captive.x,0,captive.z)
moon.userData.id='moon';moon.userData.label='月茸'
world.add(moon);interactables.push(moon)
const stray=createCreatureAvatar(THREE,creatureCatalog.frosthorn,{scale:.85})
stray.position.set(spring.x,.08,spring.z)
Object.assign(stray.userData,{id:'spring',label:'霜角'})
stray.userData.ring.visible=false
world.add(stray);interactables.push(stray)
for(const a of [...sentries,moon]){a.userData.ring.visible=false;a.userData.parts.badge.visible=false}
nodes.ruin.position.copy(sentries[0].position)
nodes.ruin.clear()
rootGateActor.clear();boulderActor.clear()
runeDialActor.position.set(15,.04,2)
court.carve(runeDialActor,1.83);court.carve(overlookActor,.87)
function useCourt(enabled){
 surge.clear()
 for(const item of legacyScenery)item.visible=!enabled
 court.enable(enabled)
 for(const a of [...sentries,moon])a.visible=enabled
 document.body.classList.toggle('court',enabled)
 // Fade the far ridges to sky blue while retaining local contrast in the court.
 scene.background.set(enabled?'#a5cccf':'#183f3d')
 scene.fog=enabled?new THREE.Fog('#a5cccf',22,115):new THREE.Fog('#183f3d',52,190)
 sun.position.set(...(enabled?[12,16,-7]:[-12,22,10]))
 sun.intensity=enabled?4.1:1.6
 sun.shadow.camera.left=sun.shadow.camera.bottom=-22;sun.shadow.camera.top=sun.shadow.camera.right=22;sun.shadow.camera.updateProjectionMatrix()
 sun.target.position.set(...(enabled?[10,0,6]:[0,0,0]));sun.target.updateMatrixWorld()
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 hemi.color.set(enabled?'#c9e1ff':'#95c8c2');hemi.intensity=enabled?1.65:1.02
 controls.minDistance=enabled?4.5:8
 controls.maxDistance=enabled?420:96
 controls.maxPolarAngle=enabled?1.455:Math.PI*.44
 if(enabled){controls.target.set(11,1.5,5.5);camera.position.set(38,28,55)}
}
sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.04
const palette={water:'#3b96a2',ice:'#9ed9dc',fire:'#c84f2e',rock:'#78685d',vegetation:'#738f58',plank:'#80543b',vine:'#4f743f',river:'#246f78',gap:'#122327'}
const fireCone=new THREE.ConeGeometry(.19,1,5),fireGold=new THREE.MeshBasicMaterial({color:'#fff08d'}),fireOrange=new THREE.MeshBasicMaterial({color:'#ff9827'})
const tileGeo=new THREE.BoxGeometry(.98,1,.98)
const tiles=new Map()
let lastField,lastVersion
function syncTerrain(){
 const f=state.elementTerrain
 if(f===lastField&&lastVersion===f.version)return
 lastField=f;lastVersion=f.version
 if(state.currentLevel===5){
  for(const [,m] of terrainActors)m.removeFromParent()
  terrainActors.clear()
  wheelFed=millFed(f)
  reconcileCourt(f,state.levelPaths)
  rootGateActor.visible=f.get(12,4)==='vine'
  boulderActor.visible=f.get(8,4)==='rock'
  runeDialActor.visible=!state.levelPaths.has('rune')
  overlookActor.visible=!state.levelPaths.has('highwatch')
  court.sync(f,heightAt)
  if(state.truce)truceProgress()
  return
 }
 for(const [key,m] of terrainActors)if(m.name!==f.cells.get(key)){m.removeFromParent();terrainActors.delete(key)}
 for(const [key,t] of f.cells){
 if(!palette[t]||terrainActors.has(key))continue
 const [x,z]=key.split(',').map(Number)
 if(x<=-6&&x>=-10&&t==='river')continue
 const transparent=t==='water'||t==='ice'
 if(!tiles.has(t))tiles.set(t,new THREE.MeshStandardMaterial({color:palette[t],emissive:t==='fire'?'#a93827':t==='ice'?'#4bb7c1':'#000000',emissiveIntensity:t==='fire'?.35:t==='ice'?.2:0,roughness:t==='water'?.22:t==='ice'?.16:.86,metalness:t==='ice'?.08:0,transparent,opacity:t==='water'?.7:t==='ice'?.62:1}));
 let geometry=tileGeo, h=t==='rock'?1.25:t==='vine'?.8:t==='gap'?.025:.08
 if(t==='rock')geometry=new THREE.DodecahedronGeometry(.72,1)
 else if(t==='water'||t==='ice')geometry=new THREE.CircleGeometry(.49,24)
 else if(t==='vegetation')geometry=new THREE.ConeGeometry(.43,.62,6)
 else if(t==='plank')geometry=new THREE.BoxGeometry(.98,.18,.98)
 const m=new THREE.Mesh(geometry,tiles.get(t));m.name=t;
 if(t==='rock'){m.scale.set(1,.88,1);m.position.set(x,heightAt(x,z)+.62,z)}
 else if(t==='water'||t==='ice'){
  m.rotation.x=-Math.PI/2;m.position.set(x,heightAt(x,z)+.055,z)
  const ring=new THREE.Mesh(new THREE.RingGeometry(.22,.43,20),new THREE.MeshBasicMaterial({color:t==='ice'?'#d7ffff':'#b8fff2',transparent:true,opacity:t==='ice'?.48:.26,side:THREE.DoubleSide,depthWrite:false}));
  ring.position.y=.006;m.add(ring)
 }
 else if(t==='plank')m.position.set(x,heightAt(x,z)+.09,z)
 else m.position.set(x,heightAt(x,z)+h/2+.04,z)
 if(t==='fire'){
  for(let i=-1;i<=1;i++){
   const flame=new THREE.Mesh(fireCone,i===0?fireGold:fireOrange)
   flame.position.set(i*.25,3.3-i*i,.07*i);flame.scale.y=7-i*i*2
   m.add(flame)
  }
 }
 if(t!=='rock'&&t!=='water'&&t!=='ice'&&t!=='plank')m.scale.y=h
 world.add(m);terrainActors.set(key,m)
 }
}
function frameCamera(battle){
 const portrait=innerWidth/innerHeight<.94
 const center=player.position.clone()
 // Capture the current camera bearing before moving the target to the player.
 const prior=new THREE.Vector3().subVectors(camera.position,controls.target)
 if(state.currentLevel===5){
  const t=!!battle||!!fieldCast||surveying
  const overview=surveying&&!battle&&!fieldCast
  const angle=overview?0:t?Math.atan2(prior.x,prior.z):explorationYaw
  // Keep the team legible at walking distance. Survey mode owns the wide view.
  const d=overview?(portrait?180:248):t?Math.max(fieldCast?20:18,10/Math.min(1,innerWidth/innerHeight)):portrait?26:22
  if(t){
   if(battle&&state.battle?.kind==='thunderbend')center.set(bend.x,0,bend.z)
   if(battle&&state.battle?.kind==='final')center.set(11,0,5)
   if(battle){
    const shift=innerHeight<=560&&!portrait?4.5:0
    const back=portrait?2.8:state.battle?.kind==='thunderbend'&&!shift?3.05:1.2
    center.x+=Math.cos(angle)*shift+Math.sin(angle)*back
    center.z+=Math.cos(angle)*back-Math.sin(angle)*shift
   }
  }
  else {
   center.x-=Math.sin(angle)*3
   center.z-=Math.cos(angle)*3
   center.y+=1.22
  }
  const pitch=overview?1.16:t?.95:portrait?.65:.55
  controls.target.copy(center)
  camera.position.copy(center).add(new THREE.Vector3(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(d))
  controls.update();camera.updateMatrixWorld();return
 }
 if(!battle&&state.currentLevel===1)center.z-=1
 if(battle)center.z+=portrait?2.75:1.55
 if(battle&&innerHeight<=560&&!portrait)center.x+=3.5
 controls.target.copy(center)
 const distance=battle?Math.max(15,10/Math.min(1,innerWidth/innerHeight)):state.currentLevel===5?Math.max(12.5,9/Math.min(1,innerWidth/innerHeight)):Math.max(10,7/Math.min(1,innerWidth/innerHeight))
 // Keep the exploration bearing when the tactical view rises. Only pitch
 // changes for battle, so the transition does not spin the shared 3D space.
 const horizontal=Math.hypot(prior.x,prior.z)
 const hx=horizontal>.001?prior.x/horizontal:.32
 const hz=horizontal>.001?prior.z/horizontal:.77
 const pitch=battle?.82:.64, flat=battle?.59:.77
 camera.position.copy(center).add(new THREE.Vector3(hx*flat,pitch,hz*flat).normalize().multiplyScalar(distance))
 controls.update()
}
function releaseFollowers(){
 const resources=new Set()
 for(const a of followerActors){
  a.removeFromParent()
  a.traverse(node=>{if(node.geometry)resources.add(node.geometry);if(node.material)resources.add(node.material)})
 }
 for(const r of resources)r.dispose()
 followerActors=[]
}
function refreshFollowerActors(){
 releaseFollowers()
 followerActors=state.creatures.map((c,i)=>{
 record('seen',c.id)
 const a=createCreatureAvatar(THREE,c,{recruited:true,scale:state.currentLevel===5?.88:.78,position:player.position.clone().add(new THREE.Vector3((i-1)*1.3,0,1.6))})
 setCreatureEvolution(a,c.level);world.add(a);return a
 })
}
const wildlifeIds=['brookit','voltkit','galeowl','mossback','frosthorn','emberling','brookit','voltkit','galeowl','mossback','frosthorn','emberling']
// Wild partners are the first collection hook in the flagship. Keep their
// interaction range unchanged, but stage the opening trio in the approach
// meadow so their silhouettes read before the player reaches the court.
wildActors=createWildlife(THREE,world,wildlifeIds.map(id=>creatureCatalog[id]),{scale:1.25,positions:[
 [-1,0,15],[3,0,15],[7,0,17],[-30,0,18],[43,0,-18],[-31,0,39],
 [-270,0,-208],[348,0,-208],[-275,0,302],[366,0,302],[-296,0,82],[414,0,120]
]})
wildActors.forEach((a,i)=>{a.userData.wander.radius=i<3?.6:i<6?1.25:2.1;a.userData.label=['溪角','闪尾','风鸮','苔背','霜角','焰芽','远岸溪角','远岸闪尾','远岸风鸮','远岸苔背','远岸霜角','远岸焰芽'][i];a.userData.id='wildlife'})
const nesting=habitats.map(h=>{
 const c=imprint(cloneCreature(h.id),h)
 const a=createCreatureAvatar(THREE,c,{wild:true,scale:.92,position:new THREE.Vector3(h.x,0,h.z)})
 Object.assign(a.userData,{id:'wildlife',habitat:h,label:h.mark+' · '+c.name})
 world.add(a);return a
})
const stag=createCreatureAvatar(THREE,creatureCatalog.thunderhart,{wild:true,scale:1.22,position:new THREE.Vector3(bend.x,0,bend.z)})
Object.assign(stag.userData,{id:'wildlife',label:'霆枝鹿',storm:true})
stag.userData.ring.visible=false
world.add(stag)
wildActors.push(...nesting,stag)
const bendArt=createBendScenery(THREE,world)
function meetStag(){
 const c=creatureCatalog.thunderhart
 const free=state.elementTerrain.bend.freed
 state.wild=stag
 callCreature(c)
 if(free)return recruit('救助')
 dialog(bend.name,c.name,showcase(c,'枝角上缠着两缕金线。它挣扎时，两岸的铜花交替明灭。'),
  button('leave','退开','secondary')+button('challenge','迎击落雷')+button('lookAround','查看地形','gold'))
 $('leave').onclick=close
 $('challenge').onclick=()=>startBattle('thunderbend')
 $('lookAround').onclick=()=>{close();beginCast(active())}
}
function updateNests(dt){
 const f=state.elementTerrain
 for(const a of nesting){
  if(!a.visible)continue
  const u=a.userData,h=u.habitat,p=a.position
  if(p.distanceTo(player.position)>32)continue
  if(p.distanceTo(player.position)<9)u.met=true
  if(!u.free&&u.version!==f.version){
   u.version=f.version
   // A distant fire tick must not reset a rescue already in progress.
   if(!u.path?.length||u.path.some(q=>!f.walk(q.x,q.z)||f.get(q.x,q.z)==='fire')){
    u.path=escapePath(f,h,p)
    if(!u.path)u.waiting=false
    if(u.path&&(p.x!==Math.round(p.x)||p.z!==Math.round(p.z)))u.path.unshift({x:Math.round(p.x),z:Math.round(p.z)})
   }
  }
  if(u.path?.length){
   const step=u.path[0],dx=step.x-p.x,dz=step.z-p.z,d=Math.hypot(dx,dz),t=Math.min(1,dt*2.85/Math.max(.001,d))
   p.x+=dx*t;p.z+=dz*t;p.y=heightAt(p.x,p.z)
   a.rotation.y=Math.atan2(dx,dz);u.state='move'
   f.nestPositions.set(h.id,{x:Math.round(p.x),z:Math.round(p.z)})
   if(t===1)u.path.shift()
   if(!u.path.length){
    u.free=true;u.state='happy';u.happyTime=0
    spawnRecruitEffect(a,h.hue);callCreature(creatureCatalog[h.id])
    if(u.waiting&&p.distanceTo(player.position)<9)meetNest(a)
    u.waiting=false
   }
  }else{
   if(u.state==='move')u.state='idle'
   a.rotation.y=Math.atan2(player.position.x-p.x,player.position.z-p.z)
  }
  updateCreatureAvatar(a,elapsed,dt)
 }
}
Object.assign(nodes.wild.userData,{label:'藤桥 · 火 / 岩'})
nodes.river.userData.label='浅滩 · 水 / 冰';nodes.cliff.userData.label='风口 · 风';nodes.cave.userData.label='晶洞 · 终点'
function interactablesNow(){return [...wildActors,...interactables].filter(a=>a.visible)}
function near(){
 const p=player.position
 if(state.currentLevel===5){
  if(state.released)return moon
  if(state.truce&&!fireSites.some(v=>v.visible)&&p.distanceTo(nodes.ruin.position)<7.5)return nodes.ruin
  if(p.distanceTo(moon.position)<1.98&&p.z<2.5)return moon
  const choices=interactablesNow().filter(a=>!sentries.includes(a)&&p.distanceTo(a.position)<(a===stag?6.5:a.userData.attuned?3:a.userData.habitat?(a.userData.free?9:6.5):a===moon?1.95:a===nodes.ruin?3:a.userData.id==='outer-landmark'?2.8:2.2))
  return choices.sort((a,b)=>p.distanceTo(a.position)-p.distanceTo(b.position))[0]
 }
 return interactablesNow().filter(a=>p.distanceTo(a.position)<5).sort((a,b)=>p.distanceTo(a.position)-p.distanceTo(b.position))[0]
}
const homeSite={position:new THREE.Vector3(10,0,10),userData:{label:'沉眠水庭'}}
function walkToSite(a){
 const f=state.elementTerrain,watched=!state.released&&!state.truce
 if(a===stag){
  const apron=atBend(0,5)
  const steps=courtPath(f,player.position,apron,watched)||courtPath(f,player.position,apron,watched,true)
  if(!steps)return showToast('去路被挡住了。')
  state.walkOrder={steps,site:true,nest:a}
  return
 }
 const h=a.userData.habitat
 if(h){
  const apron={x:h.x+1,z:h.z+5}
  const steps=(a.userData.free&&courtPath(f,player.position,a.position,watched,true))||courtPath(f,player.position,apron,watched)||courtPath(f,player.position,apron,watched,true)
  if(!steps)return showToast('去路被挡住了。')
  state.walkOrder={steps,site:true,nest:a}
  return
 }
 // Stop on the camera side of a large shrine, outside its rings or roots.
 const apron={x:a.position.x-1,z:a.position.z+2}
 const shrine=a.userData.outerKind&&Math.hypot(a.position.x,a.position.z)>150
 const steps=(shrine&&f.walk(apron.x,apron.z)&&f.get(apron.x,apron.z)!=='fire'
  ?courtPath(f,player.position,apron,watched):null)??courtPath(f,player.position,a.position,watched,true)
 if(!steps)return showToast('去路被挡住了。')
 state.walkOrder={steps,site:true,target:a===homeSite?null:a}
}
function interact(a=near()){
 if(paused()||state.battle||fieldCast||state.crossing||state.glide)return
 state.walkOrder=null
 if(sentries.includes(a))a=nodes.ruin
 if(a===stag)return surveying||player.position.distanceTo(a.position)>6.5?walkToSite(stag):meetStag()
 if(a?.userData.habitat){
  if(surveying||player.position.distanceTo(a.position)>(a.userData.free?9:6.5))return walkToSite(a)
  return meetNest(a)
 }
 if(a&&state.currentLevel===5&&['wildlife','outer-landmark'].includes(a.userData.id)&&player.position.distanceTo(a.position)>3){
  return walkToSite(a)
 }
 if(a===stray)return meetStray()
 if(a===moon){
  if(player.position.distanceTo(a.position)>2||(!state.released&&player.position.z>=2.5)){
   if(state.released||!state.truce){
    const steps=courtPath(state.elementTerrain,player.position,moon.position,!state.released,true)
    if(steps){state.walkOrder={steps,target:moon};return}
    return showToast('去路被挡住了。')
   }
   return showToast('月茸向后缩了缩。')
  }
  if(state.released)return rescue(state.released)
  if(!state.truce&&player.position.z<2.5)return rescue((state.infiltration||'侧门突袭 · 潜入后庭')+'，营救月茸')
  return showFinalApproach()
 }
 if(!a||player.position.distanceTo(a.position)>(a===nodes.ruin?7.5:5))return showToast('向目标靠近一些')
 if(a.userData.id==='wildlife')showWildChoice(a)
 else if(a===nodes.camp)showCamp()
 else if(state.currentLevel===4)cross(a)
 else if(state.truce&&a.userData.id==='fireSite')quench(a)
 else if(state.truce&&a===nodes.ruin){
  if(fireSites.some(v=>v.visible))return showFinalApproach()
  rescue(state.elementTerrain.millMode==='flood'&&hearths.every(p=>state.elementTerrain.get(p.x,p.z)==='water')?'回潮 · 引水守林，和平营救月茸':'守林之约 · 扑灭火种，和平营救月茸')
 }
 else if(state.currentLevel===5&&(a===rootGateActor||a===runeDialActor||a===boulderActor||a===overlookActor||a.userData.id==='outer-landmark'))useFlagshipLandmark(a)
 else if(state.currentLevel===5&&a===nodes.ruin)showFinalApproach()
}
function updateHUD(){
 $('xpTotal').textContent=state.creatures.reduce((a,c)=>a+(c.level-1)*100+c.xp,0)
 const l=LEVELS[state.currentLevel-1]
 $('questText').textContent=l?l.title+' · '+(state.route?'前往对岸晶洞领取奖励':l.goal):'回响生存 · 第 '+state.survival.wave+' / 5 波'
 if(state.currentLevel===5)$('questText').textContent=state.released?'月茸 · 等待回应':'沉眠水庭　◇　营救月茸'
 if(state.truce)$('questText').textContent=fireSites.some(v=>v.visible)?'守林之约 · 熄灭火种':'守林之约 · 返回守卫身边'
 $('questProgress').style.width=(l?Math.max(8,state.levelProgress):state.survival.wave*20)+'%'
 $('roster').innerHTML=state.creatures.map(c=>{const moves=(c.skills||[]).map((_,i)=>skillFor(c,i));const moveNames=moves.map(s=>s.name).join(' · ');const moveIcons=moves.map(s=>`<span title="${s.name}">${s.icon}</span>`).join('');const profile=getCreatureProfile(c);return `<button title="${c.name}　${c.type}系　${profile.role||''}　${moveNames}" data-element="${c.type}" class="creature-card ${c.id===state.activeId?'active':''}" data-id="${c.id}"><div class="creature-top">${portrait(c)} <b>${c.name}</b></div><div class="creature-type">${c.type}系 · ${roles[c.type]}</div><div class="mini-bar"><span style="width:${c.hp/c.maxHp*100}%;background:${c.color}"></span></div><div class="creature-level">Lv.${c.level} · ${c.xp} XP</div><div class="creature-moves" aria-label="四个招式">${moveIcons}</div><div class="bond-line">${bondHearts(c)}</div></button>`}).join('')+([4,5].includes(state.currentLevel)?button('editTeam','编队'):'')+((state.currentLevel===5&&state.creatures.some(c=>c.level>=2))?button('recallMoves','招式回忆','secondary'):'')
 $('roster').querySelectorAll('[data-id]').forEach(x=>x.onclick=()=>{state.activeId=x.dataset.id;const c=active();if(state.currentLevel===5){updateHUD();return beginCast(c)}showToast(c.name+' · '+getCreatureProfile(c).passiveLabel);updateHUD()})
 const edit=$('roster').querySelector('#editTeam');if(edit)edit.onclick=()=>{clearCast();if(!state.crossing)manage(()=>{})}
 const recall=$('roster').querySelector('#recallMoves');if(recall)recall.onclick=e=>{e.stopPropagation();clearCast();showMoveLibrary(()=>{})}
}
const project=(p,dy=0)=>{
 const v=new THREE.Vector3(p.x,(p.y??heightAt(p.x,p.z))+dy,p.z).project(camera)
 return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}
}
const labels=new Map()
let rangeShape=null
const aimSvg=document.createElementNS('http://www.w3.org/2000/svg','svg')
$('world-labels').append(aimSvg)
function drawLabels(){
 const bs=tacticalBattle?.state,b=state.battle
 // Show nearby landmarks so the player can read the terrain around them. Far
 // landmarks remain unlabelled until discovered by walking closer.
 const resonant=s=>b?.skill?.element===s.element&&b.skill.category!=='支援'&&!groundAim(b.skill)
 const nearbySeals=bs?.selected?bs.seals.filter(s=>s.active||resonant(s)||Math.hypot(s.x-bs.selected.mesh.position.x,s.z-bs.selected.mesh.position.z)<4):[]
 // Exploration should be read from silhouettes and movement first. Keep only
 // a nearby wild creature discoverable in-world. Landmark names are reserved
 // for the contextual interaction card, while combat keeps unit labels.
 const scouting=surveying&&!bs&&!fieldCast&&state.currentLevel===5
 const blooms=scouting?nesting.filter(a=>a.visible&&(a.userData.met||player.position.distanceTo(a.position)<116)):[]
 // Keep the basin large and quiet. A landmark earns a label only after the
 // ranger has come close enough to read its silhouette. Once discovered it
 // stays in the survey view, so returning players can plan a different route.
 const revealedLandmarks=scouting?outerLandmarks.filter(a=>{
  if(player.position.distanceTo(a.position)<130)a.userData.revealed=true
  return a.userData.revealed
 }):[]
 const list=paused()||fieldCast?[]:scouting?[homeSite,...revealedLandmarks,...blooms,...(stag.visible?[stag]:[])]:bs?[...bs.units.filter(u=>u.hp&&(u.team==='enemy'||(u===bs.selected&&!groundAim(b.skill)))),...nearbySeals]:interactablesNow().filter(a=>a.userData.id==='wildlife'&&player.position.distanceTo(a.position)<(a.userData.habitat||a===stag||a.userData.attuned?9:5))
 const taken=[]
 const banner=bs&&!paused()&&$('battle').querySelector('.turn')?.getBoundingClientRect()
 const aimPos=b?.hover||b?.pos
 const plan=bs&&aimPos&&!paused()?bs.preview.check:null
 // Keep projected landings visible, especially for a push away from the camera.
 for(const hit of plan?.hits||[])if(hit.moved)taken.push({...project(hit,.2),w:38})
 if(plan?.reaction?.impact)taken.push({...project(plan.reaction.impact,.42),w:32})
 // Reserve the actual controls, including the roster that switches corners
 // on touch devices. Map destinations may share the same screen edge.
 const avoid=scouting?['roster','joystick','mobile-interact','interaction'].map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height):[]
 for(const [a,label] of labels)if(!list.includes(a)){label.remove();labels.delete(a)}
 for(const a of list){
 const seal=bs&&bs.seals.includes(a)
 let el=labels.get(a)
 if(!el){
 el=document.createElement('button');el.className='tag';$('world-labels').appendChild(el);labels.set(a,el)
 el.onclick=()=>surveying&&!bs?walkToSite(a):seal?aim({x:a.x,z:a.z}):bs?aim(locate(a),a):interact(a)
 if(seal)el.dataset.seal=a.element
 if(bs&&a.team==='player'){el.style.pointerEvents='none';el.tabIndex=-1}
 }
 const p=seal?project(a,.1):project(bs?a.mesh.position:a.position,a.storm?2.95:a===stag?3.3:bs?1.65:1.93)
 const enemy=bs&&a.team==='enemy'
 if(enemy)el.style.pointerEvents=groundAim(b.skill)?'none':''
 const locked=bs&&(enemy?a.id===b.targetId:a===bs.selected)
 const h=a.userData?.habitat
 const hit=enemy&&plan?.hits?.find(v=>v.id===a.id)
 const forecast=hit?(hit.fall?'坠崖':hit.lethal?'击倒':Math.max(0,a.hp-hit.damage)+(hit.stun?' · 控':hit.impactDamage?' ✦':'')):''
 const txt=!scouting&&a===stag&&state.elementTerrain.bend?.freed?'霆枝鹿 · 伸出手':scouting&&a===stag?'⚡ '+bend.name:scouting&&h?'✿ '+h.name:scouting?(a.userData.label.startsWith('已回应')?'✓ ':'◇ ')+(a.userData.baseLabel||a.userData.label).split(' · ')[0].replace('远端',''):seal?(a.active?'✓ ':'◇ ')+a.element+'印':bs?(enemy?a.name+' '+a.hp+(hit?' → '+forecast:battleStatusText(a)?' · '+battleStatusText(a):''):a.name):(a.userData.attuned?'✦ ':'')+a.userData.label
 if(txt!==el.textContent)el.textContent=txt
 el.className='tag'+(enemy?' foe':'')+(locked?' locked':'')
 if(a===stag||a.userData?.attuned)el.style.color=el.style.borderColor='#ffe489'
 if(h){
  el.style.color=h.hue;el.style.borderColor=h.hue
  el.style.boxShadow='0 0 14px '+h.hue+'66'
 }
 const w=el.offsetWidth
 const x=Math.max(w/2+4,Math.min(innerWidth-w/2-4,p.x))
 let y=scouting?Math.max(78,Math.min(innerHeight-22,p.y)):Math.max(28,p.y)
 const gap=Math.max(27,el.offsetHeight+2)
 const overlaps=v=>(banner&&x+w/2>banner.left-2&&x-w/2<banner.right+2&&
  v-20<banner.bottom+2&&v+gap-20>banner.top-2)||taken.some(q=>Math.abs(x-q.x)<(w+q.w)/2+2&&Math.abs(v-q.y)<gap)
 if(scouting){
  const room=v=>v>=74&&v<=innerHeight-18&&!overlaps(v)&&
   !avoid.some(r=>x+w/2>r.left-3&&x-w/2<r.right+3&&v+gap-18>r.top&&v-22<r.bottom)
  for(let d=0;d<innerHeight;d+=6){
   if(room(y+d)){y+=d;break}
   if(room(y-d)){y-=d;break}
  }
 }else{
  // When the upper row is full, use the next free row below the unit.
  const origin=y
  while(y>=25&&overlaps(y))y-=gap
  if(y<25){
   y=origin
   while(overlaps(y))y+=gap
  }
 }
 taken.push({x,y,w})
 el.style.transform=`translate(${Math.round(x-w/2)}px,${Math.round(y-20)}px)`
 }
 let svg=''
 if(surveying&&!fieldCast&&!bs&&!paused()){
  const here=project(player.position,.18)
  svg+='<circle cx="'+here.x+'" cy="'+here.y+'" r="6" fill="#ffd56b" stroke="#16352e" stroke-width="2"/>'
  const danger=[],f=state.elementTerrain
  if(!state.released&&!state.truce)for(let x=8;x<=15;x++)for(let z=1;z<=4;z++)
   if(f.walk(x,z)&&guardedAt(f,x,z))danger.push({x,z})
  svg+=footprint(danger,project,'#ff9271',.16)
  const path=state.walkOrder?.steps||(hoverRoute?.version===f.version&&hoverRoute.steps)
  if(path?.length){
   const dots=[player.position,...path].map(p=>project(p,.13))
   const end=dots.at(-1)
   svg+='<polyline points="'+dots.map(p=>Math.round(p.x)+','+Math.round(p.y)).join(' ')+'" stroke="#ffecac" stroke-dasharray="5 6" stroke-linecap="round" stroke-width="3" fill="none"/><circle cx="'+end.x+'" cy="'+end.y+'" r="8" fill="none" stroke="#ffecac" stroke-width="2"/>'
  }
 }
 if(fieldCast&&!paused()){
  const {reaction,target}=fieldCast
  const groups=new Map()
  for(const cell of reaction?.cells||[]){
   if(!groups.has(cell.value))groups.set(cell.value,[])
   groups.get(cell.value).push(cell)
  }
  const tint={water:'#54dbf7',ice:'#b6f8ff',rock:'#e2c585',fire:'#ffa05b',landing:'#8efaca'}
  for(const [type,cells] of groups)svg+=footprint(cells,project,tint[type]||'#ffe9a9',.27)
  svg+=footprint(reaction?.conduction,project,'#ffe986',.24)
  svg+=reactionOverlay(reaction,project)
  if(target)svg+=footprint([target],project,groups.size||reaction?.mist?.length||fieldCast.initiate?'#fffbd8':'#ff9682',fieldCast.locked?.35:.15)
 }
 if(bs&&!paused())for(const bolt of bs.threats){
  if(bolt.kind!=='storm')continue
  const color=bolt.blooms===2?'#62ffdd':bolt.enemyId||bolt.hits.some(h=>h.ally)?'#ff7955':'#ffdc54'
  svg+=footprint(bolt.cells,project,color,.28+.08*Math.sin(elapsed*5))
  const p=project(bolt.position,.25)
  svg+='<ellipse cx="'+p.x+'" cy="'+p.y+'" rx="23" ry="16" fill="none" stroke="#fff8a3" stroke-width="3"/>'
 }
 if(bs&&!paused())for(const seal of bs.seals){
  const p=project(seal,.18),color=seal.active?'#8ef0be':seal.element==='火'?'#ff9364':'#ffe272'
  const tag=labels.get(seal)
  if(!tag){
   // A quiet inlay remains visible before the team discovers the rune.
   svg+=`<g transform="translate(${p.x} ${p.y}) scale(1 .76)" stroke="${color}" stroke-width="2"><circle r="12" fill="#122d30" fill-opacity=".72"/><path d="M0 -8L6 0L0 8L-6 0Z" fill="none"/></g>`
   continue
  }
  tag.style.color=tag.style.borderColor=color
  tag.style.pointerEvents=seal.active?'none':'auto'
  svg+=`<ellipse cx="${p.x}" cy="${p.y}" rx="18" ry="12" stroke="${color}" stroke-width="3" fill="${color}" fill-opacity=".35"/>`
 }
 if(bs&&!paused()&&state.currentLevel===5){
  // On sunlit water a pale tile fill alone disappears. Trace the exterior
  // of the actual reachable cells and leave the centre open for targeting.
  const range=bs.preview
  const color=range.mode==='move'?'#47fbc2':'#ffe491'
  const key=[innerWidth,innerHeight,!!aimPos,...camera.matrixWorld.elements].join(',')
  if(rangeShape?.cells!==range.cells||key!==rangeShape.key)
   rangeShape={cells:range.cells,key,svg:footprint(range.cells,project,color,aimPos?.035:.085)+footprint(range.cells.filter(p=>p.track),project,'#ffda62',.36)}
  svg+=rangeShape.svg
 }
 const rush=bs&&!paused()&&chargePreview(bs,plan)
 if(rush?.cells.length){
  const danger=rush.outcome==='hit'&&!rush.friendly
  const tint=danger?'#ff5246':'#ffc446'
  svg+=footprint(rush.cells,project,tint,.33)
  let prev=project(rush.from,.22)
  for(const cell of rush.cells){
   const next=project(cell,.22),dx=next.x-prev.x,dy=next.y-prev.y
   const t=.44+.4*((elapsed*1.75)%1)
   const scale=Math.min(1,Math.hypot(dx,dy)/25)
   svg+='<g transform="translate('+(prev.x+t*dx)+' '+(prev.y+t*dy)+') rotate('+Math.atan2(dy,dx)*180/Math.PI+') scale('+scale+')" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M-3 -7L3 0L-3 7" stroke="#531e19" stroke-width="6"/><path d="M-3 -7L3 0L-3 7" stroke="'+(danger?'#ffae92':'#ffe682')+'" stroke-width="3"/></g>'
   prev=next
  }
 }
 if(plan){
 if(plan?.lock)svg+=footprint(plan.reaction.cells,project,plan.hits.some(h=>h.ally)?'#ff7955':'#ffdc54',.38)
 svg+=reactionOverlay(plan?.reaction,project)
 const line=(p,q,col)=>{const a=project(p,.2),v=project(q,.2)
 return `<line x1="${a.x}" y1="${a.y}" x2="${v.x}" y2="${v.y}" stroke="${col}" stroke-width="3" stroke-dasharray="6 4"/><circle cx="${v.x}" cy="${v.y}" r="11" fill="none" stroke="${col}" stroke-width="3"/>`}
 if(!plan?.lock)for(const tile of plan?.reaction?.cells||[]){
  const color=palette[tile.value]||'#fff5ba'
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>{
    const p=project({x:tile.x+dx*.46,y:heightAt(tile.x,tile.z),z:tile.z+dz*.46},.16)
    return Math.round(p.x)+','+Math.round(p.y)
  })
  svg+=`<polygon points="${points.join(' ')}" fill="${color}" fill-opacity=".32" stroke="${color}"/>`
 }
 if(plan?.path){
  let from=bs.selected.mesh.position
  for(const step of plan.path){svg+=line(from,step,'#ffea89');from=step}
 }else{
  const from=locate(bs.selected)
  const obstruction=!plan?.ok&&b.skill&&state.elementTerrain.blocker(from,aimPos)
  if(obstruction){
   const [x,z]=obstruction.split(',').map(Number)
   svg+=line(from,{x,z},'#ff8070')+footprint([{x,z}],project,'#ff8070',.28)
  }else svg+=line(bs.selected.mesh.position,aimPos,plan?.ok?'#ffea89':'#ff655b')
 }
 const impact=plan?.reaction?.impact
 if(impact){
  const end=plan.hits.find(h=>h.direct)
  if(end)svg+=line(end,impact,'#ffa162')
  const {x,y}=project(impact,.42)
  svg+=`<path d="M${x-8} ${y-8}l16 16m-16 0l16 -16" stroke="#ffbe68" stroke-linecap="round" stroke-width="4"/>`
 }
 for(const hit of plan.hits||[]){
  if(hit.moved){
   const p=project(hit.from,.2),q=project(hit,.2)
   const tint=hit.fall?'#ff7553':plan.reaction?.slide?'#81faff':'#fff2b6'
   const angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
   svg+=`<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="#12363a" stroke-width="7" opacity=".8"/>
   <path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="${tint}" stroke-width="3.5" stroke-linecap="round"/>
   <g transform="translate(${q.x} ${q.y}) rotate(${angle})">
    <circle r="13" fill="#16383f" stroke="${tint}" stroke-width="2"/>
    <path d="M8 0L-6 -8L-3 0L-6 8Z" fill="${tint}"/>
   </g>`
  }else if(!plan.lock&&!impact&&plan.hits.length>1&&!plan.reaction?.conduction?.length)svg+=line(aimPos,hit,'#9df5ff')
 }
 }
 if(aimSvg._last!==svg){aimSvg.innerHTML=svg;aimSvg._last=svg}
}
const joystick=$('joystick'),stick=$('joystick-stick')
let axis={x:0,y:0},finger=null,tap=null
function resetInput(){
 state.walkOrder=null
 finger=null;axis={x:0,y:0};stick.style.transform='none';tap=null
 for(const k in keys)keys[k]=false
}
function drag(e){
 if(e.pointerId!==finger)return
 const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 const limit=r.width*.34,distance=Math.hypot(x,y),scale=Math.max(1,distance/limit)
 // Keep the virtual stick inside the physical gate.  This prevents diagonal
 // dragging from becoming faster than cardinal dragging on touch screens.
 axis={x:x/(limit*scale),y:y/(limit*scale)}
 stick.style.transform=`translate(${axis.x*limit}px,${axis.y*limit}px)`
}
joystick.onpointerdown=e=>{
 if(finger!==null||e.button!==0)return
 e.preventDefault();e.stopPropagation();finger=e.pointerId
 // Safari can reject capture during an interrupted touch sequence. The
 // document fallback below keeps the stick responsive when that happens.
 try{joystick.setPointerCapture(finger)}catch{}
 drag(e)
}
joystick.onpointermove=e=>{e.preventDefault();e.stopPropagation();drag(e)}
for(const evt of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(evt,e=>{e.preventDefault();e.stopPropagation();if(e.pointerId===finger)resetInput()})
window.addEventListener('pointermove',e=>{
 if(e.pointerId!==finger)return
 e.preventDefault()
 drag(e)
},{passive:false})
window.addEventListener('pointerup',e=>{
 if(e.pointerId!==finger)return
 e.preventDefault();resetInput()
},{passive:false})
window.addEventListener('pointercancel',e=>{
 if(e.pointerId!==finger)return
 e.preventDefault();resetInput()
},{passive:false})
// A second thumb on the action button does not synthesize a click while steering.
$('mobile-interact').onpointerup=e=>{
 if(e.pointerType!=='touch'||e.isPrimary)return
 if(e.currentTarget.contains(document.elementFromPoint(e.clientX,e.clientY)))interact()
}
$('mobile-interact').onclick=()=>interact()
window.addEventListener('blur',resetInput);document.addEventListener('visibilitychange',resetInput)
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 if(e.repeat)return
 if(k==='escape'&&fieldCast)return clearCast()
 if(k==='escape'||k==='l'){
 if(!menu.classList.contains('hidden'))$('resume')?.click()
 else if(!paused())showLevelSelect()
 return
 }
 if(paused())return
 if(k==='v'&&state.currentLevel===5&&!state.battle){$('survey').click();return}
 keys[k]=true
 if(state.battle){
 if(['1','2','3'].includes(k))$('battle').querySelectorAll('[data-creature]')[+k-1]?.click()
 if(k==='e')$('commit').click()
 if(k===' '){e.preventDefault();$('endTurn').click()}
 }else if(['1','2','3'].includes(k)&&state.currentLevel===5)$('roster').querySelectorAll('[data-id]')[+k-1]?.click()
 else if(k==='e')fieldCast?$('applyCast').click():interact()
})
window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false)
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);frameCamera(!!state.battle)})
const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0)
function groundPoint(){
 return (high.visible&&ray.intersectObject(high)[0]?.point)||ray.ray.intersectPlane(plane,new THREE.Vector3())
}
function clearBattleHover(){
 if(!state.battle?.hover)return
 state.battle.hover=null
 renderBattle()
}
function updateBattleHover(e){
 const b=state.battle
 if(!b||!tacticalBattle||e.pointerType!=='mouse'||e.buttons||paused())return
 camera.updateMatrixWorld();high.updateMatrixWorld()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const p=groundPoint()
 if(!p)return clearBattleHover()
 const x=Math.round(p.x),z=Math.round(p.z),bounds=tacticalBattle.state.bounds
 if(bounds&&(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ))return clearBattleHover()
 if(b.hover?.x===x&&b.hover?.z===z)return
 b.hover={x,z}
 renderBattle()
}
canvas.addEventListener('pointerleave',()=>{hoverRoute=null;clearBattleHover()})
canvas.addEventListener('pointermove',e=>{
 hoverRoute=null
 if(state.battle){updateBattleHover(e);return}
 if(e.pointerType!=='mouse'||e.buttons||paused()||state.battle||state.currentLevel!==5||(!fieldCast&&!surveying))return
 if(fieldCast?.locked)return
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const p=groundPoint()
 if(!p)return
 const x=Math.round(p.x),z=Math.round(p.z)
 if(fieldCast){
  if(fieldCast.target?.x!==x||fieldCast.target?.z!==z){
   targetCast({x,z})
   $('applyCast').disabled=true
  }
 }else if(!state.walkOrder&&basinBounds(x,z)){
  const f=state.elementTerrain
  hoverRoute={version:f.version,steps:courtPath(f,player.position,{x,z},!state.released&&!state.truce)}
 }
})
canvas.addEventListener('pointerdown',e=>{tap=e.button===0&&e.isPrimary?e:null})
canvas.addEventListener('pointercancel',()=>tap=null)
canvas.addEventListener('pointerup',e=>{
 if(!tap||tap.pointerId!==e.pointerId||Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>7||paused())return
 tap=null
 camera.updateMatrixWorld();high.updateMatrixWorld()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 if(fieldCast){
  const p=groundPoint()
  if(p){fieldCast.locked=true;targetCast({x:Math.round(p.x),z:Math.round(p.z)})}
  return
 }
 const units=tacticalBattle?.state.units.filter(u=>u.hp>0)
 const targets=units?.map(u=>u.mesh)||interactablesNow()
 let hit=ray.intersectObjects(targets,true)[0]?.object
 while(hit&&!targets.includes(hit))hit=hit.parent
 if(!units&&state.currentLevel===5){
  state.walkOrder=null
  if(!hit){
   const ground=groundPoint()
   if(!ground)return
   const x=Math.round(ground.x),z=Math.round(ground.z)
   if(x===12&&z===4&&rootGateActor.visible)return interact(rootGateActor)
   if(x===8&&z===4&&boulderActor.visible)return interact(boulderActor)
   const steps=courtPath(state.elementTerrain,player.position,ground,!state.released&&!state.truce)
   if(steps)state.walkOrder={steps}
   return
  }
 }
 if(units&&state.battle.skill&&tacticalBattle.state.seals.length){
  // A model can obscure a matching floor rune. Honor the actual tile
  // if the shared forecast says the cast activates it.
  const p=groundPoint()
  const seal=p&&tacticalBattle.state.seals.find(s=>s.x===Math.round(p.x)&&s.z===Math.round(p.z))
  if(seal&&tacticalBattle.check(state.battle.skill,seal).seals.length)return aim({x:seal.x,z:seal.z})
 }
 if(hit){
 if(!units)return interact(hit)
 const u=units.find(v=>v.mesh===hit),skill=state.battle.skill
 // A tail or horn can overlap the centre of a different, usable tile.
 // Keep body clicks for switching allies and give the grid its centre back.
 const ground=groundPoint()
 if(ground&&(!skill||groundAim(skill)||u.team==='player'&&skill.category!=='支援')){
  const cell={x:Math.round(ground.x),z:Math.round(ground.z)}
  const pick=project(cell),body=project(u.mesh.position,.58)
  const dist=p=>Math.hypot(p.x-e.clientX,p.y-e.clientY)
  if((groundAim(skill)||dist(pick)<dist(body))&&tacticalBattle.check(skill,cell).ok)return aim(cell)
 }
 return aim(locate(u),u)
 }
 const v=new THREE.Vector3()
 if(units){
   const ledge=high.visible&&ray.intersectObject(high)[0]
   if(ledge)v.copy(ledge.point)
   else if(!ray.ray.intersectPlane(plane,v))return
   aim({x:Math.round(v.x),z:Math.round(v.z)})
 }
})


// --- V0.5 runtime loop ---
let elapsed=0,lastFrame=performance.now(),lastInteractionId='',lastTimer=-1
function updateInteraction(){
  const a=near(), panel=$('interaction')
  if(paused()||state.battle||fieldCast||state.crossing||!a){panel.classList.add('hidden');lastInteractionId='';return}
  const id=a.userData.id==='wildlife'?'wild:'+a.userData.creatureId:a.userData.label
  if(id!==lastInteractionId){
    const label=a.userData.label||'互动地点'
    panel.innerHTML='<div><strong>'+label+'</strong><small>靠近后按 E，或点击互动</small></div><button class="btn gold" id="nearInteract">互动</button>'
    if(state.currentLevel===5)panel.innerHTML=button('nearInteract','E　'+label,'secondary')
    $('nearInteract').onclick=()=>interact(a)
    lastInteractionId=id
  }
  panel.classList.remove('hidden')
}
function updateCrossing(dt){
  if(!state.crossing)return
  const c=state.crossing
  c.t=Math.min(1,c.t+dt/1.05)
  const from=c.from
  const targetX=-11
  const lift=state.route==='乘风飞渡'?Math.sin(c.t*Math.PI)*2.1:0
  player.position.set(from.x+(targetX-from.x)*c.t,lift,from.z+(c.z-from.z)*c.t)
  player.rotation.y=Math.atan2(targetX-from.x,c.z-from.z||.001)
  if(c.t>=1){
    player.position.y=0
    state.crossing=null
    showToast('通路形成了，继续向晶洞前进',true)
    updateHUD();frameCamera(false)
  }
}
function travelSpeed(pos){
 if(state.currentLevel!==5)return 5
 if(['water','fire'].includes(state.elementTerrain.get(pos.x,pos.z)))return 3.6
 const distance=Math.hypot(pos.x-11,pos.z-5)
 const nearest=Math.min(...outerLandmarks.map(a=>pos.distanceTo(a.position)),...wildActors.filter(a=>a.visible).map(a=>pos.distanceTo(a.position)))
 return 5+Math.max(0,Math.min(1,(distance-22)/26,(nearest-5)/10))*8
}
function updateExplore(dt){
  if(state.glide){
  const {a,b}=state.glide
  const t=state.glide.t=Math.min(1,state.glide.t+dt*1.22)
  player.position.lerpVectors(a,b,t)
  player.position.y+=Math.sin(t*Math.PI)*1.65
  if(t===1){state.glide=null;state.levelPaths.add('glide');frameCamera(false)}
  return
 }
 if(state.crossing){updateCrossing(dt);return}
 if(state.currentLevel===5&&!state.truce&&!state.released){
  const terrain=state.elementTerrain,x=Math.round(player.position.x),z=Math.round(player.position.z)
  const watched=guardedAt(terrain,x,z,true)
  if(!watched&&terrain.get(x,z)!=='fire')state.lastSafe={x,z}
  if(terrain.get(x,z)==='ford')state.infiltration=z===4&&terrain.millFords?.has(x)?'回潮 · 西滩潜入':'落石为桥'
  else if(z===4&&x<=7&&terrain.get(x,z)==='ice')state.infiltration='踏冰潜入'
  else if(terrain.mist(x,z)&&watched)state.infiltration='雾中潜行'
  else if(z>=5)state.infiltration=''
  // A timed screen can clear during a walk order or while standing still.
  if(!state.walkOrder?.retreat&&guardedAt(terrain,x,z)&&!(state.guardCooldown>elapsed)){
   state.walkOrder=null;showFinalApproach();return
  }
 }
 if(state.currentLevel===5&&state.elementTerrain.get(player.position.x,player.position.z)==='fire'&&!state.released){
  if((state.scorchAt||0)<elapsed){
   state.scorchAt=elapsed+1
   const c=active();c.hp=Math.max(1,c.hp-5);updateHUD();showToast(c.name+' · 灼伤')
  }
 }
  if(state.walkOrder){
   if(axis.x||axis.y||keys.w||keys.a||keys.s||keys.d)state.walkOrder=null
   else{
    const order=state.walkOrder,pos=player.position
    // Fast-forward open stretches in survey view. Visit every tile, even
    // on slow frames, so no speed boost can bypass a gate or a sentry.
    let remaining=dt
    while(remaining>0){
     const p=order.steps[0]
     if(!p){
      state.walkOrder=null
      if(order.nest){
       order.nest.userData.met=true;explorationYaw=-.22
       survey(false);frameCamera(false);callCreature(creatureCatalog[order.nest.userData.creatureId])
      }else if(surveying&&order.site){survey(false);frameCamera(false)}
      if(order.target)interact(order.target)
      return
     }
     if(!state.elementTerrain.walk(p.x,p.z)||state.elementTerrain.get(p.x,p.z)==='fire'){state.walkOrder=null;return}
     if(!order.retreat&&state.currentLevel===5&&!state.truce&&!state.released&&guardedAt(state.elementTerrain,p.x,p.z)){state.walkOrder=null;return}
     const x=p.x-pos.x,z=p.z-pos.z,d=Math.hypot(x,z)
     const cruise=surveying&&order.site&&order.steps.length>9&&Math.hypot(pos.x-11,pos.z-5)>22
     const speed=travelSpeed(pos)*(cruise?3.5:1)
     const k=d<.0001?1:Math.min(1,remaining*speed/d)
     if(d>.01){
      const look=order.steps[Math.min(order.steps.length-1,3)]
      player.rotation.y=Math.atan2(look.x-pos.x,look.z-pos.z)
     }
     pos.x+=x*k;pos.z+=z*k;pos.y=heightAt(pos.x,pos.z)
     for(const v of [controls.target,camera.position]){v.x+=x*k;v.z+=z*k}
     if(k<1)break
     order.steps.shift()
     remaining-=d/speed
    }
    return
   }
  }
  const mx=axis.x+(keys.d?1:0)-(keys.a?1:0)
  const my=axis.y+(keys.s?1:0)-(keys.w?1:0)
  const mag=Math.hypot(mx,my)
  if(mag>.08){
    const len=Math.min(1,mag), nx=mx/Math.max(mag,1), nz=my/Math.max(mag,1)
    const view=new THREE.Vector3().subVectors(camera.position,controls.target)
    const yaw=Math.atan2(view.x,view.z)
    const dx=(Math.cos(yaw)*nx+Math.sin(yaw)*nz)*len
    const dz=(-Math.sin(yaw)*nx+Math.cos(yaw)*nz)*len
    const speed=travelSpeed(player.position)
    let px=player.position.x+dx*speed*dt,pz=player.position.z+dz*speed*dt
    const terrain=state.elementTerrain
    // The flagship basin uses the same perimeter as the court path and the
    // wildlife roam.  Keeping a second, smaller rectangle here made the new
    // shelves look reachable while silently stopping the ranger at the old
    // edge.  Other chapters retain their compact legacy guard.
    const canStep=(x,z)=>(state.currentLevel===5?basinBounds(Math.round(x),Math.round(z)):(x>-32&&x<52&&z>-29&&z<40))&&canTraverse(terrain,x,z)
    // Slide along a blocked bank. The camera follows only the actual displacement.
    if(!canStep(px,pz)){
     const xFree=canStep(px,player.position.z),zFree=canStep(player.position.x,pz)
     if(xFree&&(!zFree||Math.abs(dx)>Math.abs(dz)))pz=player.position.z
     else if(zFree)px=player.position.x
     else return
    }
    const stepX=px-player.position.x,stepZ=pz-player.position.z
    if(Math.hypot(stepX,stepZ)>.00001){
      if(state.currentLevel===5&&!state.released&&!state.truce&&guardedAt(terrain,px,pz)){
       if(!(state.guardCooldown>elapsed))showFinalApproach();return
      }
      player.position.x=px;player.position.z=pz
      // Exploration and tactical space share the height function.  Updating
      // the ranger root here keeps the ledge readable and lets followers use
      // the same elevation without a separate collision model.
      player.position.y=heightAt(px,pz)
      player.rotation.y=Math.atan2(stepX,stepZ)
      hoverRoute=null
      controls.target.x+=stepX;controls.target.z+=stepZ
      camera.position.x+=stepX;camera.position.z+=stepZ
    }
  }
}
function animate(now=performance.now()){
  requestAnimationFrame(animate)
  const dt=Math.min(.05,Math.max(.001,(now-lastFrame)/1000));lastFrame=now;elapsed+=dt
  if(!paused()&&!state.battle&&!fieldCast){
   updateExplore(dt)
   if(state.currentLevel===5&&!state.truce&&(state.elementTerrain.fireTurns.size||state.elementTerrain.mistTurns.size)){
    state.burnClock=(state.burnClock||0)+dt
    if(state.burnClock>4){state.burnClock=0;state.elementTerrain.tick({spread:true})}
   }
  }
  if(tacticalBattle)tacticalBattle.update(dt)
  nodes.camp.userData.flame.scale.y=1+.1*Math.sin(elapsed*11)+.06*Math.sin(elapsed*17)
  for(const ripple of scenicRipples){const p=ripple.userData.phase;const wave=.5+.5*Math.sin(elapsed*1.7+p);const pulse=.86+wave*.22;ripple.scale.set(ripple.userData.rx*pulse,ripple.userData.rz*pulse,1);ripple.material.opacity=.09+wave*.12}
  for(const ribbon of waterfallRibbons){const p=ribbon.userData.phase;const sway=Math.sin(elapsed*1.25+p)*.07;ribbon.position.x=ribbon.userData.baseX+sway;ribbon.material.opacity=.22+.06*(.5+.5*Math.sin(elapsed*2.1+p));}
  for(const channel of waterfallChannels){const p=channel.userData.phase;const sway=Math.sin(elapsed*1.35+p)*.035;if(channel.geometry.type==='SphereGeometry'){channel.position.x=channel.userData.baseX+sway;channel.position.y=channel.userData.baseY+.045*Math.sin(elapsed*2.6+p);}else{channel.position.x=sway;channel.material.opacity=.34+.1*(.5+.5*Math.sin(elapsed*1.8+p));}}
  const sparkleAttr=waterSparkles.geometry.attributes.position;
  for(let i=0;i<waterSparkleCount;i++){
    const phase=waterSparklePhases[i];
    sparkleAttr.array[i*3+1]=.11+.045*(.5+.5*Math.sin(elapsed*2.8+phase));
  }
  sparkleAttr.needsUpdate=true;
  waterSparkleMaterial.opacity=.1+.2*(.5+.5*Math.sin(elapsed*2.25));
  const sunPulse=.78+.22*(.5+.5*Math.sin(elapsed*.48));
  canopySunDisc.material.opacity=.052+.03*sunPulse;
  canopySunGlow.material.opacity=.028+.025*sunPulse;
  canopySunLight.intensity=.32+.16*sunPulse;
  const moteAttr=motes.geometry.attributes.position;
  for(let i=0;i<moteCount;i++){const phase=motePhases[i];moteAttr.array[i*3+1]+=dt*(.035+.018*Math.sin(elapsed*.8+phase));moteAttr.array[i*3]+=Math.sin(elapsed*.34+phase)*dt*.018;if(moteAttr.array[i*3+1]>9.2)moteAttr.array[i*3+1]=1.1+(i%5)*.3}
  moteAttr.needsUpdate=true;moteMaterial.opacity=.38+.12*Math.sin(elapsed*1.1);
  const fireflyAttr=fireflies.geometry.attributes.position;
  for(let i=0;i<fireflyCount;i++){const phase=fireflyPhases[i];fireflyAttr.array[i*3+1]+=(.022+.012*Math.sin(elapsed*1.7+phase))*dt;fireflyAttr.array[i*3]+=Math.sin(elapsed*.9+phase)*dt*.045;fireflyAttr.array[i*3+2]+=Math.cos(elapsed*.7+phase)*dt*.025;if(fireflyAttr.array[i*3+1]>3.55)fireflyAttr.array[i*3+1]=.52+(i%6)*.16}
  fireflyAttr.needsUpdate=true;fireflyMaterial.opacity=.48+.26*(.5+.5*Math.sin(elapsed*2.6));
  for(const lantern of ruinLanterns){const pulse=.72+.28*(.5+.5*Math.sin(elapsed*2.2+lantern.phase));lantern.glow.scale.setScalar(.88+pulse*.22);lantern.light.intensity=.24+pulse*.28}
  waterfallFill.intensity=.38+.12*(.5+.5*Math.sin(elapsed*1.6));
  for(const foam of fallSourceFoam){const p=foam.userData.phase;foam.position.y=foam.userData.base.y+.045*Math.sin(elapsed*2.1+p);foam.position.x=foam.userData.base.x+.035*Math.sin(elapsed*1.4+p)}
  const mistAttr=waterfallMistParticles.geometry.attributes.position;
  for(let i=0;i<waterfallMistCount;i++){const p=waterfallMistPhases[i];mistAttr.array[i*3]+=(.012+.01*Math.sin(elapsed*.8+p))*dt;mistAttr.array[i*3+1]+=(.018+.012*Math.sin(elapsed*1.1+p))*dt;if(mistAttr.array[i*3]>-5.7)mistAttr.array[i*3]=-10.2+(i%7)*.12;if(mistAttr.array[i*3+1]>3.1)mistAttr.array[i*3+1]=.18+(i%8)*.18}
  mistAttr.needsUpdate=true;waterfallMistMaterial.opacity=.18+.14*(.5+.5*Math.sin(elapsed*1.7));
  for(const cue of scenicLights){if(cue.light)cue.light.intensity=.52+.22*Math.sin(elapsed*1.8+cue.phase);if(cue.mat)cue.mat.emissiveIntensity=.22+.16*Math.sin(elapsed*1.5+cue.phase);if(cue.halo)cue.halo.material.opacity=.13+.08*(.5+.5*Math.sin(elapsed*1.45+cue.phase))}
  for(const frag of ruinFragments){const p=frag.mesh.position;const phase=frag.phase;frag.mesh.rotation.y+=dt*(.7+Math.sin(phase)*.12);p.y+=Math.sin(elapsed*1.5+phase)*dt*.035;}
  updateRecruitEffects(dt)
  const placement=state.currentLevel===5?courtPlacement(state.elementTerrain,player,elapsed):null
  updateFollowers(followerActors,player,dt,{heightAt,spacing:placement?1.68:1.54,placement,speed:placement?(surveying?55:16):6.4})
  for(const actor of followerActors)if(actor.visible)updateCreatureAvatar(actor,elapsed,dt)
  // Wildlife can roam the newly enlarged basin instead of snapping back to
  // the old core rectangle. The bounds intentionally leave a small rim so
  // the outer silhouettes remain a destination rather than a hard wall.
  if(state.currentLevel===5&&!paused()&&!state.battle&&!fieldCast){updateNests(dt);followTracks(dt)}
  if(tideMill.root.visible)tideMill.update(dt,elapsed,player.position.distanceTo(tideMill.root.position)<88,state.elementTerrain.millMode,wheelFed)
  const inBend=state.currentLevel===5&&player.position.distanceTo(stag.position)<105
  const anchor=stag.visible?stag.position:tacticalBattle?.state.units.find(u=>u.storm)?.mesh.position
  bendArt.update(elapsed,inBend,anchor,state.elementTerrain.bend?.freed)
  if(inBend&&stag.visible){
   stag.rotation.y=Math.atan2(player.position.x-bend.x,player.position.z-bend.z)
   updateCreatureAvatar(stag,elapsed,dt)
  }
  updateWildlife(wildActors,elapsed,dt,{minX:-320,maxX:420,minZ:-250,maxZ:370},fieldCast?.curious)
  controls.update();camera.updateMatrixWorld()
  if(state.currentLevel===5){
   const distance=camera.position.distanceTo(controls.target)
   scene.fog.near=distance*.93+6
   scene.fog.far=distance*1.95+69
   sun.position.set(controls.target.x+2,16,controls.target.z-13)
   sun.target.position.set(controls.target.x,0,controls.target.z);sun.target.updateMatrixWorld()
   court.update(elapsed,distance)
   if(stray.visible){
    const angle=Math.atan2(player.position.x-spring.x,player.position.z-spring.z)
    stray.rotation.y=angle+.42*Math.sin(elapsed*1.53)
    stray.position.x=spring.x+.11*Math.sin(elapsed*1.1)
    updateCreatureAvatar(stray,elapsed,dt)
   }
   const subjects=[player,moon,stray,...followerActors,...sentries,...(tacticalBattle?.state.units.map(u=>u.mesh)||[])].filter(a=>a.visible)
   surge.update(dt)
   const following=wildActors.filter(a=>a.visible&&a.userData.trail)
   const curious=fieldCast?.curious
   if(curious?.size)for(const [a,path] of curious){
    const end=path.at(-1),p=a.position
    const angle=Math.atan2(end.x-p.x,end.z-p.z)-a.rotation.y
    a.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*9)
   }
   glints(following,elapsed,curious)
   const shadowCasters=subjects.concat(following)
   spray(state.elementTerrain,shadowCasters,dt)
   shades.forEach((m,i)=>{
    const a=shadowCasters[i];m.visible=!!a
    if(a)m.position.set(a.position.x,heightAt(a.position.x,a.position.z)+.052,a.position.z)
   })
   for(const a of [...sentries,moon])if(a.visible)updateCreatureAvatar(a,elapsed,dt)
  }else updateGrove(elapsed,camera,controls.target)
  syncTerrain();drawLabels();updateInteraction()
  const sec=Math.floor((Date.now()-state.started)/1000)
  if(sec!==lastTimer){lastTimer=sec;$('timer').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
  animatePortrait(modal.querySelector('.specimen'),state.portraitSubject,elapsed)
  const kick=Math.max(0,state.cameraKick||0)
  state.cameraKick=Math.max(0,kick-dt*2.8)
  const shakeX=Math.sin(elapsed*86)*kick*.055
  const shakeY=Math.cos(elapsed*73)*kick*.038
  camera.position.x+=shakeX;camera.position.y+=shakeY
  renderer.render(scene,camera)
  camera.position.x-=shakeX;camera.position.y-=shakeY
}
// The public build opens on the flagship rescue so a first-time player reaches
// the collection, route choice, tactical battle and rescue loop immediately.
// `?debug=1` keeps the five-chapter sequence available for internal testing.
const publicFlagship = !new URLSearchParams(location.search).has('debug')
startLevel(publicFlagship ? 5 : 1)
animate()
