import {hearths} from './fieldAbilities.js'

export const mill={x:-116,z:-97}
export const inlet={x:mill.x-2,z:mill.z-1}
const upstream={x:mill.x-4,z:mill.z-3}
export function seedMill(f){
 f.millMode=''
 f.millFords=new Set()
 for(let dx=-10;dx<=9;dx++)for(let dz=-10;dz<=6;dz++){
  const pool=((dx+5)/4.3)**2+((dz+5)/3.7)**2
  const outlet=dx>=0&&Math.abs(dz-Math.round(Math.sin(dx*.32)*2))<=Number(dx>1)
  if(pool<1||outlet)f.set(mill.x+dx,mill.z+dz,'water')
  else if(pool<1.34&&dz<-2)f.set(mill.x+dx,mill.z+dz,'vegetation')
 }
 for(const [x,z] of [[-6,-1],[3,-3],[5,-2],[-8,-2]])f.set(mill.x+x,mill.z+z,'rock')
}
// Water, including the distant moonwell channel, can reach either side
// of the wheel. Test the actual connection again after ice, rocks or fire.
export function millFed(f){
 const inBounds=(x,z)=>Math.abs(x-mill.x)<=11&&Math.abs(z-mill.z)<=11
 return f.react('雷',mill,mill,[],true,{inBounds}).conduction.some(p=>p.x===upstream.x&&p.z===upstream.z)
}
export function turnMill(f,mode,wind=false){
 if(!['flood','ebb'].includes(mode)||(!wind&&!millFed(f)))return false
 // Divert the same flow between the western channel and the guard posts.
 // Leave ice, bridges, cover and the spring rescue intact.
 for(let x=3;x<=6;x++){
  if(mode==='ebb'&&f.get(x,4)==='river'){f.set(x,4,'ford');f.millFords.add(x)}
  if(mode==='flood'&&f.millFords.delete(x)&&f.get(x,4)==='ford')f.set(x,4,'river')
 }
 if(mode==='flood'){
  for(const p of hearths)f.react('水',p,p)
 }else{
  for(let z=1;z<=5;z++)for(let x=7;x<=15;x++)
   if(f.get(x,z)==='water'&&hearths.some(p=>Math.hypot(x-p.x,z-p.z)<=2.25))f.set(x,z,'')
 }
 f.millMode=mode
 return true
}

