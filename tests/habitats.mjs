import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createField} from '../src/elements.js'
import {prepareCourt,castInCourt,courtPath} from '../src/courtRules.js'
import {habitats,copper,escapePath,imprint} from '../src/habitats.js'
const fresh=()=>{const f=createField();prepareCourt(f);return f}
const at=(h,x,z)=>({x:h.x+x,z:h.z+z})
const cast=(f,h,type,x,z,preview=false,from=at(h,1,5))=>castInCourt(f,{type,c:{}},from,at(h,x,z),preview)
const [owl,kit,moss,frost]=habitats
for(const h of habitats)test(h.name+' can be reached from the courtyard, but its inhabitant cannot yet leave',()=>{
 const f=fresh(),start={x:11,z:9},shore=at(h,1,5)
 assert.ok(courtPath(f,start,shore)?.length)
 assert.ok(courtPath(f,shore,start)?.length)
 assert.equal(escapePath(f,h),null)
 assert.equal(cast(f,h,'岩',0,0,true).cells.length,0)
})
for(const [h,exits] of [
 [owl,[[['冰',1,2]],[['火',0,2],['水',0,2]]]],
 [moss,[[['岩',1,2]],[['火',0,2],['水',0,2]]]],
 [frost,[[['岩',0,2]],[['冰',2,0]]]]
])for(const steps of exits)test(h.name+' opens with '+steps.map(s=>s[0]).join(' + '),()=>{
 const f=fresh()
 for(const step of steps){
  cast(f,h,...step)
  if(step[0]==='火')assert.equal(escapePath(f,h),null)
 }
 const path=escapePath(f,h)
 assert.ok(path?.length>=3)
 assert.deepEqual(escapePath(f,h,path.at(-1)),[])
 assert.ok(escapePath(f,h,path[1]).length<path.length)
})
test('A current can raise the copper bridge, but ice interrupts it and previews cannot change it',()=>{
 const f=fresh(),v=f.version
 assert.equal(cast(f,kit,'雷',2,4,true).cells[0].value,'plank')
 assert.equal(f.version,v)
 assert.equal(escapePath(f,kit),null)
 cast(f,kit,'冰',0,3)
 cast(f,kit,'雷',2,4)
 assert.equal(escapePath(f,kit),null)
 const live=fresh()
 cast(live,kit,'雷',2,4)
 assert.ok(escapePath(live,kit))
})
test('The east rock can be blown into the chasm without activating the copper flower',()=>{
 const f=fresh()
 assert.ok(cast(f,kit,'风',3,1,false,at(kit,5,1)).roll.bridge)
 assert.equal(f.get(kit.x,kit.z+2),'gap')
 assert.ok(escapePath(f,kit))
})
test('Flower marks apply once and confer real push distance and extra cover durability',()=>{
 const f=fresh()
 const c=imprint(imprint({id:moss.id},moss),moss)
 assert.equal(c.bonuses.coverCharges,1)
 castInCourt(f,{type:'岩',c},{x:8,z:9},{x:9,z:9})
 assert.equal(f.covers.get('9,9').charges,2)
 const gale=imprint({id:owl.id},owl)
 const gust=f.react('风',{x:45,z:51},{x:46,z:51},[{id:'foe',x:46,z:51}],false,gale.bonuses)
 assert.equal(gust.hits[0].x,49)
})
for(const [h,element] of [[copper,'雷'],[frost,'冰']])test(h.mark+' works in a local tactical rescue',()=>{
 const field=fresh()
 const b=createTacticalBattle({THREE,scene:new THREE.Scene(),field,levelId:'level1-aid',player:{position:at(copper,1,5)},
  party:[imprint({id:h.id,name:h.mark,type:element,hp:100,maxHp:100,atk:20,skills:[]},h)],
  enemies:[{id:'foe',name:'守卫',type:'敌',hp:120,maxHp:120,atk:20,range:7}],
  positions:{party:[at(copper,1,5)],enemies:[at(copper,0,3)]}})
 const attack={id:'cast',element,cost:1,range:7,damage:15},target=at(copper,2,4)
 const result=b.check(attack,target)
 assert.ok(result.ok,result.text)
 if(element==='雷')assert.equal(result.hits[0].damage,45)
 else assert.equal(result.hits[0].stun,2)
 assert.equal(escapePath(field,copper),null)
 assert.ok(b.useSkill(attack,target))
 b.finish(true)
 if(element==='雷')assert.ok(escapePath(field,copper))
 else assert.equal(field.get(copper.x,copper.z+3),'ice')
})
