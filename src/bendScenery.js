import {bend,blooms} from './thunderBend.js'

export function createBendScenery(T,world){
 const group=new T.Group()
 world.add(group);group.visible=false
 group.position.set(bend.x,0,bend.z)
 const metal=new T.MeshStandardMaterial({color:'#c27b41',metalness:.34,roughness:.35})
 const jade=new T.MeshStandardMaterial({color:'#387778',roughness:.6})
 const gold=new T.MeshBasicMaterial({color:'#fff9a4'})
 const bright=new T.MeshBasicMaterial({color:'#fffbe8',transparent:true,depthWrite:false})
 function put(parent,geo,mat,x,y,z){
  const obj=new T.Mesh(geo,mat)
  obj.position.set(x,y,z);parent.add(obj);return obj
 }
 plantWillows(T,group)
 const flowers=[],pearl=new T.SphereGeometry(1,12,9)
 for(const {x,z} of blooms){
  const root=new T.Group()
  group.add(root);root.position.set(x-bend.x,0,z-bend.z)
  put(root,new T.CylinderGeometry(.11,.36,.63,9),jade,0,.31,0)
  for(const y of [.15,.41,.55])put(root,new T.TorusGeometry(.32-y*.31,.034,7,22),metal,0,y,0).rotation.x=Math.PI/2
  for(let j=0;j<10;j++){
   const a=j*Math.PI*.2,wrap=new T.Group()
   root.add(wrap);wrap.rotation.y=a
   const part=put(wrap,pearl,j%2?metal:jade,0,j%2?.71:.55,.24)
   part.scale.set(.122,.063,j%2?.35:.42);part.rotation.x=j%2?-.87:-.28
   if(j%2)put(wrap,pearl,gold,0,.95,.44).scale.setScalar(.05)
  }
  const gem=put(root,new T.OctahedronGeometry(.2),gold,0,1,0)
  gem.scale.y=1.65
  const ring=put(root,new T.TorusGeometry(.65,.015,5,40),gold,0,.115,0)
  ring.rotation.x=-Math.PI/2
  flowers.push({gem,ring,root})
 }
 // Filaments follow the actual creature when a gust moves it.
 const filament=new T.LineBasicMaterial({color:'#ffe384',transparent:true,depthWrite:false})
 const cables=flowers.map(()=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(25*3),3))
  const arc=new T.Line(g,filament);arc.frustumCulled=false;group.add(arc);return arc
 })
 const bolt=new T.Group();bolt.name='willow-bolt';world.add(bolt);bolt.visible=false
 const rod=new T.CylinderGeometry(1,1,1,7)
 const up=new T.Vector3(0,1,0)
 for(let i=0;i<16;i++){
  const a=new T.Vector3(Math.sin(i*17)*.32,i*.62,Math.sin(i*54)*.21)
  const b=new T.Vector3(Math.sin((i+1)*17)*.32,(i+1)*.62,Math.sin((i+1)*54)*.21)
  const mid=a.clone().lerp(b,.5),delta=b.sub(a)
  const part=put(bolt,rod,bright,mid.x,mid.y,mid.z)
  part.scale.set(.059,delta.length()+.043,.059)
  part.quaternion.setFromUnitVectors(up,delta.normalize())
 }
 const flare=put(bolt,new T.TorusGeometry(1,.028,6,40),bright,0,.2,0)
 flare.rotation.x=-Math.PI/2
 let flashTime=-10
 function flash(p,t){
  flashTime=t;bolt.position.set(p.x,p.y||0,p.z)
 }
 function update(t,show,anchor,free){
  group.visible=show
  const age=t-flashTime
  bolt.visible=age<.53
  bright.opacity=Math.max(0,1-age/.53)
  flare.scale.setScalar(.25+age*3)
  if(!show)return
  filament.opacity=.63+.24*Math.sin(t*9)
  gold.color.set(free?'#80fff4':'#fff39a')
  flowers.forEach(({gem,ring,root},i)=>{
   const y=1.14+.075*Math.sin(t*3+i)
   gem.rotation.y=t;gem.position.y=y
   ring.scale.setScalar(1.08+.09*Math.cos(t*3))
   const line=cables[i]
   line.visible=!free&&!!anchor
   if(!line.visible)return
   const attr=line.geometry.attributes.position
   for(let k=0;k<=24;k++){
    const s=k/24,w=Math.sin(Math.PI*s)
    const wiggle=w*Math.sin(k*17+Math.floor(t*12))*.092
    attr.setXYZ(k,root.position.x*(1-s)+(anchor.x-bend.x+(i?.36:-.36))*s,
     y+(1.84-y)*s-w*.52+wiggle,1-s+(anchor.z-bend.z+.26)*s+wiggle)
   }
   attr.needsUpdate=true
  })
 }
 return {flash,update}
}