// A bronze tide wheel between tapering stone piers. Repeated timber,
// brass fasteners, reeds and the moving spray each share a draw call.
export function makeMill(T,world){
 const root=new T.Group(),wheel=new T.Group()
 world.add(root);root.add(wheel)
 root.position.set(mill.x,0,mill.z)
 wheel.position.y=2.25
 const brass=new T.MeshStandardMaterial({color:'#d88e46',roughness:.43,metalness:.23})
 const wood=new T.MeshStandardMaterial({color:'#603839'})
 const tile=new T.MeshStandardMaterial({color:'#168982'})
 const light=new T.MeshBasicMaterial({color:'#ffdb74'})
 const stone=new T.MeshStandardMaterial({color:'#566761'})
 const stream=new T.MeshBasicMaterial({color:'#9dfaff',transparent:true,opacity:.8,depthWrite:false})
 function put(parent,geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m
 }
 const rim=(r,w,m,z)=>put(wheel,new T.TorusGeometry(r,w,10,64),m,0,0,z)
 for(const s of [-1,1]){
  rim(2,.1,wood,s*.39);rim(1.89,.048,brass,s*.44)
  rim(.81,.062,brass,s*.47);rim(.48,.09,tile,s*.49)
  put(root,new T.CylinderGeometry(.19,.43,2.2,10),stone,0,1.1,s*.84)
  put(root,new T.CylinderGeometry(.34,.29,.19,12),brass,0,2.16,s*.84)
 }
 put(wheel,new T.CylinderGeometry(.23,.23,2.4,16),brass,0,0,0).rotation.x=Math.PI/2
 const gem=put(wheel,new T.OctahedronGeometry(.25),light,0,0,1.21)
 gem.scale.set(.76,1.45,.93)
 rim(.37,.039,brass,1.21)
 const dummy=new T.Object3D(),box=new T.BoxGeometry()
 function batch(parent,geo,mat,n,pose){
  const group=new T.InstancedMesh(geo,mat,n)
  group.castShadow=true;parent.add(group)
  for(let i=0;i<n;i++){pose(i);dummy.updateMatrix();group.setMatrixAt(i,dummy.matrix)}
  return group
 }
 const polar=(a,r,z,x,y,d)=>{
  dummy.position.set(Math.sin(a)*r,Math.cos(a)*r,z)
  dummy.rotation.set(0,0,-a);dummy.scale.set(x,y,d)
 }
 batch(wheel,box,wood,12,i=>polar(i*Math.PI/6,1.12,0,.13,1.82,.43))
 batch(wheel,box,tile,24,i=>polar(i*Math.PI/12,2.04,0,.089,.46,.86))
 batch(wheel,new T.SphereGeometry(1,8,6),light,24,i=>polar(i*Math.PI/12,1.91,.494,.049,.105,.047))
 const reeds=batch(root,new T.ConeGeometry(1,1,5),new T.MeshStandardMaterial(),440,i=>{
  const a=i*2.4,r=.94+.18*Math.sin(i*52),h=.38+.25*Math.sin(i*31)
  dummy.position.set(-5+Math.sin(a)*4.3*r,h*.46,-5+Math.cos(a)*3.7*r)
  dummy.rotation.set(.44*Math.cos(i),0,.43*Math.sin(i));dummy.scale.set(.052,h,.05)
 })
 for(let i=0;i<440;i++)reeds.setColorAt(i,new T.Color(['#698a48','#8fbc57','#ecd169','#518666'][i%4]))
 // Floating bronze and turquoise lily pads break up the open reservoir.
 const pads=batch(root,new T.CylinderGeometry(1,1,1,12,1,false,0,5.89),new T.MeshStandardMaterial(),38,i=>{
  const a=i*2.4,r=.32+.46*Math.abs(Math.sin(i*3.8)),w=.13+.08*Math.sin(i)
  dummy.position.set(-5+Math.sin(a)*4.3*r,.05,-5+Math.cos(a)*3.7*r)
  dummy.rotation.set(.06*Math.cos(i),i*1.8,.07*Math.sin(i));dummy.scale.set(w,.025,w*.9)
 })
 for(let i=0;i<pads.count;i++)pads.setColorAt(i,new T.Color(i%4?'#489268':'#b2c553'))
 batch(root,new T.SphereGeometry(1,6,5),new T.MeshStandardMaterial({color:'#ffc3ac'}),72,i=>{
  const j=Math.floor(i/8)*4,a=j*2.4,r=.32+.46*Math.abs(Math.sin(j*3.8)),b=i*Math.PI/4
  dummy.position.set(-5+Math.sin(a)*4.3*r+.06*Math.sin(b),.124,-5+Math.cos(a)*3.7*r+.06*Math.cos(b))
  dummy.rotation.set(.93,b,0,'YXZ');dummy.scale.set(.036,.098,.026)
 })
 const spray=new T.InstancedMesh(new T.SphereGeometry(1,5,4),stream,72)
 spray.frustumCulled=false;root.add(spray)
 const halo=put(root,new T.TorusGeometry(.6,.036,6,36),stream,0,.1,0)
 halo.rotation.x=Math.PI/2
 const label='回潮水车'
 root.userData={id:'outer-landmark',outerKind:'mill',label,baseLabel:label,halo}
 function update(dt,t,enabled,mode,fed){
  const dir=mode==='ebb'?-1:1
  wheel.rotation.z+=dir*dt*(mode?1.24:fed?.56:0)
  light.color.set(mode||fed?'#a6fff9':'#ffce63')
  spray.visible=!!(enabled&&(mode||fed))
  if(!spray.visible)return
  for(let i=0;i<72;i++){
   const a=(t*1.53+i*.236)%1,h=(.43+.24*Math.sin(i*11))*4*a*(1-a)
   dummy.position.set(dir*(.55+a*(1.4+Math.sin(i)*.66)),.08+h,.52*Math.sin(i*2.41))
   dummy.rotation.set(0,0,dir*(a*2-1));dummy.scale.set(.02,.068,.02)
   dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix)
  }
  spray.instanceMatrix.needsUpdate=true
 }
 return {root,update}
}
