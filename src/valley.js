import * as T from 'three'

const {sin,cos,PI,exp}=Math
const tau=2*PI
const sat=x=>Math.min(1,Math.max(0,x))
const peak=x=>exp(-x*x)
const color=h=>new T.Color(h)

// Shared vertices let light roll across strata, bark and falling water.
function surface(nx,ny,sample){
 const xyz=[],uv=[],rgb=[],indices=[]
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=j/ny
  const [x,y,z,s=u,t=v,c]=sample(u,v)
  xyz.push(x,y,z);uv.push(s,t)
  if(c)rgb.push(c.r,c.g,c.b)
  if(i&&j){
   const d=j*(nx+1)+i,a=d-nx-2
   indices.push(a,a+1,d,a,d,d-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(rgb.length)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

export function createValley(parent,moss,woodland){
 // Local -Z points upriver. All banks and landmarks are fixed in world space.
 const valley=new T.Group()
 valley.position.set(11,0,5);valley.rotation.y=.62;parent.add(valley)
 const time={value:0},ivy=[]
 let seed=679
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function add(geometry,material,x=0,y=0,z=0){
  const o=new T.Mesh(geometry,material)
  o.position.set(x,y,z);valley.add(o);return o
 }
 const stone=new T.MeshStandardMaterial({map:moss,bumpMap:moss,bumpScale:.15,vertexColors:true,roughness:.87,side:T.DoubleSide})
 const shale=color('#6f97de'),lichen=color('#88ae83')
 // The four sides share corner samples at every radius, even in survey view.
 const corners=[[-320,-250],[420,-250],[420,370],[-320,370]]
 corners.forEach(([x0,z0],i)=>{
  const [x1,z1]=corners[(i+1)%4]
  const g=surface(328,44,(u,v)=>{
   const r=520*v*v
   const x=50+(x0+(x1-x0)*u-50)*(1+r/370)
   const z=60+(z0+(z1-z0)*u-60)*(1+r/310)
   const spur=sin(x*.047+z*.02)+cos(z*.063-x*.013)
   const folds=sin(x*.23+z*.16)+.6*cos(x*.12-z*.25)+.32*sin(z*.51-x*.42)
   const rise=sat((r-3+Math.min(r,12)*spur*.29)/36)
   const y=-.5+rise*(32+spur*9+folds*4+13*sin(r*.079+spur)+Math.min(78,r*.26))
   const c=shale.clone().lerp(lichen,sat(.84+folds*.21-y*.019)).multiplyScalar(2.35+folds*.42)
   return [x,y,z,(x+spur*3)*.035,(z+folds*1.4)*.035,c]
  })
  parent.add(new T.Mesh(g,stone))
 })

 // Wind-torn boughs share one geometry across the whole forest.
 // Reuse a single forked needle silhouette on every branch. Alpha testing
 // preserves the depth buffer for mist, shafts and moving actors.
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=192
 const ctx=canvas.getContext('2d')
 ctx.lineCap='round'
 function twig(x,y,u,v,w,shade){
  ctx.strokeStyle='rgb('+[shade,shade,shade].join(',')+')'
  ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 twig(2,96,248,96,7,160)
 for(let i=0;i<49;i++){
  const side=i%2?1:-1,x=4+i*4.65
  const l=(1-x/260)**.55*(53+rand()*31)
  const u=x+l*.74,v=96+side*l
  twig(x,96,u,v,4,175)
  for(let k=0;k<24;k++){
   const t=k/24,bx=x+(u-x)*t,by=96+(v-96)*t
   twig(bx,by,bx+rand()*15+6,by+side*(rand()*22-6),1.4+rand()*1.6,128+rand()*127)
  }
 }
 const bough=new T.CanvasTexture(canvas)
 function pine(layers=15,fans=9){
  const pos=[],colors=[],uv=[],idx=[]
  for(let layer=0;layer<layers;layer++){
   const j=14*layer/(layers-1)
   const y=.22+.052*j,r=.21*(1-j/16)
   for(let k=0;k<fans;k++){
    const a=k*tau/fans+j*2.4+rand()*.32
    const l=r*(.55+rand()*.74),drop=l*(.14+rand()*.64)-.037*j/15
    const c=color(j%3?'#234e43':'#3e6048').multiplyScalar(.55+rand()*.8)
    const base=pos.length/3
    for(const f of [0,1])for(const edge of [-1,1]){
     const d=l*f,w=edge*l*(fans===9?.39:.74)
     pos.push(d*cos(a)-w*sin(a),y-f*drop+edge*l*(.15+.18*sin(k*3+j))+.022*sin(k*2+j*3),d*sin(a)+w*cos(a))
     uv.push(f,(edge+1)*.5)
     colors.push(c.r*(.4+f),c.g*(.4+f),c.b*(.4+f))
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals()
  return g
 }
 const trees=[]
 // Keep the forest ring dramatic without turning the first approach into a
 // wall of crowns.  The valley is large enough that a slightly lighter ring
 // reads as depth, while the route from the southern spawn to the watercourt
 // remains visible from the elevated exploration camera.
 for(let i=0;i<196;i++){
  const a=rand()*tau,r=22+rand()*20,x=r*sin(a),z=-r*cos(a)
  if(z<0&&x>-11&&x<7&&r<23)continue
  // A broken south-facing window gives the player a sightline to the
  // waterfall and ruin.  It is deliberately irregular rather than a straight
  // corridor, so the forest still feels grown-in when the camera turns.
  if(z>0&&r<34&&Math.abs(x+z-8)<8&&Math.sin(a*7.0)>-.25)continue
  trees.push([x,z,4+rand()*8,-.08])
 }
 trees.push([-12,-9,12,0],[-10.8,-10,8,0],[2,-17,10,0],[11.8,-8,12,0],[12,-6,9,0])
 const needles=new T.InstancedMesh(pine(),new T.MeshLambertMaterial({map:bough,alphaTest:.38,vertexColors:true,side:T.DoubleSide}),trees.length)
 const trunks=new T.InstancedMesh(new T.CylinderGeometry(.004,.021,.98,9).translate(0,.48,0),new T.MeshStandardMaterial({color:'#413a32'}),trees.length)
 const dummy=new T.Object3D()
 trees.forEach(([x,z,h,y],i)=>{
  dummy.position.set(x,y,z);dummy.rotation.set(0,rand()*tau,(rand()-.5)*.16);dummy.scale.setScalar(h)
  dummy.updateMatrix();needles.setMatrixAt(i,dummy.matrix);trunks.setMatrixAt(i,dummy.matrix)
 })
 valley.add(needles,trunks)
 woodland.populate(pine(7,6),needles.material,trunks.geometry,trunks.material)

 // A stone aqueduct has actual openings through which the far forest is visible.
 const masonry=new T.MeshStandardMaterial({map:moss,bumpMap:moss,bumpScale:.14,color:'#94b6ce',roughness:.91})
 function arcade(count,w,h,x,z,angle){
  const profile=new T.Shape()
  profile.moveTo(0,-.7)
  for(let i=0;i<count;i++){
   const left=w*i+.17*w,r=.33*w
   profile.lineTo(left,-.7);profile.lineTo(left,h-r-.57)
   profile.absarc(left+r,h-r-.57,r,PI,0,true)
   profile.lineTo(left+2*r,-.7)
  }
  profile.lineTo(w*count,-.7);profile.lineTo(w*count,h);profile.lineTo(0,h);profile.closePath()
  const geo=new T.ExtrudeGeometry(profile,{depth:.87,curveSegments:10,bevelSize:.04,bevelThickness:.05,bevelSegments:2})
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.32,uv.getY(i)*.32)
  const structure=add(geo,masonry,x,0,z);structure.rotation.y=angle
  return structure
 }
 const viaduct=arcade(6,3.4,7.81,-15,-28,-.36)
 // Interrupted cornices and buttresses pick up light above the spray.
 const ledge=new T.BoxGeometry(1,1,1)
 function coping(parent,x,y,z,w,h,d){
  const block=new T.Mesh(ledge,masonry)
  block.position.set(x,y,z);block.scale.set(w,h,d);parent.add(block)
 }
 for(let i=0;i<7;i++){
  const x=3.4*i
  coping(viaduct,x,4.14,.52,.56,8.16,1.12)
  coping(viaduct,x,8.14,.52,.79,.19,1.28)
  if(i<6)coping(viaduct,x+1.7,7.77,.48,3.34,.21,1.09)
 }

 // The crest and sheet share one lip profile. Each drop turns over the
 // edge, accelerates towards the pool, and breaks up into individual strands.
 const flow=new T.ShaderMaterial({
  uniforms:{time,grain:{value:moss}},side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 q;
   void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;uniform sampler2D grain;uniform float time;
   void main(){
    float t=time*.32;
    float y=sqrt(q.y+.035);
    float x=q.x+.007*sin(q.x*39.+q.y*5.)+.003*sin(q.y*17.-time*3.+q.x*33.);
    float n=texture2D(grain,vec2(x*.81,y*.13-t*.23)).g;
    float jet=texture2D(grain,vec2(x*1.38,y*.38-t)).g;
    float line=texture2D(grain,vec2(x*3.3,y*.57-t*1.2)).g;
    float edge=smoothstep(.0,.085,min(x,1.-x)+.035*(n-.17));
    float foam=pow(q.y,4.)+.45*exp(-q.y*17.);
    float groove=sin(x*46.+1.7*sin(x*17.)+.38*sin(y*5.));
    float channel=sin(x*22.+.83*sin(53.*x)+.34*y);
    float strand=smoothstep(-.43,.7,groove+1.2*n);
    float sheet=smoothstep(-.92,.05,channel+line*1.2);
    float white=clamp(.05+n*1.27+jet*.94+line*.79+foam*.63+.14*strand,0.,1.);
    vec3 col=mix(vec3(.031,.125,.235),vec3(.76,.92,1.),white*white);
    float opacity=edge*clamp((.06+n*1.5+jet*.93+line*.94)*(.24+.81*strand)+foam,.0,.97);
    float streak=smoothstep(.73,1.,sin(x*187.+n*5.+y*3.));
    col+=vec3(.42,.48,.57)*streak*strand;
    opacity*=min(1.,.31+.69*sheet+foam*.62);
    gl_FragColor=vec4(col,opacity);
    #include <colorspace_fragment>
   }`
 })
 const mist=new T.ShaderMaterial({
  uniforms:{time,grain:{value:moss}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 q;
   void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;uniform sampler2D grain;uniform float time;
   void main(){
    vec2 p=q*2.-1.;
    float n=texture2D(grain,q*.68-vec2(.016,.074)*time).r;
    gl_FragColor=vec4(.64,.83,1.,(.24+n*1.21)*pow(max(0.,1.-dot(p,p)+n*.39),2.));
   }`
 })
 function cascade(x,z,w,h,base){
  const lip=u=>-.46*u+.19*sin(u*2)+.13*sin(u*6)+.04*cos(u*15)+.026*sin(u*37)
  const crest=u=>h-.15*u+.047*sin(u*3)+.037*cos(u*8)
  const bank=surface(136,38,(s,v)=>{
   const u=(s-.5)*w*2.35,y=v*(crest(u)+.6)-.6
   const shoulder=sat((Math.abs(u)/w-.4)*4)
   const ridgeEdge=peak((u/w-.74)*4)+peak((u/w+.63)*4)
   const folds=sin(u*4+y*.56)+.42*sin(9*u-y)+.32*cos(15*u+2*y)
   const crack=sin(y*6+sin(u*1.8)+.42*folds)
   const zFace=lip(u)+(.06*folds+.052*crack)*(1-v)+shoulder*(.72+.26*folds)
   const c=shale.clone().lerp(lichen,sat(v*5-4+.45*crack+shoulder*.38))
   c.multiplyScalar(.62+.25*folds+.13*crack+.34*shoulder)
   const edge=1.16*ridgeEdge+.32*folds+.16*crack-1.1*sat((Math.abs(u)/w-.86)*5)*h
   return [x+u,y+v*shoulder*edge+.046*sin(u*3)*v,z+zFace,u*.34+folds*.056,y*.33+crack*.045,c]
  })
  add(bank,stone)
  const lipEdge=bank.attributes.position
  for(let i=5;i<132;i+=2){
   const k=38*137+i
   if(Math.abs(i-68)>31&&lipEdge.getY(k)>.35)
    ivy.push([lipEdge.getX(k),lipEdge.getY(k),lipEdge.getZ(k)+.05])
  }
  // The upper pool feeds the bend even when viewed from above.
  add(surface(52,10,(s,v)=>{
   const u=(s-.5)*w
   return [x+u,crest(u)+.045,z+lip(u)-v*3.5,s,.07+v*.03]
  }),flow)
  for(const [dx,scale,offset] of [[0,1,0],[-.32,.16,.19],[.12,.09,.24],[.435,.059,.082],[-.099,.05,.05]]){
   add(surface(58,28,(s,v)=>{
    const u=w*((s-.5)*scale*(1+v*.10)+dx)
    const d=v*v
    return [x+u+.024*sin(u*6+v*4),crest(u)+.07-(crest(u)-base+.18)*d,
     z+lip(u)+offset+.15+.78*v-.16*exp(-v*16)+.05*sin(u*22),s,d]
   }),flow)
  }
  add(new T.PlaneGeometry(w*1.8,2.45),mist,x,base+.36,z+1.07)
  add(new T.PlaneGeometry(w*1.36,1.8),mist,x-.38,base+.42,z+1.56)
 }
 cascade(-7.95,-18.5,6.45,5.28,2.72)
 cascade(-5.24,-14.9,5.48,2.79,.19)

 // A twisted, fluted cross section follows a parallel-transport frame.
 // Moss grows on upward facing bark, not as a separate tube.
 const bark=new T.MeshStandardMaterial({vertexColors:true,map:moss,bumpMap:moss,bumpScale:.18,roughness:.79,side:T.DoubleSide})
 const sunTint=color('#ffb637').multiplyScalar(2.2)
 function root(points,r,start=1,end=.08){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const n=r>.25?72:32,frames=path.computeFrenetFrames(n,false)
  const len=path.getLength(),wood=color('#947572'),green=color('#98b266')
  const geo=surface(r>.25?64:14,n,(s,t)=>{
   const i=Math.round(t*n),a=s*tau+t*3+.47*sin(t*9)
   const dir=frames.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[i],sin(a))
   const grain=a-t*3.1+.14*sin(a*3+t*7)+.095*cos(t*13+a*2)
   const flute=cos(grain*7)+.56*cos(grain*13)+.22*cos(grain*23)
   const radius=r*(start*(1-t)+end*t+.25*sin(PI*t))*(1+.11*flute+.08*cos(t*24+a*2))
   const p=path.getPointAt(t).addScaledVector(dir,radius)
   const c=wood.clone().lerp(green,sat((dir.y-.38)*2.6+.38*sin(t*35)+.24*flute))
   const rim=peak((p.x-7.55)*.44)*sat((p.y-4)*.88)
   c.multiplyScalar(.87+.34*flute+.32*dir.y)
   c.add(sunTint.clone().multiplyScalar(rim*sat(.31+flute*.41+dir.y*.67)))
   return [p.x,p.y,p.z,grain*1.13,t*len*.148,c]
  })
  add(geo,bark)
  // Anchor moss curtains to the actual silhouette of the fluted wood.
  if(r>.4){
   const p=geo.attributes.position
   for(let j=4;j<n-2;j+=2){
    const axis=path.getPointAt(j/n)
    let best=-Infinity,k=0
    for(let i=0;i<64;i++){
     const id=j*65+i,score=p.getZ(id)+p.getY(id)*(.42+.36*sin(j*.37))
     if(score>best){best=score;k=id}
    }
    if(p.getY(k)>1&&p.getZ(k)>axis.z&&sin(j*.31+r*17)>.04)
     ivy.push([p.getX(k),p.getY(k),p.getZ(k)+.04])
   }
  }
 }
 root([[14,-.45,-7],[11,3.9,-9],[8,5.4,-10],[4,4.1,-11],[1,2.6,-11],[-2,-.4,-10]],1.04,1.55,.53)
 root([[12,-.5,-7],[10,4,-9],[7,5.3,-10],[5,3.95,-10.2],[3,3.1,-9.7],[1,-.4,-9.1]],.65,1.5,.29)
 root([[13,-.3,-7],[10.8,3.2,-8.1],[8.8,4.8,-8.9],[7,5.1,-9],[5,4.5,-9.8],[2.5,2.3,-10]],.44,1.25,.2)
 root([[5,4.5,-10],[3.7,3.65,-10.5],[2.25,3.4,-10.4],[1.25,2.18,-10.1],[-1,.08,-9.4]],.3,1,.14)
 root([[9,5.6,-10],[6,4.3,-10],[3,4.2,-11],[.3,2.6,-12],[-3,.3,-13]],.48,1,.32)
 root([[4,3.6,-10],[2.7,2.8,-9.5],[2,1,-9.7],[-.4,-.1,-9]],.36)
 root([[-14,-.4,-7.8],[-12.25,2.2,-7.05],[-10,1.6,-7.65],[-8.9,.1,-7.15]],.48,1,.09)
 root([[-15,-.4,-6],[-13,2,-7],[-11,2.1,-8],[-9,.55,-9],[-6,0,-9]],.89,1.5,.16)
 for(let i=0;i<19;i++){
  const x=rand()*7+.4,y=2.58+x*.36,z=-10.6+rand()*.38
  root([[x,y,z],[x+.17,y-.52,z+.13],[x+.1,y-.8-rand()*1.05,z+.16]],.026+rand()*.044)
 }
 // Clumps of trailing leaves break the clean outline of the roots.
 const fronds=[]
 function trailing(x,y,z,count){
  for(let i=0;i<count;i++){
   const a=rand()*tau,u=x+.31*cos(a),v=z+.19*sin(a)
   const length=.14+rand()**2*.78
   for(let j=0;j<8;j++){
    const t=j/8,side=j%2?1:-1
    fronds.push([u+.074*sin(4*t+a)+.047*side,y-t*length,v+.07*t,
     .139*(1-.59*t)*(.56+rand()),a+j*.4,side*(.33+rand()*.8),rand()])
   }
  }
 }
 for(const p of [[2.41,3.93,-10.09],[3.4,4.34,-10.44],[5.31,4.85,-9.38],[7.36,5.83,-8.46],
   [8.08,5.93,-8.43],[9.56,4.56,-8.12],[-11.5,3.03,-7.21],[-10.6,2.48,-7.14],[-9.9,1.96,-7.22]])trailing(...p,16)
 for(const p of ivy)trailing(...p,8)
 const leafGeo=new T.OctahedronGeometry(1,0)
 const leaves=new T.InstancedMesh(leafGeo,new T.MeshLambertMaterial({emissive:'#122315'}),fronds.length)
 fronds.forEach(([x,y,z,s,a,tilt,k],i)=>{
  dummy.position.set(x,y,z);dummy.rotation.set(.45,a,tilt)
  dummy.scale.set(s*.46,s,s*.16);dummy.updateMatrix()
  leaves.setMatrixAt(i,dummy.matrix)
  leaves.setColorAt(i,color('#24483a').lerp(color('#c3c957'),k**1.53))
 })
 valley.add(leaves)
 // Broken retaining walls tie the gate into the hillside.
 for(const side of [-1,1]){
  const wall=new T.Group()
  valley.add(wall);wall.position.set(6.35+side*2.22,0,-9);wall.rotation.y=side*.44-.13
  for(let j=0;j<5;j++){
   const h=3.77-j*.66+.18*cos(j*3),x=side*(j*.85+.425)
   coping(wall,x,h*.5,0,.875,h,.84)
   coping(wall,x,h,0,.89,.17,.98)
   if(j%2===0)coping(wall,x,h*.5,.36,.35,h+.68,.57)
  }
 }
 const gate=arcade(1,4.8,4.35,4.05,-9.8,-.13)
 for(let i=0;i<13;i++){
  const a=(i+.5)*PI/13
  const stone=add(ledge,masonry,6.35+1.72*cos(a),2.2+1.72*sin(a),-8.59+.216*cos(a))
  stone.rotation.order='YXZ';stone.rotation.set(0,-.13,a)
  stone.scale.set(.36,.392,.25)
 }
 for(const x of [4.28,8.42]){
  for(let i=0;i<8;i++)coping(valley,x,.28+.53*i,-8.5+.13*(x-6.35),1.02,.497,1.16)
  coping(valley,x,4.22,-8.5+.13*(x-6.35),1.18,.22,1.29)
 }
 const dark=new T.MeshStandardMaterial({color:'#13212a'})
 const door=add(new T.BoxGeometry(4.6,4,.22),dark,6.42,1.91,-9.68)
 door.rotation.y=gate.rotation.y
 for(let i=-4;i<=4;i++){
  add(new T.CylinderGeometry(.04,.04,3.56,8),masonry,6.4+i*.34,1.78,-9.25+i*.046)
 }
 const rune=new T.MeshStandardMaterial({color:'#7effdf',emissive:'#279983',emissiveIntensity:1})
 for(const side of [-1,1]){
  const x=6.35+side*2.02,z=-8.55+side*.27
  const pilaster=add(new T.BoxGeometry(.91,4.1,.96),masonry,x,2,z-.09)
  pilaster.rotation.y=-.13
  const plaque=add(new T.CylinderGeometry(.46,.48,.13,32),dark,x,2.85,z+.68)
  plaque.rotation.x=PI/2
  const spiral=Array.from({length:51},(_,i)=>{
   const a=i*.26,r=.37*(1-i/54)
   return new T.Vector3(x+r*cos(a),2.85+r*sin(a),z+.773)
  })
  add(new T.TubeGeometry(new T.CatmullRomCurve3(spiral),60,.025,6),rune)
  root([[x,4.9,-10],[x+.32,3.8,z+.38],[x+side*.52,2.6,z+.4],[x+.23,.8,z+.75],[x-side*1.45,-.06,z+1.2]],.3,1.15)
 }
 // Warm scattered light behind the arch, with a much cooler spray plume.
 const glow=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:mist.vertexShader,
  fragmentShader:`varying vec2 q;
   void main(){
    vec2 v=q-.5;
    float r=length(v);
    float falloff=exp(-r*10.)+exp(-r*37.)*1.6;
    gl_FragColor=vec4(1.,.67,.28,1.24*falloff*(1.-smoothstep(.36,.5,r)));
   }`
 })
 add(new T.PlaneGeometry(8,8),glow,7.34,5.82,-7.7)
 add(new T.PlaneGeometry(2.4,2.4),glow,7.34,5.82,-7.68)
 add(new T.PlaneGeometry(10,3.9),mist,-4.4,1.15,-12.4)
 add(new T.PlaneGeometry(8,3.5),mist,-.58,2.69,-18.55)
 add(new T.PlaneGeometry(8,4.6),mist,-9,3.34,-21)
 add(new T.PlaneGeometry(7,5),mist,4.2,3.43,-15.3)
 // Clip only the scenic layer if the player orbits into a root or hillside.
 // Perspective depth stays relative to the focus as the player zooms.
 const clearance={value:0}
 for(const material of new Set(valley.children.map(o=>o.material).filter(Boolean))){
  material.onBeforeCompile=shader=>{
   shader.uniforms.valleyNear=clearance
   if(material===needles.material||material===trunks.material){
    // Clear entire trees along the sightline, without slicing the crown.
    shader.vertexShader='uniform float valleyNear;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 base=(modelViewMatrix*instanceMatrix[3]).xyz;
     float depth=-base.z;
     float edge=smoothstep(3.6,6.5,abs(base.x));
     float front=1.-smoothstep(valleyNear+3.7,valleyNear+6.1,depth);
     transformed*=1.-front*(1.-edge)*smoothstep(.1,2.,valleyNear);`)
    return
   }
   shader.fragmentShader='uniform float valleyNear;\n'+shader.fragmentShader.replace(
    /void main\s*\(\s*\)\s*\{/,
    'void main(){ if(1.0/gl_FragCoord.w < valleyNear) discard;'
   )
  }
 }
 return (elapsed,focusDistance)=>{
  time.value=elapsed
  clearance.value=Math.max(0,focusDistance-4.6)*(1-sat((focusDistance-24)/16))
 }
}
