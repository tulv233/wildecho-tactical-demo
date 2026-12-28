import {seedRuins} from './fieldAbilities.js'
// The watercourt is a broad playable basin. The inner ruin remains the tactical
// focus, while the outer shelves give the player room to circle, scout and
// approach the same encounter from a different direction.
// Exploration boundary for the broad watercourt. The central ruin approach
// remains governed by approachBounds below, so this larger perimeter adds
// scouting space without bypassing the sentry puzzle.
export const courtBounds=(x,z)=>x>=-220&&x<=300&&z>=-180&&z<=250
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
 if(!courtBounds(target.x,target.z)||Math.hypot(from.x-target.x,from.z-target.z)>7.5)return null
 const occupied=[...guards,captive]
 if(field.stray)occupied.push(field.stray)
 const reaction=field.react(option.type,from,target,[],preview,{occupied,inBounds:courtBounds,evolved:!!option.c.evolved,skillKey:option.move?.key})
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
  if(!courtBounds(x,z)||!approachBounds(x,z)||!field.walk(x,z)||field.get(x,z)==='fire'||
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
 const todo=[{...start,steps:[]}],seen=new Set([start.x+','+start.z])
 for(const {x,z,steps} of todo){
  if(Math.abs(dest.x-x)+Math.abs(dest.z-z)<=(near?1:0))return steps
  for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const next={x:x+dx,z:z+dz},id=next.x+','+next.z
   if(!courtBounds(next.x,next.z)||protectedApproach&&!approachBounds(next.x,next.z)||seen.has(id))continue
   seen.add(id)
   if(!field.walk(next.x,next.z)||field.get(next.x,next.z)==='fire')continue
   if(guarded==='retreat'?guards.some(g=>g.x===next.x&&g.z===next.z):guarded&&guardedAt(field,next.x,next.z))continue
   todo.push({...next,steps:[...steps,next]})
  }
 }
 return null
}

