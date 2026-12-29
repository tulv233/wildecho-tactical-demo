import {basinBounds,guardedAt} from './courtRules.js'

// The surface an animal investigates is also its preferred footing in battle.
export const tracks={
 voltkit:{tile:'water',name:'踏浪',place:'浅水',hint:'尾尖朝水洼的方向轻颤。'},
 brookit:{tile:'mist',name:'穿雾',place:'蒸雾',hint:'它在等水面升起白雾。'},
 galeowl:{tile:'fire',edge:true,name:'乘热',place:'火边',hint:'它借火边的热风舒展翅膀。'},
 emberling:{tile:'fire',edge:true,name:'逐焰',place:'火边',hint:'它爱在火光边上打滚。'},
 mossback:{tile:'rock',edge:true,name:'攀岩',place:'岩边',hint:'它用背壳轻轻敲打着岩壁。'},
 frosthorn:{tile:'ice',name:'滑冰',place:'冰面',hint:'它正用蹄子试探冰面。'}
}
const cross=[[0,1],[1,0],[0,-1],[-1,0]]
const key=(x,z)=>x+','+z
export function trackText(id){
 const t=tracks[id]
 return t?'✦ '+t.name+' · 每回合一次，移至'+t.place+'消耗 0 AP':''
}
export function matchesTrack(id,field,{x,z}){
 const t=tracks[id]
 if(!t||!field?.walk(x,z)||field.get(x,z)==='fire')return false
 if(t.edge)return cross.some(([dx,dz])=>field.get(x+dx,z+dz)===t.tile)
 return t.tile==='mist'?!!field.mist(x,z):field.get(x,z)===t.tile
}

// Only freshly changed cells attract wildlife. A bounded flood from the animal
// finds a safe approach before choosing the spot nearest the cast centre.
export function trailToCast(id,field,from,target,reaction,reserved=new Set()){
 const t=tracks[id]
 if(!t||Math.hypot(from.x-target.x,from.z-target.z)>11)return null
 const cells=t.tile==='mist'?reaction.mist||[]:reaction.cells?.filter(c=>c.value===t.tile)||[]
 if(!cells.length)return null
 const goals=new Set()
 for(const c of cells)for(const [dx,dz] of t.edge?cross:[[0,0]])goals.add(key(c.x+dx,c.z+dz))
 const start={x:Math.round(from.x),z:Math.round(from.z)}
 const queue=[{...start,path:[]}],seen=new Set([key(start.x,start.z)])
 let best=null,score=Infinity
 for(const node of queue){
  const {x,z,path}=node,k=key(x,z)
  if(goals.has(k)&&!reserved.has(k)&&matchesTrack(id,field,node)&&!guardedAt(field,x,z)){
   const d=Math.hypot(x-target.x,z-target.z)*16+path.length
   if(d<score){best=[start,...path];score=d}
  }
  if(path.length>=10)continue
  for(const [dx,dz] of cross){
   const u=x+dx,v=z+dz,s=key(u,v)
   if(seen.has(s))continue
   seen.add(s)
   if(!safeStep(field,u,v))continue
   queue.push({x:u,z:v,path:[...path,{x:u,z:v}]})
  }
 }
 return best
}
export function safeStep(field,x,z){
 return basinBounds(x,z)&&field.walk(x,z)&&field.get(x,z)!=='fire'&&!guardedAt(field,x,z)
}

// A read-only view of the proposed cast; no terrain timers or PP are spent.
export function trackPreview(field,reaction){
 const floor=new Map((reaction.cells||[]).map(p=>[key(p.x,p.z),p.value]))
 const mist=new Set((reaction.mist||[]).map(p=>key(p.x,p.z)))
 return {
  get:(x,z)=>floor.get(key(x,z))??field.get(x,z),
  mist:(x,z)=>mist.has(key(x,z))||field.mist(x,z),
  walk:field.walk
 }
}
