import {seedMill} from './tideMill.js'
import {bend,seedBend,groundCircuit} from './thunderBend.js'
import {seedHabitats,powerCrossing,habitats} from './habitats.js'
import {seedRuins} from './fieldAbilities.js'
// The watercourt is a broad playable basin. The inner ruin remains the tactical
// focus, while the outer shelves give the player room to circle, scout and
// approach the same encounter from a different direction.
// The original court rectangle remains the tactical contract used by old
// encounters and regression tests. The flagship basin now has a larger outer
// exploration contract, so the world can feel like a valley instead of a
// courtyard while the sentry puzzle keeps its old coordinates.
export const courtBounds=(x,z)=>x>=-220&&x<=300&&z>=-180&&z<=250
export const basinBounds=(x,z)=>x>=-320&&x<=420&&z>=-250&&z<=370
// Route hints around the captive deliberately stay inside the original ruin
// approach. The expanded shelves remain fully walkable for manual exploration,
// while a click-to-route cannot silently bypass the sentry line from beyond
// the encounter's intended tactical space.
const approachBounds=(x,z)=>x>=0&&x<=22&&z>=-3&&z<=14
export const guards=[{x:11,z:3},{x:14,z:3},{x:9,z:2}]
export const captive={x:12,z:1}
export const spring={x:6,z:9}
export function openSpring(field){
 field.stray=spring
 for(const [x,z] of [[5,8],[5,9],[5,10],[6,10],[7,9]])field.set(x,z,'river')
 field.set(6,8,'vine')
 field.set(6,9,'water')
}
// A way out means reaching the bank, even if the ranger flew onto the islet.
export function springExit(field){
 return courtPath(field,spring,{x:9,z:9})
}
export function springApproach(field,from){
 const routes=[]
 for(let x=spring.x-2;x<=spring.x+2;x++)for(let z=spring.z-2;z<=spring.z+2;z++){
  if(Math.hypot(x-spring.x,z-spring.z)>2.25||x===spring.x&&z===spring.z)continue
  const path=courtPath(field,from,{x,z})
  if(path)routes.push(path)
 }
 return routes.sort((a,b)=>a.length-b.length)[0]
}
const bridge=[[13,1],[14,1],[14,2],[15,2],[15,3],[15,4]]
export function prepareCourt(field,route){
 field.waterCourt=true
 for(let x=0;x<=22;x++){
  if(x<8)field.set(x,4,'river')
  if(x>=9&&x<=11)field.set(x,4,'water')
  if(x>13)field.set(x,4,'gap')
 }
 for(const [x,z] of [[7,5],[6,5],[5,5],[5,6],[8,3],[9,2],[10,2],[11,2],[13,2],[14,6],[15,6],[16,6],[16,7],[6,1]])field.set(x,z,'vegetation')
 for(const [x,z] of [[6,6],[16,5],[17,2],[7,0]])field.set(x,z,'rock')
 // The shallows are walkable but conductive. The western deep channel
 // remains impassable to foot traffic until frozen.
 for(const [z,left,right] of [[5,9,14],[6,11,14],[7,12,15],[8,13,15],[5,5,7],[3,6,7],[2,5,6],[3,11,11]]){
  for(let x=left;x<=right;x++)if(!field.get(x,z))field.set(x,z,'water')
 }
 // The enlarged basin has three shallow outer tributaries. They remain
 // walkable water, so they add scouting routes and conductive surfaces without
 // changing the sentry puzzle around the ruin.
 for(let x=-16;x<=-8;x++)for(let z=8;z<=10;z++)if((x+z)%4!==0)field.set(x,z,'water')
 for(let x=27;x<=34;x++)for(let z=-12;z<=-7;z++)if((x+z)%3!==0)field.set(x,z,'water')
 for(let x=-17;x<=-11;x++)for(let z=23;z<=29;z++)if((x+z)%3!==1)field.set(x,z,'water')
 for(const [x,z] of [[-17,11],[-7,9],[26,-8],[35,-7],[-18,26],[-10,30],[28,-13],[34,-6]])field.set(x,z,'vegetation')
 // Two winding tributaries and a northern wetland make the outer basin read
 // as terrain with its own ecology. They are shallow water, so they remain
 // traversable and become conductive surfaces for the same elemental rules
 // used by the ruin encounter.
 for(let x=-286;x<=-70;x++){
  const z=142+Math.round(Math.sin(x*.105)*9+Math.sin(x*.027)*6)
  for(let dz=-1;dz<=1;dz++)field.set(x,z+dz,'water')
 }
 for(let z=-202;z<=192;z++){
  const x=172+Math.round(Math.sin(z*.09)*10+Math.sin(z*.031)*7)
  for(let dx=-1;dx<=1;dx++)field.set(x+dx,z,'water')
 }
 for(let x=120;x<=356;x++){
  const z=-116+Math.round(Math.sin(x*.08)*8+Math.sin(x*.021)*5)
  for(let dz=-1;dz<=1;dz++)field.set(x,z+dz,'water')
 }
 for(const [cx,cz,rx,rz] of [[-236,170,5,4],[242,-154,6,4],[-112,278,5,4],[284,186,5,4]])
  for(let x=cx-rx;x<=cx+rx;x++)for(let z=cz-rz;z<=cz+rz;z++)if(((x-cx)/rx)**2+((z-cz)/rz)**2<1)field.set(x,z,'water')
 // The near landmark ring has real breaks. They are optional because the
 // basin remains open around them, but answering a landmark repairs the same
 // cells through flagshipRoutes and creates a readable purpose for the walk.
 for(const [x,z] of [[-16,16],[35,-13]])field.set(x,z,'gap')
 for(const [x,z] of [[-18,31],[-5,22]])field.set(x,z,'rock')
 // Choke cells at the new horizon make the long walk meaningful. The open
 // route modules replace these with their element-specific surface, while a
 // player without that partner can still choose a slower outer detour.
 for(const [x,z] of [[-270,-208],[-250,-194],[-214,-169],[348,-208],[320,-190],[291,-169]])field.set(x,z,'gap')
 for(const [x,z] of [[-275,302],[-250,270],[-214,232]])field.set(x,z,'vine')
 for(const [x,z] of [[366,302],[334,272],[291,235],[214,174],[166,141]])field.set(x,z,'gap')
 seedMill(field)
 seedBend(field)
 seedHabitats(field)
 seedRuins(field,route)
 if(route==='搬石架桥')field.set(8,4,'water')
}
// Run after either a field cast or a tactical action. An ice bridge is a
// route in its own right. A flooded conductor can be struck from upstream.
export function reconcileCourt(field,paths){
 if(field.walk(12,4)&&field.walk(12,3))paths.add('rootgate')
 if(!paths.has('boulder')&&field.get(8,4)!=='rock'){
  if(!field.get(8,4))field.set(8,4,'water')
  paths.add('boulder')
 }
 if(field.get(15,2)==='plank')paths.add('rune')
 for(let x=3;x<=7;x++)if(field.get(x,4)==='ice')paths.add('frost')
 for(let x=3;x<=19;x++)if(field.get(x,4)==='ford')paths.add('causeway')
}
export function connectDial(field,element,target,reaction,preview){
 if(element==='雷'&&groundCircuit(field,reaction,preview))return true
 if(powerCrossing(field,element,target,reaction,preview))return true
 if(element!=='雷'||field.get(15,2)==='plank')return false
 if(![target,...(reaction.conduction||[])].some(p=>p.x===15&&p.z===2))return false
 reaction.cells??=[]
 for(const [x,z] of bridge){
  reaction.cells.push({x,z,value:'plank'})
  if(!preview)field.set(x,z,'plank')
 }
 return true
}
export function castInCourt(field,option,from,to,preview=false){
 const target={x:Math.round(to.x),z:Math.round(to.z)}
 if(!basinBounds(target.x,target.z)||Math.hypot(from.x-target.x,from.z-target.z)>7.5)return null
 const occupied=[...guards,captive,...habitats.filter(h=>!field.clearedNests?.has(h.id)).map(h=>field.nestPositions?.get(h.id)||h)]
 if(field.bend&&!field.bend.freed)occupied.push(bend)
 if(field.stray)occupied.push(field.stray)
 const reaction=field.react(option.type,from,target,[],preview,{occupied,inBounds:basinBounds,push:option.c.bonuses?.push,coverCharges:option.c.bonuses?.coverCharges,evolved:!!option.c.evolved,skillKey:option.move?.key})
 // Aim a gust at the far bank to ride it. A gust carrying a flame
 // still resolves as a fire trail. Neither dry-ground steps nor occupied
 // landings may be used as free teleports.
 if(option.type==='风'&&!reaction.cells?.length&&!reaction.mist?.length&&field.walk(target.x,target.z)&&
    !guardedAt(field,target.x,target.z)&&field.get(target.x,target.z)!=='fire'&&
    !field.blocker(from,target)&&Math.hypot(target.x-from.x,target.z-from.z)<=5.5){
  const line=Array.from({length:12},(_,i)=>field.get(from.x+(target.x-from.x)*i/12,from.z+(target.z-from.z)*i/12))
  if(line.some(t=>t==='gap'||t==='river')){
   reaction.landing=target
   reaction.cells=[{...target,value:'landing'}]
  }
 }
 connectDial(field,option.type,target,reaction,preview)
 return reaction
}

