import * as T from '../vendor/three.module.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createField} from '../src/elements.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {skillFor} from '../src/encounters.js'
import {creatureCatalog} from '../src/catalog.js'

const at=(x,z=0)=>({x,z})
const seal=(x,element,z=0)=>({x,z,element})
const hero={id:'hero',name:'焰芽',type:'火',hp:100,maxHp:100,atk:20,skills:[]}
const enemy={id:'enemy',name:'棘牙兽',type:'敌',hp:100,maxHp:100,atk:15,range:6}
const attack=(element,id='cast')=>({id,element,cost:1,range:6,damage:10})

function start({terrain={}, party=[hero], enemyPos=[2,0], seals=[], onEnd, heightAt}={}) {
  const field=createField(terrain)
  const scene=new T.Scene()
  const battle=createTacticalBattle({
    THREE:T,scene,field,party,enemies:[enemy],seals,onEnd,heightAt,
    positions:{party:party.map((_,i)=>[0,i]),enemies:[enemyPos]}
  })
  return {scene,field,battle,foe:battle.state.units.at(-1),lead:battle.state.units[0]}
}

test('Water circuits follow bends, terminate at ice, and clear when aiming changes',()=>{
  const {field,battle,foe,scene}=start({enemyPos:[3,1],terrain:{
    '1,0':'water','1,1':'river','2,1':'water','3,1':'water','2,0':'rock','3,0':'water'
  }})
  const bolt=attack('雷')
  const before=field.version
  const plan=battle.check(bolt,at(1))
  assert.deepEqual(plan.reaction.conduction,[at(1),at(1,1),at(2,1),at(3,1),at(3)])
  assert.deepEqual(plan.reaction.cells,[])
  assert.equal(plan.damage,30)
  assert.equal(field.version,before)
  const circuit=scene.getObjectByName('water-circuit')
  assert.ok(circuit.visible)
  assert.ok(circuit.geometry.drawRange.count>0)
  battle.check(null,at(-1))
  assert.equal(circuit.visible,false)
  battle.setTerrain(at(2,1),'ice')
  const cut=battle.check(bolt,at(1))
  assert.deepEqual(cut.reaction.conduction,[at(1),at(1,1)])
  assert.equal(cut.damage,0)
  battle.setTerrain(at(2,1),'water')
  battle.useSkill(bolt,at(1))
  assert.equal(foe.hp,100-plan.damage)
  assert.equal(circuit.visible,false)
  assert.ok(scene.getObjectsByProperty('name','water-circuit').some(line=>line.visible && line.userData.kind==='circuit'))
  battle.update(.7)
  assert.equal(scene.getObjectsByProperty('name','water-circuit').length,1)
  battle.finish(false)
  assert.equal(scene.children.length,0)
})

test('Enemy ranged attacks respect brush and rock edges, including in the threat preview',()=>{
  for(const [terrain,x,expected] of [[{'0,0':'vegetation'},3,12],[{'0,1':'rock'},3,14],[{'0,0':'vegetation'},1,15]]){
    const {battle,lead}=start({terrain,enemyPos:[x,0]})
    assert.equal(battle.getThreats()[0].damage,expected)
    battle.endTurn()
    assert.equal(lead.hp,100-expected)
    battle.finish(false)
  }
})

test('Shallows, flames, plank elevation and ice affect actual movement and markers equally',()=>{
  for (const [tile,type,range] of [['','火',4],['water','火',3],['fire','火',3],['plank','火',5],['ice','冰',6],['ice','火',4]]) {
    const {battle}=start({terrain:{'0,0':tile},party:[{...hero,type}],heightAt:()=>tile==='plank'?.18:0})
    assert.equal(Math.max(...battle.getPreview().cells.map(p=>p.d)),range)
    assert.equal(battle.moveTo(at(-range-1)),false)
    assert.equal(battle.moveTo(at(-range)),true)
    assert.equal(battle.state.ap,3)
    battle.finish(false)
  }
})

test('Wind past a ledge deals impact, wind through a gap kills, invisible bounds only stop motion',()=>{
  const wind=attack('风')
  const {battle,foe}=start({heightAt:x=>x===2?.44:0,terrain:{'4,0':'fire'}})
  const plan=battle.check(wind,at(2))
  assert.equal(plan.reaction.hits[0].dropDamage,18)
  assert.equal(plan.reaction.hits[0].damage,53)
  assert.ok(battle.useSkill(wind,at(2)))
  assert.equal(foe.hp,100-plan.damage)
  assert.equal(battle.getFeedbackHistory().find(f=>f.kind==='reaction').fireDamage,35)
  battle.finish(false)
  const abyss=start({terrain:{'4,0':'gap'}})
  abyss.foe.hp=300
  abyss.foe.shield=99
  abyss.foe.bonuses.armor=25
  const fall=abyss.battle.check(wind,at(2))
  assert.equal(fall.damage,300)
  assert.equal(fall.hits[0].lethal,true)
  assert.ok(abyss.battle.useSkill(wind,at(2)))
  assert.equal(abyss.foe.hp,0)
  assert.equal(abyss.battle.getFeedbackHistory().find(f=>f.kind==='defeat').damage,300)
  const edge=start({enemyPos:[7,0]})
  const gust={...wind,range:8}
  assert.equal(edge.battle.check(gust,at(7)).hits[0].fall,undefined)
  assert.ok(edge.battle.useSkill(gust,at(7)))
  assert.equal(edge.foe.mesh.position.x,8)
  assert.equal(edge.foe.hp,90)
  edge.battle.finish(false)
})

