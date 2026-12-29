import {basinBounds} from './courtRules.js'
import * as T from 'three'

// The opening party spots points of interest. A moving ranger immediately
// recalls them to formation. Scouting never changes a tile or spends a move.
export function courtPlacement(field,player,clock) {
 const p=player.position
 const portrait=innerWidth/innerHeight<.7
 const opening=Math.hypot(p.x-10.8,p.z-9)<.25
 return (actor,index,slot)=>{
  const id=actor.userData.creatureId
  if(opening){
   const look=Math.sin(clock*1.15)
   if(id==='emberling'&&index===0&&field.walk(9,8))
    return {x:portrait?9.33:8.94,z:8.08,yaw:1.53+.39*look}
   if(id==='voltkit'&&index===1)
    return {x:12.01,z:9.32,yaw:1.37+.22*look}
   if(id==='brookit'&&index===2&&field.get(13,8)==='water')
    return {x:portrait?13.18:13.48,z:7.94,yaw:1.87+.24*look}
  }
  // Keep the companions on the near bank when a normal slot falls into
  // the chasm, a thorn wall or a fire. Flying partners may hover over water.
  const legal=(x,z)=>basinBounds(x,z)&&
    (field.walk(x,z)||id==='galeowl'&&['river','gap'].includes(field.get(x,z)))&&field.get(x,z)!=='fire'
  for(const t of [1,.8,.6,.4,.2]){
   const x=p.x+(slot.x-p.x)*t,z=p.z+(slot.z-p.z)*t
   if(legal(x,z))return {x,z}
  }
  return {x:p.x,z:p.z}
 }
}

// Ripples and droplets use a fixed pool. Only the actual water tiles react.
export function courtSpray(parent){
 const rings=new T.InstancedMesh(new T.RingGeometry(.97,1,42).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xcafaff,opacity:.65,transparent:true,depthWrite:false}),32)
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),
  new T.MeshBasicMaterial({color:0xc0f4ff,opacity:.88,transparent:true,depthWrite:false}),192)
 parent.add(rings,drops)
 const dummy=new T.Object3D()
 rings.frustumCulled=drops.frustumCulled=false
 const tracks=new WeakMap(),pulses=[]
 const wet=(f,x,z)=>['water','river'].includes(f.get(x,z))
 return (field,subjects,dt)=>{
  const walked=a=>{
   const p=a.position
   const trace=tracks.get(a)||{x:p.x,z:p.z,t:0}
   tracks.set(a,trace)
   const water=a.userData.wading=wet(field,p.x,p.z)&&p.y<.08&&a.userData.type!=='风'
   const d=Math.hypot(trace.x-p.x,trace.z-p.z)
   trace.t+=dt
   if(!water){trace.x=p.x;trace.z=p.z;trace.t=0;return}
   const play=a.userData.creatureId==='brookit'
   if((trace.t>.105&&d>.26)||trace.t>(play?1.32:2.8)){
    trace.t=0;trace.x=p.x;trace.z=p.z
    pulses.push({x:p.x,z:p.z,age:0,splash:d>.2||play})
   }
  }
  for(const a of subjects)walked(a)
  if(pulses.length>32)pulses.splice(0,pulses.length-32)
  rings.count=drops.count=0
  for(let i=pulses.length-1;i>=0;i--){
   const v=pulses[i],t=v.age+=dt
   if(t>=.81||!wet(field,v.x,v.z)){pulses.splice(i,1);continue}
   const r=.08+t*.62
   dummy.position.set(v.x,.063,v.z)
   dummy.scale.setScalar(r);dummy.updateMatrix()
   rings.setMatrixAt(rings.count++,dummy.matrix)
   if(!v.splash||t>.4)continue
   for(let k=0;k<6;k++){
    const a=k*2.4+i,y=t*((k%3)*.62+2.25-9*t)
    if(y<0)continue
    dummy.position.set(v.x+Math.cos(a)*r*1.45,y+.065,v.z+Math.sin(a)*r*1.45)
    dummy.scale.set(.015,.025,.015);dummy.updateMatrix()
    drops.setMatrixAt(drops.count++,dummy.matrix)
   }
  }
  rings.instanceMatrix.needsUpdate=drops.instanceMatrix.needsUpdate=true
 }
}

