import {skillFor} from './encounters.js'

// Native field talents are free. A move taught by another species shares
// its remaining PP with combat even if the teacher has left the team.
export function abilities(party,types,leader) {
  const options=[]
  for(const c of party){
    if(types.includes(c.type))options.push({c,type:c.type})
    c.skills.forEach((raw,i)=>{
      if(!raw.mentorId||!types.includes(raw.element))return
      const move=skillFor(c,i)
      if((c.pp?.[move.key]??move.maxPP)>0)options.push({c,type:move.element,move})
    })
  }
  const rank=a=>Number(a.c.id!==leader)*2+Number(!!a.move)
  return options.sort((a,b)=>rank(a)-rank(b))
}
export function spendAbility({c,move}){
  if(!move)return true
  c.pp??={}
  const remaining=c.pp[move.key]??move.maxPP
  if(remaining<=0)return false
  c.pp[move.key]=remaining-1
  return true
}

export const hearths=[{x:9,z:3},{x:13,z:3}]
export function seedRuins(field,route){
  // The rescue landmarks are backed by the same field used by exploration and
  // tactical combat.  Keeping these cells here prevents a decorative boulder
  // or vine gate from disagreeing with movement and line-of-sight rules.
  for (const [x,z] of [[12,4],[13,4],[12,3]]) if (!field.get(x,z)) field.set(x,z,'vine')
  if (!field.get(8,4)) field.set(8,4,'rock')
  for (const [x,z] of [[13,1],[15,3]]) if (!field.get(x,z)) field.set(x,z,'gap')
  if(route==='踏浪')field.react('水',{x:11,z:5},{x:11,z:3})
  if(route==='冰桥'){
    for(let x=8;x<=14;x++)field.set(x,4,'river')
    field.react('冰',{x:11,z:5},{x:11,z:4})
  }
  if(route==='搬石架桥')field.set(8,5,'')
  if(route==='烧藤放桥')field.react('火',{x:11,z:5},{x:11,z:2})
}