test('Fire redirects an attack to nearby water and enables a follow-up lightning strike',()=>{
  const {battle,foe,lead}=start({terrain:{'2,0':'fire','4,0':'water'}})
  const intent=battle.getThreats()[0]
  assert.equal(intent.kind,'escape')
  assert.deepEqual(intent.position,at(4))
  assert.equal(intent.damage,0)
  assert.equal(foe.mesh.position.x,2)
  foe.immune=true
  battle.endTurn()
  assert.equal(lead.hp,100)
  assert.equal(foe.mesh.position.x,4)
  assert.equal(foe.statuses.burning,undefined)
  assert.ok(foe.statuses.wet)
  assert.equal(foe.immune,false)
  assert.ok(battle.getFeedbackHistory().some(event=>event.kind==='escape'))
  assert.ok(battle.state.logs.some(line=>line.includes('躲入水面')))
  assert.equal(battle.check(attack('雷'),at(4)).hits[0].stun,1)
  battle.finish(false)
})

test('Distant, obstructed or lethal water paths do not cancel an attack',()=>{
  for(const terrain of [{'5,0':'water'},{'4,0':'water','3,0':'rock'},{'4,0':'water','3,0':'fire'}]){
    const {battle,foe,lead}=start({terrain})
    if(terrain['3,0']==='fire')foe.hp=6
    battle.setTerrain(at(2),'fire')
    assert.equal(battle.getThreats()[0].kind,'attack')
    battle.endTurn()
    assert.equal(lead.hp,85)
    battle.finish(false)
  }
})

test('Bond mobility and defense stack once with individual training and rescue bonuses',()=>{
  const bonuses={move:2,damageReduction:.04}
  const {battle,lead}=start({party:[{...hero,bond:5,bonuses}]})
  assert.equal(lead.bonuses.move,3)
  assert.equal(lead.bonuses.damageReduction,.08)
  assert.equal(battle.getThreats()[0].damage,14)
  battle.resetLevel()
  assert.deepEqual(battle.state.selected.bonuses,lead.bonuses)
  assert.deepEqual(bonuses,{move:2,damageReduction:.04})
  battle.finish(false)
})

test('Feeding restores only the missing HP of living neighbors after the enemy phase',()=>{
  const giver={...hero,id:'giver',bondMethod:'喂养',hp:60}
  const {battle,lead,foe}=start({party:[hero,giver,{...hero,id:'neighbor',hp:97},{...hero,id:'far',hp:50}]})
  const heals=()=>battle.getFeedbackHistory().filter(e=>e.kind==='heal').map(e=>[e.unitId,e.amount])
  battle.endTurn()
  assert.deepEqual(battle.state.units.slice(0,4).map(u=>u.hp),[93,60,100,50])
  assert.deepEqual(heals(),[['hero',8],['neighbor',3]])
  lead.hp=15
  battle.endTurn()
  assert.equal(lead.hp,0)
  assert.equal(foe.hp,100)
  assert.equal(heals().length,2)
  battle.finish(false)
})

test('Rescued neighbors protect once after armor, before shields, never against fire',()=>{
  const guard={...hero,id:'guard',bondMethod:'救助'}
  const ally={...hero,bonuses:{armor:2}}
  const {battle,lead}=start({party:[guard,ally,{...guard,id:'other'}],enemyPos:[2,1],terrain:{'0,1':'fire'}})
  const target=battle.state.units[1]
  target.shield=3
  battle.setTerrain(at(0,1),'fire')
  const intent=battle.getThreats()[0]
  assert.equal(intent.guarded,8)
  assert.equal(intent.damage,2)
  battle.endTurn()
  assert.equal(target.hp,100-intent.damage-6)
  assert.equal(target.shield,0)
  assert.equal(lead.hp,100)
  assert.equal(battle.state.units[2].hp,100)
  lead.hp=0
  battle.select('other')
  battle.moveTo(at(0,3))
  assert.equal(battle.getThreats()[0].damage,13)
  battle.finish(false)
})

test('Challenge bonus follows adjacency and multiplies only the direct part of a strike',()=>{
  const fighter={...hero,bondMethod:'挑战'}
  const strike={...attack('火'),damage:20}
  const {battle,foe}=start({party:[fighter]})
  const far=battle.check(strike,at(2))
  assert.doesNotMatch(far.text,/勇斗/)
  assert.ok(battle.moveTo(at(1)))
  const near=battle.check(strike,at(2))
  assert.match(near.text,/勇斗.*25%/)
  assert.equal(near.damage,far.damage+6)
  assert.ok(battle.useSkill(strike,at(2)))
  assert.equal(foe.hp,100-near.damage)
  battle.finish(false)
})