// Draw just the exposed edges of contiguous cells. The same projection
// shows mist and displaced objects in the field and in tactical targeting.
export function footprint(cells,project,color,alpha=.17){
 if(!cells?.length)return ''
 const keys=new Set(cells.map(c=>c.x+','+c.z))
 const offsets=[[0,-1],[1,0],[0,1],[-1,0]]
 let fill='',edge=''
 for(const {x,z} of cells){
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
   const p=project({x:x+u*.5,z:z+v*.5},.13)
   return Math.round(p.x)+','+Math.round(p.y)
  })
  fill+='M'+points.join('L')+'Z'
  offsets.forEach(([u,v],i)=>{
   if(!keys.has((x+u)+','+(z+v)))edge+='M'+points[i]+'L'+points[(i+1)%4]
  })
 }
 return '<path d="'+fill+'" fill="'+color+'" fill-opacity="'+alpha+'"/><path d="'+edge+'" stroke="'+color+'" stroke-width="1.8" fill="none"/>'
}

export function reactionOverlay(reaction,project){
 if(!reaction)return ''
 let svg=footprint(reaction.mist,project,'#cbfbff',.25)
 const roll=reaction.roll
 if(roll){
  const p=project(roll.from,.64),q=project(roll.to,.28)
  const d=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
  svg+='<path d="M'+p.x+','+p.y+'L'+q.x+','+q.y+'" fill="none" stroke="#ffeb9f" stroke-width="4"/>'
  svg+='<path d="M2 0L-12 -8L-9 0L-12 8Z" transform="translate('+q.x+' '+q.y+') rotate('+d+')" fill="#ffeb9f"/>'
 }
 return svg
}

// A crest travels across the actual changed cells. Reuse the same draw
// buffers for tactical casts, free exploration and the spring encounter.
export function courtSurge(parent,heightAt){
 const size=400,matrix=new T.Object3D()
 function batch(geometry,opacity){
  const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({
   transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  }),size)
  mesh.frustumCulled=false;mesh.count=0;parent.add(mesh)
  return mesh
 }
 const crests=batch(new T.RingGeometry(.928,1,30).rotateX(-Math.PI/2),.68)
 const shards=batch(new T.OctahedronGeometry(1),.71)
 shards.material.blending=T.NormalBlending
 shards.material.side=T.FrontSide
 const colors={water:0x6adbff,ice:0xc6faff,fire:0xff7c22,rock:0xffc881,plank:0x68ffdd,bolt:0xffea5e,landing:0x8afbc3}
 const waves=[]
 function play(origin,reaction){
  if(!origin||!reaction)return
  const add=(p,type,delay)=>{
   if(!colors[type])return
   waves.push({x:p.x,z:p.z,y:heightAt(p.x,p.z)+.095,type,t:-delay})
  }
  for(const p of reaction.cells||[])add(p,p.value,Math.min(.46,.105*Math.hypot(p.x-origin.x,p.z-origin.z)))
  const cells=reaction.conduction||[]
  cells.forEach((p,i)=>add(p,'bolt',.47*i/cells.length))
 }
 const tint=new T.Color()
 function write(mesh){
  if(mesh.count>=size)return
  matrix.updateMatrix()
  mesh.setColorAt(mesh.count,tint)
  mesh.setMatrixAt(mesh.count++,matrix.matrix)
 }
 function update(dt){
  crests.count=shards.count=0
  for(let i=waves.length-1;i>=0;i--){
   const w=waves[i],{x,y,z,type}=w
   w.t+=dt
   if(w.t<0)continue
   const ice=type==='ice',bolt=type==='bolt'
   const p=w.t/(ice?.92:bolt?.42:.65)
   if(p>=1){waves.splice(i,1);continue}
   const k=Math.sin(p*Math.PI),radius=.1+.66*(1-(1-p)**2)
   tint.setHex(colors[type]).multiplyScalar(.72+.28*k)
   matrix.rotation.set(0,0,0)
   matrix.position.set(x,y,z);matrix.scale.setScalar(radius*k);write(crests)
   for(let j=0;j<4;j++){
    const a=x*13+z*29+j*1.57
    const r=ice?.31:.07+.44*p
    const h=(ice?.37:bolt?.49:.20)*k*(.77+.24*Math.cos(a*3))
    matrix.position.set(x+r*Math.cos(a),y+h*(ice?1:1.4),z+r*Math.sin(a))
    matrix.rotation.set(.46*Math.sin(a),a,-.46*Math.cos(a))
    const width=(ice?.078:bolt?.033:.052)*k
    matrix.scale.set(width,h,width);write(shards)
   }
  }
  for(const mesh of [shards,crests])if(mesh.count){
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
 }
 return {play,update,clear(){waves.length=0;update(0)}}
}

