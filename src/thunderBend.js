// Grounded copper blooms flank a broken oxbow. The same water network
// carries travelling spells and the stag's lightning, even after a retreat.
export const bend={x:160,z:-90,name:'鸣雷洄湾'}
export const atBend=(dx,dz)=>({x:bend.x+dx,z:bend.z+dz})
export const blooms=[atBend(-3,1),atBend(3,1)]
const same=(a,b)=>a.x===b.x&&a.z===b.z
export function seedBend(field){
 field.bend={freed:false}
 for(let dz=-4;dz<=4;dz++)for(let dx=-6;dx<=6;dx++){
  const d=Math.abs(dx)
  const wet=dz<=-3?d<2:dz===-2?dx===-1:dz===1?d>=2&&d<=4:
   dz===0?d===4:dz===2?d===3:dz>=3?d<=1:false
  const p=atBend(dx,dz)
  field.set(p.x,p.z,wet?'water':d===5&&dz===-1?'rock':d>=5&&dz>=0&&dz<=2?'vegetation':'')
 }
}
export function groundCircuit(field,reaction,preview){
 if(!field.bend||field.bend.freed)return false
 const linked=blooms.filter(b=>reaction.conduction?.some(c=>same(b,c)))
 if(!linked.length)return false
 reaction.blooms=linked.length
 reaction.text=linked.length===2?'双花齐鸣 · 雷缚解除':'一朵铜花亮起，又暗了下去'
 if(linked.length===2&&!preview)field.bend.freed=true
 return true
}
// The bolt is anchored to the ground, never the unit. Its splash can
// bridge separate pools if both are under the strike.
export function strike(field,p,inBounds,preview=true){
 const area=[p,...[[0,1],[0,-1],[1,0],[-1,0]].map(([x,z])=>({x:p.x+x,z:p.z+z}))].filter(v=>inBounds(v.x,v.z))
 const circuit=new Map()
 for(const v of area){
  if(circuit.has(v.x+','+v.z))continue
  for(const t of field?.react?.('雷',v,v,[],true,{inBounds})?.conduction||[])circuit.set(t.x+','+t.z,t)
 }
 const result={area,conduction:[...circuit.values()]}
 if(field)groundCircuit(field,result,preview)
 result.cells=[...area.filter(v=>!circuit.has(v.x+','+v.z)),...result.conduction]
 return result
}
export function bendPositions(n,field,player){
 const east=Math.abs(player.x-bend.x)>Math.abs(player.z-bend.z)
 const s=Math.sign(east?player.x-bend.x:player.z-bend.z)||1
 const party=[],used=new Set([bend.x+','+bend.z])
 const slots=[]
 for(let z=-4;z<=4;z++)for(let x=-5;x<=5;x++){
  const p=atBend(x,z)
  if(field.walk(p.x,p.z)&&field.get(p.x,p.z)!=='fire'&&!blooms.some(b=>same(b,p)))slots.push(p)
 }
 for(const offset of [0,-2,2].slice(0,n)){
  const wish=east?atBend(s*3,offset):atBend(offset,s*3)
  const cost=p=>Math.hypot(p.x-wish.x,p.z-wish.z)
  const best=slots.filter(p=>!used.has(p.x+','+p.z)).sort((a,b)=>cost(a)-cost(b))[0]
  if(!best)return null
  party.push(best);used.add(best.x+','+best.z)
 }
 return {party,enemies:[{x:bend.x,z:bend.z}]}
}