test('Direct fire and lightning light distinct seals and end a battle without defeating the enemy',()=>{
  const seals=[seal(2,'火'),seal(5,'雷')]
  const endings=[]
  const {battle,foe,field}=start({seals,party:[creatureCatalog.emberling,creatureCatalog.voltkit],
    enemyPos:[-2,0],onEnd:(won,state)=>endings.push([won,state.sealsWon])})
  const fire=skillFor(creatureCatalog.emberling,0)
  const bolt=skillFor(creatureCatalog.voltkit,0)
  const forecast=battle.check(fire,at(2))
  assert.match(forecast.text,/点亮火印/)
  assert.equal(forecast.sealsWon,false)
  assert.equal(forecast.seals.length,1)
  assert.equal(battle.state.seals[0].active,false)
  assert.equal(field.get(2,0),'')
  assert.ok(battle.useSkill(fire,at(2)))
  assert.ok(battle.state.seals[0].active)
  assert.equal(field.get(2,0),'fire')
  assert.equal(battle.check(fire,at(2)).seals.length,0)
  assert.deepEqual(seals,[seal(2,'火'),seal(5,'雷')])
  assert.ok(battle.select('voltkit'))
  assert.equal(battle.check(bolt,at(4)).ok,false)
  assert.ok(battle.previewSkill(bolt).some(p=>p.x===5 && p.z===0))
  const final=battle.check(bolt,at(5))
  assert.equal(final.sealsWon,true)
  assert.match(final.text,/点亮雷印.*获胜/)
  const version=field.version
  assert.ok(battle.useSkill(bolt,at(5)))
  assert.equal(field.version,version)
  assert.equal(field.get(5,0),'')
  assert.equal(battle.state.selected.pp.cast,bolt.maxPP-1)
  assert.equal(foe.hp,100)
  assert.ok(battle.state.seals.every(s=>s.active))
  assert.deepEqual(endings,[[true,true]])
  assert.equal(battle.state.active,false)
  battle.resetLevel()
  assert.equal(battle.state.sealsWon,false)
  assert.deepEqual(battle.state.seals.map(s=>s.active),[false,false])
  battle.resetLevel({seals:[]})
  assert.deepEqual(battle.state.seals,[])
  battle.finish(false)
})

test('Support, splash, conduction and wrong elements do not trigger seals or bypass cover',()=>{
  const {battle}=start({seals:[seal(0,'火'),seal(3,'火'),seal(4,'雷'),seal(6,'火')],
    terrain:{'4,0':'water','4,1':'water','5,0':'rock'},enemyPos:[4,1]})
  assert.ok(battle.useSkill(attack('火','shield'),at(0)))
  assert.ok(battle.useSkill(attack('火'),at(2)))
  assert.ok(battle.useSkill(attack('雷'),at(4,1)))
  assert.equal(battle.check(attack('火'),at(6)).ok,false)
  assert.ok(battle.useSkill(attack('水'),at(3)))
  assert.ok(battle.state.seals.every(s=>!s.active))
  assert.equal(battle.state.sealsWon,false)
  battle.finish(false)
})

test('Footsteps activate seals along the path, end at the last seal, and skip lethal tiles',()=>{
  const options={seals:[seal(1,'雷'),seal(3,'风')],enemyPos:[-2,0]}
  const {battle,lead}=start(options)
  const forecast=battle.check(null,at(4))
  assert.equal(forecast.seals.length,2)
  assert.deepEqual(forecast.pos,at(3))
  assert.equal(forecast.sealsWon,true)
  assert.ok(battle.moveTo(at(4)))
  assert.equal(lead.mesh.position.x,3)
  assert.ok(battle.state.sealsWon)
  const {battle:danger}=start({...options,party:[{...hero,hp:4}],terrain:{'3,0':'fire'}})
  assert.equal(danger.check(null,at(3)).seals.length,1)
  assert.ok(danger.moveTo(at(3)))
  assert.deepEqual(danger.state.seals.map(s=>s.active),[true,false])
  assert.equal(danger.state.result.won,false)
  assert.equal(danger.state.sealsWon,false)
})

test('Dash activates only a landing seal, and an enemy stepping on a seal cannot activate it',()=>{
  const {battle}=start({seals:[seal(1,'雷'),seal(3,'火')],enemyPos:[-2,0]})
  const dash=skillFor(creatureCatalog.galeowl,1)
  assert.equal(battle.check(dash,at(3)).seals.length,1)
  assert.ok(battle.useSkill(dash,at(3)))
  assert.deepEqual(battle.state.seals.map(s=>s.active),[false,true])
  assert.ok(battle.moveTo(at(1)))
  assert.ok(battle.state.sealsWon)
  const {battle:other}=start({terrain:{'2,0':'fire','4,0':'water'},seals:[seal(4,'火')]})
  other.endTurn()
  assert.equal(other.state.seals[0].active,false)
  other.finish(false)
})