// A fork of hanging amber willows marks the river bend at ground level.
// Branch, foliage and blossom batches are shared by both trees.
function plantWillows(T,parent){
 let seed=352
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const v=(...a)=>new T.Vector3(...a),up=v(0,1,0)
 const d=new T.Object3D()
 function cluster(geometry,limit,lit=false){
  const m=new T.InstancedMesh(geometry,lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.94}),limit)
  if(geometry===blade)m.material.side=T.DoubleSide
  m.count=0;m.castShadow=!lit;m.receiveShadow=!lit;parent.add(m)
  return (p,w,h,l,c,q)=>{
   d.position.copy(p);d.scale.set(w,h,l)
   if(q)d.quaternion.copy(q)
   else if(geometry===blade)d.rotation.set(rnd()*1.7-.5,rnd()*6.28,rnd()*1.6-.8)
   else d.rotation.set(rnd()*.6-.3,rnd()*6.28,rnd()*.42-.21)
   d.updateMatrix()
   m.setMatrixAt(m.count,d.matrix);m.setColorAt(m.count++,new T.Color(c))
  }
 }
 // Many tiny leaf silhouettes soften the broad masses without adding a
 // draw per branch. The ridged centre catches the oblique river light.
 const blade=new T.BufferGeometry()
 blade.setAttribute('position',new T.Float32BufferAttribute([0,0,-1,-1,0,0,0,.19,.04,1,0,0,0,-.14,1],3))
 blade.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);blade.computeVertexNormals()
 const spray=cluster(blade,18000)
 const wood=cluster(new T.CylinderGeometry(.84,1,1,9),720)
 const leaf=cluster(new T.IcosahedronGeometry(1,1),2300)
 const bloom=cluster(new T.OctahedronGeometry(1),400,true)
 function limb(path,width,c){
  const spline=new T.CatmullRomCurve3(path)
  let prev=path[0]
  const n=Math.max(6,path.length*3)
  for(let k=1;k<=n;k++){
   const p=spline.getPoint(k/n),dir=p.clone().sub(prev)
   const r=width*(1-.91*(k-1)/n)
   const middle=prev.clone().lerp(p,.5)
   wood(middle,r,dir.length()+r*.33,r,c,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
   prev=p
  }
 }
 for(const [x,z,sign,s] of [[-7,-13,1,1.24],[9,-17,-1,.93]]){
  const P=(a,h,b)=>v(x+sign*a*s,h*s,z+b*s)
  limb([P(0,-1,0),P(-.7,2,.2),P(.22,4,0),P(2,5.2,-.4),P(3.7,8,0)],1.09,'#3e354b')
  for(let j=0;j<11;j++){
   const a=j*2.4,r=2.1+rnd()*3
   const tip=P(r*Math.sin(a),-.22,r*Math.cos(a))
   limb([P(-.55,1.9,.2),P(Math.sin(a),.52,Math.cos(a)),P(1.9*Math.sin(a+.2),.28,1.9*Math.cos(a+.2)),tip],.34+rnd()*.25,'#4b4154')
   for(let k=0;k<5;k++){
    const center=tip.clone().add(v(rnd()*2-1,.32,rnd()*2-1)),r=.32+rnd()*.52
    leaf(center,r*1.2,r,r*.91,'#434656')
    leaf(center.add(v(0,r*.62,0)),r*1.15,r*.38,r*.93,'#386446')
    for(let j=0;j<9;j++)spray(center.clone().add(v((rnd()-.5)*r*2,.23,(rnd()-.5)*r*2)),.115,.14,.31,j%2?'#639944':'#a8b659')
   }
  }
  for(let j=0;j<15;j++){
   const a=j*2.4,r=2.4+rnd()*3.5,dx=r*Math.sin(a),dz=r*Math.cos(a)
   const y=4.8+j*.29,base=(y-6)*.56
   const tip=P(base+dx,y,dz)
   limb([P(base-.5,y*.58,0),P(base+dx*.44,y*.77,dz*.36),P(base+dx*.82,y*.85,dz*.78),tip],.34*s,'#4b3546')
   for(let k=0;k<23;k++){
    const q=tip.clone().add(v(rnd()*3-1.5,rnd()*1.3-.75,rnd()*3-1.5))
    const top=q.y>tip.y
    const w=.74+rnd(),h=.37+rnd()*.41,l=.67+rnd()*.55
    leaf(q,w*.85,h*.84,l*.86,top?'#d59039':'#a34031')
    for(let j=0;j<21;j++){
     const a=rnd()*6.283,b=rnd()*2-1,f=Math.sqrt(1-b*b)
     const tip=q.clone().add(v(w*Math.sin(a)*f,h*b,l*Math.cos(a)*f))
     spray(tip,.11+rnd()*.14,.3,.21+rnd()*.29,top||b>0?(rnd()<.53?'#ffcc53':'#ffa52e'):(rnd()<.6?'#e55f23':'#ff982d'))
    }
   }
   for(let k=0;k<6;k++){
    const b=tip.clone().add(v(rnd()*4-2,0,rnd()*3-1.5)),length=1+rnd()*2.7
    for(let i=0;i<6;i++){
     b.y-=length/6;b.x+=Math.sin(i*.8+k)*.13
     leaf(b,.036,length*.2,.042,i<3?'#d67c33':'#ffbc4c')
     for(let j=0;j<2;j++)spray(b.clone().add(v((j-.5)*.25,.05,0)),.064,.16,.27,j?'#ffc85c':'#ffae29')
     if(i===5||i===3)bloom(b,.063,.104,.063,'#fff6b8')
    }
   }
  }
 }
 for(let i=0;i<230;i++){
  const a=rnd()*6.28,r=2+rnd()*8
  leaf(v(Math.cos(a)*r,.049,Math.sin(a)*r-4),.042+rnd()*.048,.014,.14,i%3?'#ffb44e':'#ffdb67')
 }
}