// A flanking formation needs an actual way to the far bank. A new rock,
// fire or a dispersing cloud can close it after it was first discovered.
export function flankFormation(field,from){
 const queue=[{x:Math.round(from.x),z:Math.round(from.z)}]
 const seen=new Set(),slots=[]
 for(const p of queue){
  const {x,z}=p,k=x+','+z
  if(seen.has(k))continue
  seen.add(k)
  if(!basinBounds(x,z)||!approachBounds(x,z)||!field.walk(x,z)||field.get(x,z)==='fire'||
    x===captive.x&&z===captive.z||guards.some(g=>g.x===x&&g.z===z))continue
  if(guardedAt(field,x,z)&&p!==queue[0])continue
  if(z<4&&Math.abs(x-11)<=5){
   slots.push([x,z])
   if(slots.length===3)return slots
  }
  for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]])queue.push({x:x+dx,z:z+dz})
 }
 return null
}


// Use the same four-way steps as tactical movement. Route clicks avoid flames
// and the sentries' reach. Manual steering can still enter a hazard.
export function guardedAt(field,x,z,ignoreMist=false){
 // The ruined wall screens the two flanks from the forward sentries.
 const u=Math.round(x),v=Math.round(z)
 // No cover permits walking through a guard. Otherwise steam conceals
 // the approach without changing the water, vegetation or rocks below.
 if(guards.some(g=>g.x===u&&g.z===v))return true
 if(!ignoreMist&&field.mist(u,v))return false
 if(v<=4&&((u===8&&field.walk(8,4))||(u===12&&field.walk(12,4))||(u===15&&field.get(15,4)==='plank')))return false
 return guards.some(g=>Math.hypot(u-g.x,v-g.z)<1.42)
}
export function courtPath(field,from,to,guarded=true,near=false){
 const start={x:Math.round(from.x),z:Math.round(from.z)}
 const dest={x:Math.round(to.x),z:Math.round(to.z)}
 const protectedApproach=guarded===true && (dest.x===captive.x&&dest.z===captive.z || near&&Math.hypot(dest.x-captive.x,dest.z-captive.z)<=1.5)
 if(!basinBounds(dest.x,dest.z)||(!near&&(!field.walk(dest.x,dest.z)||field.get(dest.x,dest.z)==='fire')))return null
 const blocked=(x,z)=>!field.walk(x,z)||field.get(x,z)==='fire'||
  (guarded==='retreat'?guards.some(g=>g.x===x&&g.z===z):guarded&&guardedAt(field,x,z))
 const directions=[[0,-1],[-1,0],[1,0],[0,1]]
 if(!near&&blocked(dest.x,dest.z))return null
 if(Math.abs(start.x-dest.x)+Math.abs(start.z-dest.z)>1&&
    directions.every(([u,v])=>blocked(dest.x+u,dest.z+v)))return null
 // Manhattan A* with a straight-line tie break keeps a survey hover local
 // even when the destination is on the opposite bank of the basin.
 const dx=dest.x-start.x,dz=dest.z-start.z,radius=Math.abs(dx)+Math.abs(dz)+96
 const heap=[],best=new Map()
 const less=(a,b)=>a.f<b.f||a.f===b.f&&(a.cross<b.cross||a.cross===b.cross&&a.g>b.g)
 function push(x,z,g,parent){
  const node={x,z,g,parent,f:g+Math.abs(dest.x-x)+Math.abs(dest.z-z),cross:Math.abs((x-start.x)*dz-(z-start.z)*dx)}
  let i=heap.length
  while(i&&less(node,heap[(i-1)>>1])){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
  heap[i]=node
  best.set(x+','+z,g)
 }
 function pop(){
  const first=heap[0],tail=heap.pop()
  if(heap.length){
   let i=0
   while(i*2+1<heap.length){
    let j=i*2+1
    if(j+1<heap.length&&less(heap[j+1],heap[j]))j++
    if(!less(heap[j],tail))break
    heap[i]=heap[j];i=j
   }
   heap[i]=tail
  }
  return first
 }
 push(start.x,start.z,0,null)
 while(heap.length){
  const node=pop()
  if(node.g>best.get(node.x+','+node.z))continue
  if(node.f-node.g<=(near?1:0)){
   const path=[]
   for(let n=node;n.parent;n=n.parent)path.push({x:n.x,z:n.z})
   return path.reverse()
  }
  for(const [u,v] of directions){
   const x=node.x+u,z=node.z+v
   if(!basinBounds(x,z)||protectedApproach&&!approachBounds(x,z)||Math.abs(x-start.x)+Math.abs(z-start.z)>radius)continue
   if(best.get(x+','+z)<=node.g+1||blocked(x,z))continue
   push(x,z,node.g+1,node)
  }
 }
 return null
}
