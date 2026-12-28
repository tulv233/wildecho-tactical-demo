import * as T from 'three'

// The distant valley is a four-sided cyclorama. All playable ground, foliage,
// shadows and water are in world space and stay put as the camera orbits.
export function createCourt(world, high, steps) {
 const group=new T.Group()
 world.add(group)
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
 const woods=tex('forest')
 // The old build used four full-screen painted planes here. They made the
 // playable clearing look like a diorama in front of a wallpaper. Keep the
 // reference texture for water reflections, but build the horizon from the
 // actual volume scenery already in the world instead.
 const horizon=new T.Group();group.add(horizon)
 const scenicMat=(color,roughness=1,emissive='#000000',emissiveIntensity=0)=>new T.MeshStandardMaterial({color,roughness,flatShading:false,emissive,emissiveIntensity,bumpMap:moss,bumpScale:.045})
 const cliffMat=scenicMat('#56736c',.96,'#1b302c',.12)
 const cliffMoss=scenicMat('#779b78',.98,'#1c3329',.08)
 // Roots are a foreground landmark in the PDF composition. A slightly lifted
 // olive bark and restrained green bounce keep them readable under the canopy
 // without turning them into a glowing prop.
 const barkFar=scenicMat('#6b765b',.98,'#2b3d2a',.24)
 const leafFar=scenicMat('#2d6654',.94,'#12352d',.2)
 const leafLight=scenicMat('#4d8967',.9,'#1a3d2b',.16)
 const waterFar=new T.MeshStandardMaterial({color:'#69c8c9',roughness:.16,metalness:.08,transparent:true,opacity:.64,depthWrite:false,emissive:'#0d4e58',emissiveIntensity:.18})
 const ruinFar=scenicMat('#778c80',.9,'#172822',.08)
 const ruinDark=scenicMat('#34463f',.98,'#10241f',.2)
 const rootKnotMat=scenicMat('#747653',.98,'#293822',.22)
 const rootMossMat=scenicMat('#8aa477',.92,'#274b31',.16)
 // The hero roots use the same moss grain as the ground, with a longer UV
 // stretch so the surface reads as bark grain instead of a smooth tube. The
 // texture is cloned so the distant mountain material keeps its own scale.
 const rootGrain=moss.clone();rootGrain.wrapS=rootGrain.wrapT=T.RepeatWrapping;rootGrain.repeat.set(3.4,1.15);rootGrain.anisotropy=8
 const heroRootMat=new T.MeshStandardMaterial({color:'#8a7156',map:rootGrain,bumpMap:rootGrain,bumpScale:.105,roughness:.91,emissive:'#4b3c2c',emissiveIntensity:.24})
 const rootEdgeMat=new T.MeshStandardMaterial({color:'#9caf78',map:rootGrain,bumpMap:rootGrain,bumpScale:.055,roughness:.9,emissive:'#2b5132',emissiveIntensity:.14})
 const waterfallClock={value:0}
 const add=(g,m,x,y,z,sx=1,sy=1,sz=1,rot=0)=>{
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=rot;o.castShadow=true;o.receiveShadow=true;horizon.add(o);return o
 }
 // A ring of faceted mountain volumes gives every camera angle a real
 // silhouette. Their bases overlap the existing boundary props, while their
 // peaks step down toward the walkable pocket so the playable space remains
 // the brightest and most legible layer.
 // Higher tessellation keeps the distant silhouettes soft after scaling. The
 // ridge is deliberately low and blue-grey so it sits in the far forest layer
 // from the art guide instead of reading as a row of dark floating boulders.
 // Continuous stepped silhouettes sit behind the valley bank. The two
 // layers overlap like real ridges and keep the horizon readable as one
 // valley instead of a row of isolated low-poly boulders.
 const ridgeVolume=(points,z,depth,material,bevel=.18)=>{
  const shape=new T.Shape()
  shape.moveTo(points[0][0],0)
  shape.lineTo(points[0][0],points[0][1])
  for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1])
  shape.lineTo(points[points.length-1][0],0);shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel*.7,curveSegments:3})
  const o=new T.Mesh(geo,material);o.position.set(0,0,z);o.castShadow=true;o.receiveShadow=true;horizon.add(o);return o
 }
 ridgeVolume([
  [-28,0],[-28,4.1],[-24,5.8],[-20,5.2],[-16,7.1],[-12,6.4],[-8,8.4],[-4,7.2],[0,9.3],[4,8.1],[8,9.6],[12,7.6],[16,8.8],[20,6.9],[24,8.1],[29,5.8],[35,6.7],[42,4.8],[46,0]
 ],-25,4.8,scenicMat('#294c56',1,'#122d35',.12),.24)
 ridgeVolume([
  [-25,0],[-25,3.0],[-20,4.0],[-16,3.5],[-11,5.1],[-6,4.4],[-1,5.7],[4,4.6],[9,5.3],[14,4.2],[20,5.0],[25,3.9],[31,4.4],[38,3.2],[44,0]
 ],-20.4,2.6,scenicMat('#3e6569',1,'#1a3b40',.08),.16)
 // Broad front-facing facets catch the battle key light and break the far
 // ridge into soft geological planes. The silhouette stays continuous, so
 // this reads as mountain depth instead of a line of floating props.
 const ridgeFacetSurface=(points,z,depth,palette,alpha)=>{
  const pos=[],colors=[],indices=[],front=z+depth+.04
  const top=new T.Color(palette[0]),mid=new T.Color(palette[1]),low=new T.Color(palette[2])
  // Give the faces a very shallow geological swell. A perfectly constant
  // z-plane was still readable as a painted backdrop when the camera moved.
  // The displacement is small enough to preserve the continuous silhouette,
  // while its different phases make each facet catch a slightly different
  // amount of the cool rim light.
  const swell=(x,y)=>.055*Math.sin(x*.56+y*1.17)+.028*Math.cos(x*1.31-y*.42)
  const addVertex=(x,y,c)=>{pos.push(x,y,front+swell(x,y));colors.push(c.r,c.g,c.b);return pos.length/3-1}
  const tone=y=>y>5?top.clone().lerp(mid,Math.min(1,(y-5)/4)):mid.clone().lerp(low,Math.max(0,1-y/5))
  for(let i=0;i<points.length-1;i++){
   const [x0,y0]=points[i],[x1,y1]=points[i+1],my=Math.max(.3,(y0+y1)*.43+.16*Math.sin(i*2.4))
   const a=addVertex(x0,y0,tone(y0)),b=addVertex(x1,y1,tone(y1)),c=addVertex(x1,my,tone(my)),d=addVertex(x0,my,tone(my))
   indices.push(a,b,c,a,c,d)
   const e=addVertex(x0,my,tone(my).multiplyScalar(.92)),f=addVertex(x1,my,tone(my).multiplyScalar(.92)),g=addVertex((x0+x1)*.5,.07,tone(.07).multiplyScalar(.82))
   indices.push(e,f,g,e,g,d)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals()
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.99,transparent:true,opacity:alpha,flatShading:false}))
  m.castShadow=false;m.receiveShadow=false;horizon.add(m)
 }
 ridgeFacetSurface([[-28,0],[-28,4.1],[-24,5.8],[-20,5.2],[-16,7.1],[-12,6.4],[-8,8.4],[-4,7.2],[0,9.3],[4,8.1],[8,9.6],[12,7.6],[16,8.8],[20,6.9],[24,8.1],[29,5.8],[35,6.7],[42,4.8],[46,0]],-25,4.8,['#628d93','#426c77','#21434f'],.48)
 ridgeFacetSurface([[-25,0],[-25,3.0],[-20,4.0],[-16,3.5],[-11,5.1],[-6,4.4],[-1,5.7],[4,4.6],[9,5.3],[14,4.2],[20,5.0],[25,3.9],[31,4.4],[38,3.2],[44,0]],-20.4,2.6,['#86aaa2','#5b8382','#2e555f'],.42)
 // Cool, broken strata are deliberately sparse. They soften the large
 // silhouette and keep the distant mountains from reading as flat cutouts.
 const ridgeLineMat=scenicMat('#6e9390',.98,'#234b4b',.08)
 for(const [y,z,opacity] of [[4.35,-24.84,.34],[6.15,-24.72,.24],[3.55,-20.18,.28]]){
  const curve=new T.CatmullRomCurve3([
   new T.Vector3(-27,y,z),new T.Vector3(-18,y+.42,z-.03),new T.Vector3(-8,y-.22,z+.02),
   new T.Vector3(2,y+.5,z-.04),new T.Vector3(13,y-.18,z+.02),new T.Vector3(25,y+.34,z-.02),new T.Vector3(39,y-.08,z+.01)
  ])
  const line=new T.Mesh(new T.TubeGeometry(curve,36,.035,5,false),ridgeLineMat)
  line.material= ridgeLineMat.clone();line.material.transparent=true;line.material.opacity=opacity;line.castShadow=false;line.receiveShadow=false;horizon.add(line)
 }
 // A sparse layer of real 3D valley haze sits between the ridges and the
 // playable clearing. It drifts slowly instead of becoming a second painted
 // background, giving the distant forms a softer atmospheric falloff.
 const ridgeMist=[]
 for(let i=0;i<42;i++){
  const x=-25+rand()*68, z=-24.8+rand()*4.8, y=.22+rand()*2.25
  ridgeMist.push({x,y,z,phase:rand()*6.28,spread:.18+rand()*.3})
 }
 const ridgeMistGeo=new T.BufferGeometry()
 ridgeMistGeo.setAttribute('position',new T.Float32BufferAttribute(ridgeMist.flatMap(p=>[p.x,p.y,p.z]),3))
 const ridgeMistPoints=new T.Points(ridgeMistGeo,new T.PointsMaterial({color:'#b7d9d0',size:.24,transparent:true,opacity:.085,depthWrite:false,sizeAttenuation:true}))
 ridgeMistPoints.frustumCulled=false;horizon.add(ridgeMistPoints)
 // Soft 3D haze pockets sit in the valley itself. They are flattened volumes,
 // rather than full-screen planes, so the mountain silhouette still shifts
 // correctly when the camera orbits and the playable river remains in front.
 const valleyHazeMat=new T.MeshBasicMaterial({color:'#9fc9c0',transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide})
 for(const [x,y,z,sx,sy,sz] of [[-15,1.9,-22,7.2,2.3,1.2],[-1,1.5,-21,6.4,1.8,1.0],[14,2.1,-22,8.6,2.5,1.35],[30,1.3,-20.5,6.4,1.7,1.0]]){
  const haze=new T.Mesh(new T.SphereGeometry(1,20,12),valleyHazeMat)
  haze.position.set(x,y,z);haze.scale.set(sx,sy,sz);haze.renderOrder=-1;horizon.add(haze)
 }
 // The far bank is a stack of ledges, with two distinct water drops. These
 // are thick boxes and curtains, so the camera sees parallax and occlusion as
 // it moves instead of a single painted waterfall.
 // Tapered ledge rocks keep the bank layered and geological. A spherical
 // dodecahedron made every waterfall look like it was falling between giant
 // balls, so the new profile exposes flatter strata and a broken top edge.
 const cliffChunk=new T.CylinderGeometry(.92,1.08,1,8,2)
 for(const [x,z,w,d,y] of [[-1.6,-2.55,8.6,2.2,.72],[4.6,-3.75,7.8,2.1,1.32],[10.8,-3.15,6.4,2.5,.58]]){
  for(let i=-2;i<=2;i++){
   const px=x+i*w*.19,py=y*(.82+.18*(1-Math.abs(i)/2))
   const rock=add(cliffChunk,cliffMat,px,py,z+(Math.abs(i)%2)*.18,w*.27*(.9+.16*rand()),py*1.05,d*.64*(.88+.15*rand()),rand()*Math.PI)
   rock.scale.multiplyScalar(.68)
   rock.rotation.z=(rand()-.5)*.12
   const cap=add(cliffChunk,cliffMoss,px+.04,py+.22,z-.03,w*.25,.11,d*.6,rand()*Math.PI)
   cap.scale.multiplyScalar(.72)
   cap.rotation.z=(rand()-.5)*.1
  }
 }
 // A dark, irregular cliff face fills the gaps between the ledges. Its
 // continuous top line gives the far bank a geological strata read while the
 // individual chunks still provide close silhouettes and moss caps.
 const bankShape=new T.Shape()
 bankShape.moveTo(-8,0);bankShape.lineTo(-8,1.05);bankShape.lineTo(-5.5,1.42);bankShape.lineTo(-2.2,1.12);bankShape.lineTo(.8,1.82);bankShape.lineTo(4.2,1.45);bankShape.lineTo(7.4,2.18);bankShape.lineTo(10.4,1.34);bankShape.lineTo(14.6,1.76);bankShape.lineTo(16,1.12);bankShape.lineTo(16,0);bankShape.closePath()
 const bank=new T.Mesh(new T.ExtrudeGeometry(bankShape,{depth:1.8,bevelEnabled:true,bevelSegments:2,bevelSize:.12,bevelThickness:.1}),cliffMat)
 bank.position.set(0,0,-4.52);bank.castShadow=true;bank.receiveShadow=true;horizon.add(bank)
 const bankCap=new T.Mesh(new T.ExtrudeGeometry(bankShape,{depth:.12,bevelEnabled:true,bevelSegments:1,bevelSize:.07,bevelThickness:.05}),cliffMoss)
 bankCap.position.set(0,.12,-4.72);bankCap.scale.y=.16;horizon.add(bankCap)
 // Curved streams and a translucent animated veil keep each drop readable as
 // local water volume instead of a stack of cyan rectangles.
 const waterfallMat=new T.ShaderMaterial({
  uniforms:{time:waterfallClock,moss:{value:moss}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 vUv;uniform float time;void main(){vUv=uv;vec3 p=position;p.x+=.045*sin(p.y*9.+time*1.8)+.018*sin(p.y*31.-time*2.6);p.z+=.022*cos(p.y*7.+time*1.2);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec2 vUv;uniform float time;uniform sampler2D moss;void main(){float edge=smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x);float threads=.5+.5*sin(vUv.x*42.+vUv.y*8.-time*4.);float grain=texture2D(moss,vUv*vec2(1.7,2.8)+vec2(0.,-time*.08)).g;float foam=smoothstep(.65,.98,threads+grain*.35)*(.32+.68*(1.-vUv.y));float alpha=edge*(.42+.32*threads)+foam*.34;vec3 color=mix(vec3(.12,.55,.66),vec3(.86,1.,.97),threads*.62+foam*.42);gl_FragColor=vec4(color,alpha*(.58+.42*(1.-vUv.y)));}`})
 const waterfallRibbon=new T.PlaneGeometry(1,1,12,24),waterfallMist=[],waterfallChannels=[]
 const falls=[[-4.2,-2.0,1.2,2.2],[-1.9,-2.05,1.35,2.75],[1.2,-2.35,1.1,1.9],[5.1,-3.0,.92,2.45],[8.5,-2.52,.82,1.85]]
 const waterfallFoam=[]
 const ledgeMat=scenicMat('#466f6d',.72,'#173c3d',.1)
 const ledgeMoss=scenicMat('#76957a',.9,'#203b2d',.12)
 const wetRockMat=new T.MeshStandardMaterial({color:'#3b7473',roughness:.46,metalness:.06,transparent:true,opacity:.72,emissive:'#123f43',emissiveIntensity:.18})
 const foamMat=new T.MeshStandardMaterial({color:'#d8fff6',roughness:.18,transparent:true,opacity:.72,emissive:'#74d6d1',emissiveIntensity:.22})
 for(const [x,z,w,h] of falls){
  // Each fall has a thin, broken source ledge. It visually ties the curtain
  // back into the bank and gives the water a believable origin from orbiting
  // views, instead of making it appear to start in mid-air.
  const ledge=add(new T.BoxGeometry(w*1.65,.16,.74),ledgeMat,x,h+.02,z-.38,1,1,1,rand()*.08-.04)
  ledge.castShadow=true;ledge.receiveShadow=true
  const cap=add(new T.BoxGeometry(w*1.35,.055,.82),ledgeMoss,x,h+.115,z-.41,1,1,1,rand()*.06-.03)
  cap.castShadow=false;cap.receiveShadow=true
  const sourceCurve=new T.CatmullRomCurve3([
   new T.Vector3(x,h+.13,z-.83),new T.Vector3(x+.035*Math.sin(x),h+.12,z-.62),
   new T.Vector3(x-.02*Math.cos(x),h+.10,z-.4),new T.Vector3(x,h+.05,z-.16)
  ])
  const sourceStream=add(new T.TubeGeometry(sourceCurve,16,.055,6,false),waterFar,0,0,0)
  sourceStream.castShadow=false;sourceStream.receiveShadow=false
  const wetWall=add(new T.PlaneGeometry(w*1.85,h*1.05,4,8),wetRockMat,x,h*.52,z-.12,w*1.05,h*1.04,1,.03)
  wetWall.rotation.y=(rand()-.5)*.08
  const veil=add(waterfallRibbon,waterfallMat,x,h*.54,z+.08,w*1.22,h*1.08,1,0);veil.rotation.y=(rand()-.5)*.12
  const sideVeil=add(waterfallRibbon,waterfallMat,x+w*.18,h*.49,z+.02,w*.62,h*.98,1,.14);sideVeil.rotation.y=-.2
  for(let j=-1;j<=1;j++){
   const ox=j*w*.23,curve=new T.CatmullRomCurve3([new T.Vector3(x+ox,h+.34,z),new T.Vector3(x+ox*.7,h*.66,z-.03),new T.Vector3(x+ox*1.18,.14,z+.12)])
   add(new T.TubeGeometry(curve,18,.075+(.03*(1-Math.abs(j))),7,false),waterFar,0,0,0)
  }
  add(new T.CylinderGeometry(w*.72,w*.92,.08,20),waterFar,x,.06,z+.2,1,1,.74)
  const splash=add(new T.TorusGeometry(w*.38,w*.055,8,24),foamMat,x,.105,z+.19,1,1,.62)
  waterfallFoam.push({mesh:splash,base:.8,phase:rand()*6.28})
  for(let i=0;i<9;i++){
   const bubble=add(new T.SphereGeometry(.045+rand()*.045,8,6),foamMat,x+(rand()-.5)*w*.9,.11+rand()*.12,z+.12+(rand()-.5)*.34,1,1,1)
   waterfallFoam.push({mesh:bubble,base:.55+rand()*.55,phase:rand()*6.28})
  }
  for(let i=0;i<9;i++)waterfallMist.push({x:x+(rand()-.5)*w*1.3,y:.11+rand()*.24,z:z+.13+(rand()-.5)*.32,phase:rand()*6.28})
  // A few droplets travel the full drop height. They soften the hard edge of
  // the curtain and make the water read as volume when the camera rotates.
  for(let i=0;i<12;i++)waterfallMist.push({x:x+(rand()-.5)*w*.74,y:.2+rand()*h*.88,z:z+.12+(rand()-.5)*.12,phase:rand()*6.28})
  // Curved foreground threads give each fall an actual water volume. The
  // translucent ribbon remains the broad silhouette while these narrower
  // streams catch highlights as the camera moves around the court.
  for(let k=-1;k<=1;k++){
   const ox=k*w*.23
   const curve=new T.CatmullRomCurve3([new T.Vector3(x+ox,.16,z+.16),new T.Vector3(x+ox*.72,h*.34,z+.11),new T.Vector3(x+ox*1.12,h*.7,z+.09),new T.Vector3(x+ox*.82,h+.12,z+.08)])
   const stream=add(new T.TubeGeometry(curve,18,.035+.018*(1-Math.abs(k)),6,false),waterFar,0,0,0)
   stream.castShadow=false;stream.receiveShadow=false
   stream.userData={phase:rand()*6.28,baseX:0}
   waterfallChannels.push(stream)
  }
 }
 // A thin wet lip and a broken foam seam connect each curtain to its source
 // ledge. These small continuous forms remove the “cyan blocks in mid-air”
 // read from steep camera angles and make the falls feel carved into the bank.
 const waterLipMat=new T.MeshStandardMaterial({color:'#83d9d5',roughness:.2,metalness:.05,transparent:true,opacity:.74,emissive:'#2b8f91',emissiveIntensity:.22})
 const wetSeamMat=new T.MeshStandardMaterial({color:'#c7fff2',roughness:.18,transparent:true,opacity:.68,emissive:'#5ac8c2',emissiveIntensity:.24})
 for(const [x,z,w,h] of falls){
  const lipCurve=new T.CatmullRomCurve3([
   new T.Vector3(x-w*.76,h+.12,z-.45),new T.Vector3(x-w*.24,h+.15,z-.5),
   new T.Vector3(x+w*.28,h+.13,z-.47),new T.Vector3(x+w*.76,h+.11,z-.43)
  ])
  const lip=add(new T.TubeGeometry(lipCurve,20,.045,6,false),waterLipMat,0,0,0)
  lip.castShadow=false;lip.receiveShadow=false
  const seamCurve=new T.CatmullRomCurve3([
   new T.Vector3(x-w*.52,.105,z+.12),new T.Vector3(x-w*.18,.12,z+.2),
   new T.Vector3(x+w*.22,.11,z+.18),new T.Vector3(x+w*.58,.095,z+.12)
  ])
  const seam=add(new T.TubeGeometry(seamCurve,18,.028,5,false),wetSeamMat,0,0,0)
  seam.castShadow=false;seam.receiveShadow=false
 }
 const mistGeo=new T.BufferGeometry();mistGeo.setAttribute('position',new T.Float32BufferAttribute(waterfallMist.flatMap(p=>[p.x,p.y,p.z]),3))
 const mistPoints=new T.Points(mistGeo,new T.PointsMaterial({color:'#d7f7ee',size:.13,transparent:true,opacity:.52,depthWrite:false,sizeAttenuation:true}));horizon.add(mistPoints)
 // Foot spray spreads outward from the impact pools. These larger, dimmer
 // particles provide scale and motion at the base of the falls without
 // covering the combat court in a bright effect layer.
 const waterfallSpray=[]
 for(const [x,z,w] of falls){
  for(let i=0;i<12;i++) waterfallSpray.push({x:x+(rand()-.5)*w*.95,y:.1+rand()*.2,z:z+.2+(rand()-.5)*.42,phase:rand()*6.28,drift:(rand()-.5)*.12})
 }
 const sprayGeo=new T.BufferGeometry();sprayGeo.setAttribute('position',new T.Float32BufferAttribute(waterfallSpray.flatMap(p=>[p.x,p.y,p.z]),3))
 const sprayPoints=new T.Points(sprayGeo,new T.PointsMaterial({color:'#e7fff8',size:.19,transparent:true,opacity:.22,depthWrite:false,sizeAttenuation:true}))
 sprayPoints.frustumCulled=false;horizon.add(sprayPoints)
 // A stone bridge is built from piers and curved tube arches. It remains a
 // background landmark, but every arch has thickness and catches the warm rim
 // light as the view rotates.
 const bridgeStone=scenicMat('#72877c',.82,'#1c2c26',.06)
 for(let i=0;i<5;i++)add(new T.CylinderGeometry(.42,.62,4.2,10),bridgeStone,-6+i*2.2,2.1,-4.65,1,1,.9)
 for(let i=0;i<4;i++){
  const curve=new T.CatmullRomCurve3([new T.Vector3(-6.35+i*2.2,.55,-4.72),new T.Vector3(-5.25+i*2.2,4.1,-4.72),new T.Vector3(-4.15+i*2.2,.55,-4.72)])
  add(new T.TubeGeometry(curve,18,.18,7,false),bridgeStone,0,0,0,1,1,1).position.set(0,0,0)
 }
 // Deep-rooted trees frame the path. Trunks use cylinders and the crowns are
 // deliberately layered cones, which read as low-poly forms rather than flat
 // cutouts when the player circles the clearing.
 const trunk=new T.CylinderGeometry(.34,.6,1,7)
 const crown=new T.ConeGeometry(1,1,7,2)
 // The trees are deliberately placed in two depth bands. The previous empty
 // list left the painted-looking horizon without any vertical rhythm, while
 // these low-poly silhouettes now frame the water court and make the root
 // arches read as part of a living forest. They stay behind the playable
 // clearing and never participate in collision or tactical terrain.
 const farTrees=[
  [-8,-9,1.28],[-3,-10,1.52],[2,-11,1.16],[7,-10,1.38],
  [11,-12,1.72],[20,-10,1.42],[26,-9,1.76],[30,-12,1.22],
  [-10,-5.8,.92],[30,-5.3,1.04]
 ]
 for(const [x,z,s] of farTrees){
  add(trunk,barkFar,x,1.65*s,z,s*.58,3.3*s,s*.58)
  add(crown,leafFar,x,3.45*s,z,s*1.62,s*2.45,s*1.62,rand()*Math.PI)
  add(crown,leafLight,x+.38*s,4.7*s,z+.22*s,s*1.08,s*1.7,s*1.08,rand()*Math.PI)
  // A small third crown breaks the cone silhouette and catches the cool
  // horizon light without becoming a detailed, distracting foreground prop.
  add(crown,leafFar,x-.28*s,5.45*s,z+.08*s,s*.72,s*1.1,s*.72,rand()*Math.PI)
 }
 // A ruin gate with a real lintel and inset door replaces the old distant
 // painted arch. The opening is intentionally dark so the captive landmark
 // remains a readable destination without a UI marker.
 const gateX=16.35,gateZ=-2.78
 add(new T.BoxGeometry(1,1,1),ruinFar,gateX-2.6,2.25,gateZ,1.05,4.5,1.15)
 add(new T.BoxGeometry(1,1,1),ruinFar,gateX+2.6,2.25,gateZ,1.05,4.5,1.15)
 add(new T.BoxGeometry(1,1,1),ruinFar,gateX,4.4,gateZ,5.9,1.0,1.18)
 add(new T.BoxGeometry(1,1,1),scenicMat('#243d38',.9,'#10241f',.28),gateX,2.12,gateZ-.16,3.6,3.9,.20)
 const gateArch=new T.Mesh(new T.TorusGeometry(1.8,.22,8,28,Math.PI),ruinFar);gateArch.rotation.set(Math.PI/2,0,Math.PI);gateArch.position.set(gateX,3.98,gateZ-.28);gateArch.castShadow=true;gateArch.receiveShadow=true;horizon.add(gateArch)
 const gateRune=new T.Mesh(new T.TorusGeometry(.82,.055,8,24),new T.MeshStandardMaterial({color:'#83dfd1',emissive:'#2ca79a',emissiveIntensity:.7,roughness:.4}));gateRune.rotation.x=Math.PI/2;gateRune.position.set(gateX,2.42,gateZ-.42);horizon.add(gateRune)
 const ruinGlow=new T.PointLight('#f1b965',1.05,11,2.15);ruinGlow.position.set(gateX,3.1,gateZ+.35);horizon.add(ruinGlow)
 const runeGlow=new T.PointLight('#63d9d2',.34,5.5,2.2);runeGlow.position.set(gateX,2.5,gateZ-.4);horizon.add(runeGlow)
 // Roots cross the gate stones and pull the landmark into the forest palette.
 for(const side of [-1,1]){
  const curve=new T.CatmullRomCurve3([new T.Vector3(gateX+side*2.3,.16,gateZ+.1),new T.Vector3(gateX+side*2.0,1.8,gateZ-.04),new T.Vector3(gateX+side*.9,3.2,gateZ-.12),new T.Vector3(gateX+side*.25,4.9,gateZ+.1)])
  add(new T.TubeGeometry(curve,24,.17,8,false),heroRootMat,0,0,0)
 }
 // Two long roots arc above the ruin and the waterfall. Unlike a backdrop
 // plane, their changing thickness and overlap create a clear near/mid/far
 // read when the camera orbits the court.
 for(const [pts,r] of [
  [[new T.Vector3(23,1.1,-2.0),new T.Vector3(21,5.2,-2.6),new T.Vector3(16,7.3,-4.0),new T.Vector3(9,5.8,-5.2),new T.Vector3(3,2.3,-5.0)],.38],
  [[new T.Vector3(-10,1.0,-1.4),new T.Vector3(-8,4.0,-2.8),new T.Vector3(-4,5.8,-4.4),new T.Vector3(1,4.8,-5.6)],.3]
 ]){
  const curve=new T.CatmullRomCurve3(pts)
  add(new T.TubeGeometry(curve,42,r*.86,10,false),heroRootMat,0,0,0)
  add(new T.TubeGeometry(curve,42,r*.16,7,false),rootEdgeMat,0,.13,0)
  // Three fine longitudinal grooves catch the cool rim light and break the
  // large root tubes into layered bark instead of a single smooth pipe.
  const grooveMat=scenicMat('#303e35',.98,'#101d19',.08)
  const mossLineMat=scenicMat('#6b8c62',.92,'#1b3a2b',.12)
  for(let g=0;g<3;g++){
   const phase=g*2.094
   const groovePts=pts.map((p,i)=>{
    const a=phase+i*.63
    const rr=r*.74
    return new T.Vector3(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr*.72,p.z+Math.sin(a+1.2)*rr)
   })
   const groove=new T.CatmullRomCurve3(groovePts)
   add(new T.TubeGeometry(groove,28,r*.025,5,false),g===1?mossLineMat:grooveMat,0,0,0)
  }
  // Subtle growth rings make the hero roots read as bark with ridges rather
  // than smooth low-poly pipes. They follow the local tangent so they remain
  // convincing while the camera rotates around the court.
  for(let band=1;band<5;band++){
   const t=band/5,point=curve.getPoint(t),tangent=curve.getTangent(t).normalize()
   const ring=new T.Mesh(new T.TorusGeometry(r*.72,r*.018,5,18),grooveMat)
   ring.position.copy(point)
   ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),tangent)
   ring.castShadow=false;ring.receiveShadow=false;horizon.add(ring)
  }
  // Moss gathers in a few flattened patches along the upper surface. The
  // irregular spacing keeps the root organic and breaks up long uninterrupted
  // bark silhouettes from the hero camera angle.
  for(let patchIndex=1;patchIndex<4;patchIndex++){
   const t=.16+patchIndex*.2,point=curve.getPoint(t),tangent=curve.getTangent(t).normalize()
   const patch=new T.Mesh(new T.SphereGeometry(1,8,5),rootMossMat)
   patch.position.copy(point).add(new T.Vector3(0,r*.56,0))
   patch.scale.set(r*(.58+.12*rand()),r*.11,r*(.28+.08*rand()))
   patch.rotation.y=Math.atan2(tangent.x,tangent.z)
   patch.castShadow=false;patch.receiveShadow=false;horizon.add(patch)
  }
 }
 // Knotted joints and short offshoots break the hero roots into a living
 // system while staying behind the playable clearing.
 for(const [[sx,sy,sz],[ex,ey,ez],r] of [
  [[21,5.2,-2.6],[20.3,3.5,-1.5],.16],[[16,7.3,-4],[15.1,5.2,-2.8],.19],[[9,5.8,-5.2],[8.1,4.0,-3.7],.14],
  [[-8,4,-2.8],[-9.2,2.5,-1.35],.13],[[-4,5.8,-4.4],[-2.9,4.2,-3.1],.15],[[1,4.8,-5.6],[2.5,3.2,-4.2],.12]
 ]){
  const curve=new T.CatmullRomCurve3([new T.Vector3(sx,sy,sz),new T.Vector3(sx+.18,sy-.35,sz+.06),new T.Vector3(ex,ey,ez)])
  add(new T.TubeGeometry(curve,18,r,8,false),heroRootMat,0,0,0)
  const mossCurve=new T.CatmullRomCurve3([new T.Vector3(sx,sy+.08,sz-.02),new T.Vector3(sx+.18,sy-.23,sz+.04),new T.Vector3(ex,ey+.08,ez-.02)])
  add(new T.TubeGeometry(mossCurve,12,r*.22,5,false),rootMossMat,0,0,0)
  const knot=add(new T.DodecahedronGeometry(1,1),rootKnotMat,sx,sy,sz,r*1.25,r*.86,r*1.1,rand()*Math.PI)
  knot.rotation.z=rand()*.5
 }
 // Hero root bridge. A broad, offset arc is built from a continuous spline
 // with two smaller companion roots. It frames the ruin like the PDF key art
 // and gives the camera a real near/mid/far landmark instead of a single pipe.
 const addRootArc=(points,radius)=>{
  const curve=new T.CatmullRomCurve3(points)
  const bark=add(new T.TubeGeometry(curve,52,radius,12,false),heroRootMat,0,0,0)
  bark.castShadow=true;bark.receiveShadow=true
  const cap=add(new T.TubeGeometry(curve,52,radius*.19,7,false),rootEdgeMat,0,radius*.64,0)
  cap.castShadow=true;cap.receiveShadow=false
  for(const t of [.18,.38,.61,.82]){
   const p=curve.getPointAt(t),n=curve.getTangentAt(t).normalize()
   const plate=new T.Mesh(new T.SphereGeometry(1,12,8),heroRootMat)
   plate.position.copy(p).add(new T.Vector3(0,radius*.28,0));plate.scale.set(radius*(.75+.1*Math.sin(t*11)),radius*.22,radius*(.42+.08*Math.cos(t*9)))
   plate.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);plate.castShadow=true;plate.receiveShadow=true;horizon.add(plate)
  }
  return curve
 }
 addRootArc([
  new T.Vector3(-12,.7,-8.4),new T.Vector3(-8,4.5,-8.1),new T.Vector3(-1,7.1,-7.2),
  new T.Vector3(7,8.35,-6.0),new T.Vector3(15,7.2,-4.8),new T.Vector3(22,3.6,-3.55)
 ],.53)
 addRootArc([
  new T.Vector3(-5,.45,-10.2),new T.Vector3(-1,3.1,-10.0),new T.Vector3(5,5.25,-8.8),
  new T.Vector3(11,5.65,-7.0),new T.Vector3(17,3.4,-5.0)
 ],.25)
 // A nearer shoulder of the same root crosses the ruin approach. Its lower
 // end stays outside the walkable pocket, while the raised middle forms the
 // unmistakable arch seen in the art guide when the camera faces the gate.
 addRootArc([
  new T.Vector3(1.5,1.1,-1.2),new T.Vector3(4.2,4.35,-2.0),new T.Vector3(8.8,6.85,-3.2),
  new T.Vector3(14.1,7.15,-3.7),new T.Vector3(19.2,4.4,-3.0)
 ],.36)
 // A few hanging rootlets sell the bridge as a living system and soften its
 // silhouette against the mountains without blocking the play space.
 const rootletMat=new T.MeshStandardMaterial({color:'#536648',roughness:.97,emissive:'#1c3425',emissiveIntensity:.12})
 for(const [x,y,z,lean] of [[-6,5.1,-8.1,-.18],[-1,7.05,-7.2,.12],[5,8.2,-6.2,-.1],[12,7.2,-5.1,.16],[18,4.3,-3.9,-.11]]){
  const curve=new T.CatmullRomCurve3([new T.Vector3(x,y,z),new T.Vector3(x+lean,y-1.15,z+.08),new T.Vector3(x+lean*1.7,y-2.25,z+.2)])
  add(new T.TubeGeometry(curve,16,.065,6,false),rootletMat,0,0,0)
 }
 const stone=(color,scale=.23)=>{
  const m=new T.MeshStandardMaterial({map:moss,bumpMap:moss,bumpScale:.09,roughness:.84,color})
  m.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec4 coord = vec4(position,1.);
    #ifdef USE_INSTANCING
     coord=instanceMatrix*coord;
    #endif
    vec3 pos=(modelMatrix*coord).xyz;
    vMapUv=(pos.xz+pos.y*vec2(.63,.87))*${scale.toFixed(3)};
    vBumpMapUv=vMapUv;`)
  }
  m.customProgramCacheKey=()=>String(scale)
  return m
 }
 const rock=stone('#c5d6c8',.32),ground=stone('#d1e4dd'),step=stone('#abd5bc',.36)
 const floor=mesh(new T.PlaneGeometry(32,32,140,140),ground,11,-.02,6)
 const positions=floor.geometry.attributes.position
 for(let i=0;i<positions.count;i++)positions.setZ(i,(rand()-.5)*.037)
 floor.geometry.computeVertexNormals();floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
 const original=high.material,stepOriginal=steps.children.map(c=>c.material)
 const rubble=new T.IcosahedronGeometry(1,3)
 const p=rubble.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const r=1+.12*Math.sin(x*4+y*6)*Math.cos(z*4)+.05*Math.cos(x*12-z*9)
  p.setXYZ(i,x*r,Math.sign(y)*Math.pow(Math.abs(y),.76)*r,z*r)
 }
 rubble.computeVertexNormals()
 const dummy=new T.Object3D(),boulders=[]
 for(let i=0;i<260;i++){
  const a=rand()*6.283, r=10+rand()*2
  boulders.push([11+Math.sin(a)*r,-.42,5+Math.cos(a)*r,1+rand()*1.4,.49+rand()**2*(Math.cos(a)<-.6?.5:1.5),1.5])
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
 for(let i=0;i<160;i++){
  const x=4+rand()*13,z=rand()*11,s=.018+rand()*.066
  boulders.push([x,0,z,s,s*.41,s*.72])
  leaf([x,.02,z],[x+.06,.024,z+.08],[x+.16,.03,z+.1],[x+.1,.026,z+.02],i%2?0xcc842f:0xc1a144)
 }
 for(let i=0;i<55;i++){
  const z=rand()*3+5,x=rand()*3+11.75,r=.055+rand()**3*.24
  boulders.push([x,-.008,z,r,r*.62,r*.75])
 }
 const stones=new T.InstancedMesh(rubble,rock,boulders.length)
 boulders.forEach(([x,y,z,w,h,d],i)=>{
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=rand()*6;dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix)
 })
 stones.castShadow=stones.receiveShadow=true;group.add(stones)
 const leaves=new T.BufferGeometry()
 leaves.setAttribute('position',new T.Float32BufferAttribute(plants,3))
 leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));leaves.setIndex(indices);leaves.computeVertexNormals()
 mesh(leaves,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x101805}),0,0,0).receiveShadow=true

 // World-space water. The mask packs wet, frozen and chasm cells. Smooth the
 // shoreline only near a transition so adjoining tiles have no internal seams.
 // Shafts above the far bank taper off toward the waterline.
 const rays=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q; void main(){
   float x=q.x-.42*q.y-.23;
   float light=exp(-x*x*26.)*(.7+.14*sin(x*117.)+.2*sin(x*48.)+.09*cos(x*366.));
   gl_FragColor=vec4(1.,.71,.32,light*.28*sin(3.14159*q.y));
  }`})
 mesh(new T.PlaneGeometry(9,7),rays,15,3.51,.25)
 const dust=[]
 for(let i=0;i<160;i++)dust.push(4+rand()*15,.16+rand()*4,rand()*9)
 const dustGeo=new T.BufferGeometry()
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(dust,3))
 const pollen=new T.Points(dustGeo,new T.PointsMaterial({color:0xffe39c,size:.027,transparent:true,opacity:.78,depthWrite:false}))
 group.add(pollen)
 const data=new Uint8Array(32*32*4),mask=new T.DataTexture(data,32,32)
 mask.magFilter=mask.minFilter=T.LinearFilter
 const pool=new T.ShaderMaterial({
  uniforms:{mask:{value:mask},vista:{value:vista},time:{value:0},moss:{value:moss}},
  vertexShader:`varying vec3 wp;
   void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:`
  varying vec3 wp;uniform float time;uniform sampler2D mask,vista,moss;
  void main(){
   vec2 p=wp.xz;
   float t=time*.7;
   float n=texture2D(moss,p*.43).r;
   vec3 bank=texture2D(mask,(p+vec2(4.5,10.5))/32.).rgb;
   float edge=max(bank.r,bank.g)+.22*min(bank.r,bank.g)+n*.45;
   if(bank.b>.47){gl_FragColor=vec4(vec3(.011,.026,.034)*(.1+n*4.+(1.-bank.b)*3.),1.);}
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
    vec3 ice=vec3(.20,.66,.84)+.25*n+.34*(1.-smoothstep(.02,.046,n));
    gl_FragColor=vec4(mix(water,ice,smoothstep(.25,.7,bank.g)),1.);
   }
   #include <colorspace_fragment>
  }`})
 const water=mesh(new T.PlaneGeometry(26,24),pool,11,.045,5)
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
 const blades=new T.BufferGeometry(),grass=[]
 for(let i=0;i<160;i++){
  const x=rand()-.5,z=rand()-.5
  grass.push(x-.047,0,z,x+.047,0,z,x+(rand()-.5)*.31,.17+rand()*.49,z+.15)
 }
 blades.setAttribute('position',new T.Float32BufferAttribute(grass,3));blades.computeVertexNormals()
 const straw=new T.MeshLambertMaterial({color:'#94a645',side:T.DoubleSide})
 const patch=new T.Group();group.add(patch)
 const flame=new T.ShaderMaterial({
  uniforms:pool.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D moss;uniform float time;
   void main(){
    float h=1.-v.y, n=texture2D(moss,v*vec2(.7,.5)-vec2(0.,time*.84)).r;
    float a=h*.93+n*.95-abs(v.x-.5)*1.21;
    gl_FragColor=vec4(1.,clamp(a*a,.12,.95),.09,smoothstep(.35,.65,a)*h*1.55);
   }`})
 const fire=new T.PlaneGeometry(1.12,1.18)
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
  data.fill(0);patch.clear()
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
   if(x<2||x>20||z< -2||z>12)continue
   const y=heightAt(x,z)
   if(['water','river','ice','gap'].includes(t))data[((z+10)*32+x+4)*4+(t==='ice'?1:t==='gap'?2:0)]=255
   if(t==='rock'){
    const o=mesh(rubble,rock,x,y+.32,z,patch);o.scale.set(.62,.73,.63);o.castShadow=true
   }
   if(t==='ford'){
    const o=mesh(rubble,step,x,y-.23,z,patch)
    o.scale.set(.59,.23,.62);o.castShadow=o.receiveShadow=true
    for(let i=0;i<3;i++){
     const a=i*2.2+.39
     mesh(rubble,rock,x+.48*Math.cos(a),.064,z+.48*Math.sin(a),patch).scale.set(.2,.114,.16)
    }
   }
   if(t==='plank')for(let i=0;i<4;i++)mesh(plank,bark,x,.105,z+(i-1.5)*.24,patch).rotation.y=i*.008
   if(t==='vine'){const o=vines.clone();o.position.set(x,y,z);patch.add(o)}
   if(t==='vegetation')mesh(blades,straw,x,y,z,patch)
   if(t==='fire')for(let i=0;i<3;i++)mesh(fire,flame,x,y+.57,z,patch).rotation.y=i*1.047
  }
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
  },update(time){
   pool.uniforms.time.value=time;waterfallClock.value=time;updateRoll(time)
   ruinGlow.intensity=1.02+.12*Math.sin(time*.72)
   runeGlow.intensity=.28+.08*(.5+.5*Math.sin(time*1.4+1.1))
   pollen.position.set(.22*Math.sin(time*.28),.18*Math.cos(time*.43),.16*Math.sin(time*.57))
   const pos=mistGeo.attributes.position
   for(let i=0;i<waterfallMist.length;i++){const p=waterfallMist[i];pos.setY(i,p.y+.025*Math.sin(time*1.8+p.phase));pos.setX(i,p.x+.035*Math.sin(time*1.2+p.phase));pos.setZ(i,p.z+.02*Math.cos(time*1.4+p.phase))}
   pos.needsUpdate=true
   const ridgePos=ridgeMistGeo.attributes.position
   for(let i=0;i<ridgeMist.length;i++){const p=ridgeMist[i];ridgePos.setY(i,p.y+.035*Math.sin(time*.22+p.phase));ridgePos.setX(i,p.x+p.spread*.08*Math.sin(time*.16+p.phase));ridgePos.setZ(i,p.z+p.spread*.05*Math.cos(time*.19+p.phase))}
   ridgePos.needsUpdate=true
   const sprayPos=sprayGeo.attributes.position
   for(let i=0;i<waterfallSpray.length;i++){const p=waterfallSpray[i];const pulse=.5+.5*Math.sin(time*2.2+p.phase);sprayPos.setY(i,p.y+.08*pulse);sprayPos.setX(i,p.x+p.drift*Math.sin(time*1.6+p.phase));sprayPos.setZ(i,p.z+.05*Math.cos(time*1.4+p.phase))}
   sprayPos.needsUpdate=true
   for(const f of waterfallFoam){
    const pulse=f.base*(.82+.18*Math.sin(time*2.4+f.phase))
    f.mesh.scale.set(pulse,1+.16*Math.sin(time*2.1+f.phase),pulse)
    f.mesh.position.y+=.0007*Math.sin(time*1.7+f.phase)
   }
   for(const stream of waterfallChannels){
    const phase=stream.userData.phase
    stream.position.x=.018*Math.sin(time*1.35+phase)
    stream.scale.y=1+.012*Math.sin(time*1.8+phase)
   }
  }}
}
