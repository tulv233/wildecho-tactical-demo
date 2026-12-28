// Each clearing uses live field cells. The middle of the diagram is the nest.
// R deep water, ~ shallow water, : gap, # stone, v thorns, + brush.
export const habitats=[
 {id:'galeowl',x:-64,z:-55,name:'月羽汀',hue:'#8ffff4',mark:'月羽',trait:'风力 +1 格',bonus:{push:1},
  clue:'折翼的风鸮看着浮在深水里的枯枝。',map:[
   '...~~~...', '..~RRR~..', '.~RRRRR~.', '.RR...RR.', '.RR...RR.',
   '.~R...R~.', '..RRvRR..', '.+#...#+.', '...+++...']},
 {id:'voltkit',x:80,z:-42,name:'雷萤滩',hue:'#ffd962',mark:'雷萤',trait:'传导伤害 +15',bonus:{chainDamage:15},
  clue:'闪尾轻敲断桥。浅滩尽头的铜花跟着闪了一下。',map:[
   '...+++...', '.+#:::#+.', '..:::::..', '..:...:..', '.::...::.',
   '..:...:#.', '..:#:::.~', '...~~~.~~', '..~~.~~~.']},
 {id:'mossback',x:-66,z:78,name:'绯蕨窝',hue:'#ff947b',mark:'绯蕨',trait:'岩盾多抵挡一次攻击',bonus:{coverCharges:1},
  clue:'苔背护着背上的花。它怕火，也怕尖刺。',map:[
   '.++...++.', '..+#v#+..', '.+vvvvv+.', '..v...v..', '..v...#..',
   '..#...v..', '..vvv#v..', '.~~...++.', '~~....+..']},
 {id:'frosthorn',x:84,z:77,name:'星晶窟',hue:'#bba5ff',mark:'星晶',trait:'冻结敌人多一回合',bonus:{controlTurns:1},
  clue:'霜角在落石后刨着地。裂缝里传来回应。',map:[
   '..~RRR~..', '.~RRRRR~.', '..RRRRR..', '.+#...R~.', '..#...R~.',
   '..:...#..', '..:##::..', '.+#...#+.', '..+++....']}
]
const tile={R:'river','~':'water',':':'gap','#':'rock',v:'vine','+':'vegetation'}
export function seedHabitats(field){
 field.clearedNests=new Set()
 field.nestPositions=new Map()
 for(const h of habitats)h.map.forEach((row,j)=>[...row].forEach((ch,i)=>{
  if(tile[ch])field.set(h.x+i-4,h.z+j-4,tile[ch])
 }))
}
export const copper=habitats.find(h=>h.id==='voltkit')
export function powerCrossing(field,element,target,reaction,preview){
 if(element!=='雷'||!field.waterCourt)return false
 const x=copper.x,z=copper.z+2
 if(field.get(x,z)!=='gap'||![target,...(reaction.conduction||[])].some(p=>p.x===x&&p.z===z+1))return false
 reaction.cells??=[]
 reaction.cells.push({x,z,value:'plank'})
 if(!preview)field.set(x,z,'plank')
 return true
}
// Search outwards from the animal, never from the ranger. Flying onto the
// island is different from making a safe exit for a wounded creature.
export function escapePath(field,h,from=h){
 const safe=(x,z)=>field.walk(x,z)&&field.get(x,z)!=='fire'
 const x=Math.round(from.x),z=Math.round(from.z)
 if(!safe(x,z))return null
 const seen=new Set([x+','+z]),q=[{x,z,path:[]}]
 for(const {x,z,path} of q){
  if(Math.max(Math.abs(x-h.x),Math.abs(z-h.z))>=3)return path
  for(const [u,v] of [[0,1],[1,0],[-1,0],[0,-1]]){
   const a=x+u,b=z+v,k=a+','+b
   if(seen.has(k)||!safe(a,b))continue
   seen.add(k);q.push({x:a,z:b,path:[...path,{x:a,z:b}]})
  }
 }
 return null
}
export function imprint(c,h){
 if(c.id!==h.id||c.mark===h.mark)return c
 c.mark=h.mark;c.markHue=h.hue;c.markTrait=h.trait
 c.bonuses??={}
 for(const [k,v] of Object.entries(h.bonus))c.bonuses[k]=(c.bonuses[k]||0)+v
 return c
}