// A pair of luminous wakes follows the animal's actual turns. At the last
// footfall the wake opens into a small spiral and then settles to fireflies.
export function trailGlints(parent){
 const geometry=new T.BufferGeometry()
 const points=new T.BufferAttribute(new Float32Array(12*28*3),3)
 const sizes=new T.BufferAttribute(new Float32Array(12*28),1)
 geometry.setAttribute('position',points)
 geometry.setAttribute('size',sizes)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute float size;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(size*445./max(1.,-p.z),1.,42.);
   }`,
  fragmentShader:`
   void main(){
    vec2 p=abs(gl_PointCoord-.5)*2.;
    float r=length(p);
    float glow=.44*pow(max(0.,1.-r),2.);
    float core=1.-smoothstep(.01,.105,p.x*p.y+.08*r);
    gl_FragColor=vec4(mix(vec3(1.,.54,.09),vec3(1.,1.,.79),core),glow+core*(1.-smoothstep(.48,1.,r)));
   }`
 })
 const sparks=new T.Points(geometry,material)
 sparks.frustumCulled=false;parent.add(sparks)
 return (animals,time,curious)=>{
  let n=0
  // Before a cast, a small arch of glints connects the curious animal to
  // the investigated spot. The actual walk follows the safe ground route.
  if(curious)for(const [a,path] of curious){
   const p=a.position,q=path.at(-1)
   for(let i=0;i<12;i++){
    const k=(time*.72+i/12)%1
    points.setXYZ(n,p.x+(q.x-p.x)*k,1.45-1.28*k+Math.sin(k*Math.PI)*1.05,p.z+(q.z-p.z)*k)
    sizes.setX(n,(.68+.55*Math.sin(k*Math.PI))*(i%3===0?1:.62))
    n++
   }
  }
  for(const a of animals){
   if(curious?.has(a))continue
   const t=a.userData.trail,p=a.position
   const age=t.arrived==null?-1:time-t.arrived
   const burst=age<0?0:Math.max(0,1-age/1.65)
   if(age<0){
    t.wake??=[]
    if(!t.wake.length||p.distanceTo(t.wake[0])>.12)t.wake.unshift(p.clone())
    if(t.wake.length>14)t.wake.pop()
   }
   const total=age<0?t.wake.length*2:burst?28:6
   for(let i=0;i<total;i++){
    const phase=i*2.4+time*2.2,twinkle=.5+.5*Math.sin(phase*2.5)
    if(age<0){
     const q=t.wake[i>>1],side=i%2?1:-1,w=.38+.12*Math.cos(phase)
     points.setXYZ(n,q.x+side*w*Math.cos(a.rotation.y),q.y+.26+twinkle*.34,q.z-side*w*Math.sin(a.rotation.y))
     sizes.setX(n,(1-i/28)*(.62+twinkle*.58))
    }else{
     const radius=1.08+(i%4)*.22*burst, rise=(time*.55+i*.618)%1
     points.setXYZ(n,p.x+Math.cos(phase)*radius,p.y+.25+rise*(1.15+burst),p.z+Math.sin(phase)*radius)
     sizes.setX(n,(.3+.9*twinkle)*Math.sin(Math.PI*rise)*(i<6?.74:burst))
    }
    n++
   }
  }
  sparks.visible=n>0
  geometry.setDrawRange(0,n)
  if(n)points.needsUpdate=sizes.needsUpdate=true
 }
}
