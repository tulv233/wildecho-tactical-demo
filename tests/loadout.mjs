import * as T from '../vendor/three.module.js'
import assert from 'node:assert/strict'
import { createField } from '../src/elements.js'
import { createTacticalBattle } from '../src/battle3d.js'
import { creatureCatalog, enemyCatalog } from '../src/catalog.js'
import { skillFor, movePP, learnableMoves, learnMove, bondBonuses, moveLibrary, librarySkill, equipMove } from '../src/encounters.js'
import { restoreCreatureResources } from '../src/progression.js'

const copy = id => ({ ...creatureCatalog[id], skills: creatureCatalog[id].skills.map(skill => Array.isArray(skill) ? skill.slice() : { ...skill }), skillPool: (creatureCatalog[id].skillPool || []).map(skill => ({ ...skill })), maxHp: creatureCatalog[id].hp, hp: creatureCatalog[id].hp, bonuses: {} })
const foe = (id = 'target', hp = 140) => ({ ...enemyCatalog[0], id, name: id, hp, maxHp: hp, range: 1, weak: '火' })
const p = (x, z = 0) => ({ x, z })

function battle(party, enemies, seed = {}) {
  const field = createField(seed)
  const scene = new T.Scene()
  const controller = createTacticalBattle({
    THREE: T, scene, field, party, enemies,
    positions: { party: party.map((_, i) => [i * 2, 0]), enemies: enemies.map((_, i) => [3 + i, 0]) },
    initialAP: 8,
  })
  return { controller, field }
}

for (const creature of Object.values(creatureCatalog)) {
  assert.equal(creature.skills.length, 4, `${creature.id} has four skill slots`)
  assert.equal(skillFor(creature, 2).id, 'basic')
  assert.ok(skillFor(creature, 0).power > 0, `${creature.id} exposes move power`)
  assert.ok(skillFor(creature, 0).category, `${creature.id} exposes move category`)
  assert.ok(skillFor(creature, 0).usage, `${creature.id} exposes move usage`)
  assert.ok(skillFor(creature, 0).maxPP > 0, `${creature.id} exposes move PP`)
  assert.ok(creature.skillPool?.length, `${creature.id} has a learnable move`)
}

// Teach a water creature lightning, swap out its teacher, then conduct on
// water it made itself. Only the native direct hit gets the affinity bonus.
{
  const water=copy('brookit'), party=[water,copy('voltkit'),copy('galeowl')]
  assert.deepEqual(learnableMoves(water,party),[])
  water.level=2
  assert.deepEqual(learnableMoves(water,party).map(s=>s.key),['springecho','echo-voltkit','echo-galeowl'])
  assert.equal(learnMove(water,party,'echo-voltkit',2),false)
  assert.equal(learnMove(water,party,'echo-emberling',3),false)
  assert.equal(learnMove(water,party,'echo-voltkit',3),true)
  assert.equal(learnMove(water,party,'echo-galeowl',1),false)
  assert.equal(skillFor(water,2).id,'basic')
  const solo=JSON.parse(JSON.stringify(water))
  solo.evolved=true
  const {controller}=battle([solo],[foe('one'),foe('two')])
  const soak=skillFor(solo,0), spark=skillFor(solo,3)
  assert.equal(spark.element,'雷')
  assert.equal(spark.maxPP,3)
  assert.match(controller.check(soak,p(3)).text,/同系加成/)
  assert.ok(controller.useSkill(soak,p(3)))
  const preview=controller.check(spark,p(3))
  assert.doesNotMatch(preview.text,/同系加成/)
  assert.deepEqual(preview.reaction.hits.map(h=>h.damage),[30,30])
  assert.ok(controller.useSkill(spark,p(3)))
  assert.equal(controller.state.selected.pp[spark.key],2)
  assert.equal(controller.state.selected.pp.cast,9)
  restoreCreatureResources(controller.state.selected,movePP)
  assert.equal(controller.state.selected.pp[spark.key],3)
  controller.finish(false)
}

// Recall changes equipment, never its PP ledger. An echo acquired on a
// previous level remains available after the teacher leaves the party.
{
  const water=copy('brookit'), volt=copy('voltkit'), wind=copy('galeowl')
  const keys=(c,party)=>moveLibrary(c,party).map(raw=>librarySkill(c,raw).key)
  water.level=1
  assert.deepEqual(keys(water,[volt,wind]),[])
  assert.equal(equipMove(water,[volt],'echo-voltkit',1),false)
  water.level=2
  water.bonuses={elementPower:4,range:1}
  water.pp={heal:2,cast:1}
  const native=skillFor(water,1)
  assert.ok(learnMove(water,[water,volt],'echo-voltkit',1))
  assert.equal(water.moveMemory['echo-voltkit'].mentorId,volt.id)
  water.pp['echo-voltkit']=0
  const learned=JSON.parse(JSON.stringify(water))
  assert.deepEqual(keys(learned,[wind,wind]),['springecho','heal','echo-galeowl'])
  assert.equal(equipMove(learned,[wind],'echo-galeowl',0),false)
  assert.equal(equipMove(learned,[wind],'echo-galeowl',2),false)
  assert.equal(equipMove(learned,[wind],'echo-galeowl',4),false)
  assert.equal(equipMove(learned,[wind],'echo-galeowl','1'),false)
  assert.equal(equipMove(learned,[wind],'echo-voltkit',0),false)
  assert.equal(equipMove(learned,[wind],'echo-emberling',1),false)
  assert.equal(equipMove(learned,[],'cast',1),false)
  assert.deepEqual(learned,water)
  assert.ok(equipMove(learned,[wind],'echo-galeowl',1))
  assert.equal(learned.pp['echo-galeowl'],3)
  learned.pp['echo-galeowl']=1
  assert.ok(equipMove(learned,[],'springecho',1))
  learned.pp.springecho=0
  assert.ok(equipMove(learned,[],'heal',0))
  assert.ok(Array.isArray(learned.skills[0]))
  assert.deepEqual(skillFor(learned,0), native)
  assert.equal(learned.pp.heal,2)
  assert.ok(equipMove(learned,[],'cast',1))
  assert.equal(learned.pp.cast,1)
  assert.ok(equipMove(learned,[],'springecho',3))
  assert.equal(learned.pp.springecho,0)
  assert.ok(equipMove(learned,[],'echo-voltkit',0))
  assert.equal(learned.pp['echo-voltkit'],0)
  const {controller}=battle([learned],[foe()])
  assert.equal(controller.check(skillFor(learned,0),p(3)).ok,false)
  assert.equal(controller.check(skillFor(learned,3),p(3)).ok,false)
  controller.finish(false)
  assert.ok(equipMove(learned,[],'echo-galeowl',0))
  assert.equal(learned.pp['echo-galeowl'],1)
  assert.equal(learned.skills.length,4)
  assert.equal(skillFor(learned,2).id,'basic')
  assert.equal(learned.skills.filter(s=>s.mentorId).length,1)
  // Recover an unequipped echo and native shield from a pre-library save.
  delete learned.moveMemory
  assert.ok(keys(learned,[]).includes('echo-voltkit'))
  assert.ok(keys(learned,[]).includes('tideguard'))
  assert.ok(equipMove(learned,[],'echo-voltkit',0))
  assert.equal(learned.pp['echo-voltkit'],0)
}

for(const species of Object.values(creatureCatalog)){
  const c=copy(species.id)
  c.level=2
  for(const [i,raw] of species.skills.entries()){
    const asStored=skillFor(c,i)
    const legacy=raw.slice(0,4)
    assert.equal(librarySkill(c,legacy).key,asStored.key)
    assert.deepEqual(librarySkill(c,raw),asStored)
  }
}

// A learned move may share the same battle behaviour as an existing move while
// keeping its own key, so both moves can be used in one turn and can be
// replaced independently in the four-slot loadout.
{
  const fire = copy('emberling')
  fire.skills[3] = { ...creatureCatalog.emberling.skillPool[0] }
  const { controller } = battle([fire], [foe('double-cast', 180)])
  assert.notEqual(skillFor(fire, 0).key, skillFor(fire, 3).key)
  assert.ok(controller.useSkill(skillFor(fire, 0), p(3)), 'base fire move casts')
  assert.ok(controller.useSkill(skillFor(fire, 3), p(3)), 'learned fire move also casts')
  controller.finish(false)
}

{
  const fire = copy('emberling')
  const { controller, field } = battle([fire], [foe()], { '3,0': 'vegetation', '3,1': 'vegetation', '2,0': 'vegetation' })
  const skill = skillFor(fire, 3)
  assert.equal(skill.id, 'emberburst')
  assert.ok(controller.useSkill(skill, p(3)), 'fourth fire skill casts')
  assert.equal(field.get(3, 1), 'fire')
  controller.finish(false)
}

{
  const water = copy('brookit'), ally = copy('emberling')
  ally.hp = 40
  const { controller } = battle([water, ally], [foe()])
  assert.ok(controller.useSkill(skillFor(water, 3), p(2)), 'water guard casts on ally')
  assert.ok(controller.state.units.find(u => u.id === ally.id).shield > 0)
  controller.finish(false)
}

{
  const ice = copy('frosthorn')
  const { controller, field } = battle([ice], [foe()], { '3,0': 'water', '3,1': 'water', '2,0': 'water' })
  assert.ok(controller.useSkill(skillFor(ice, 3), p(3)), 'ice field casts')
  assert.equal(field.get(3, 0), 'ice')
  assert.ok(controller.state.units[1].stunned > 0)
  controller.finish(false)
}

{
  const wind = copy('galeowl')
  const { controller } = battle([wind], [foe()])
  assert.ok(controller.useSkill(skillFor(wind, 3), p(3)), 'wind pull casts')
  assert.equal(controller.state.units[1].mesh.position.x,1)
  controller.finish(false)
}

{
  const water = copy('brookit'), lightning = copy('voltkit')
  const { controller } = battle([water, lightning], [foe()], { '3,0': 'water' })
  controller.useSkill(skillFor(water, 0), p(3))
  controller.select(lightning.id)
  assert.ok(controller.useSkill(skillFor(lightning, 3), p(3)), 'lightning mark casts')
  assert.ok(controller.state.units[2].hp < 140)
  assert.equal(controller.state.units[2].statuses.exposed.turns,1)
  controller.select(water.id)
  const hit=controller.check(skillFor(water,0),p(3))
  assert.match(hit.text,/暴露/)
  const before=controller.state.units[2].hp
  controller.useSkill(skillFor(water,0),p(3))
  assert.equal(controller.state.units[2].hp,Math.max(0,before-hit.damage))
  assert.equal(controller.state.units[2].statuses.exposed,undefined)
  controller.finish(false)
}

// PP is a long-term resource, while AP only limits the current turn. A move
// can be used twice in one turn when both resources allow it.
{
  const fire = copy('emberling')
  fire.pp = { cast: 10 }
  const { controller } = battle([fire], [foe('pp-target', 500)])
  const move = skillFor(fire, 0)
  assert.equal(controller.state.units[0].pp.cast, 10)
  assert.ok(controller.useSkill(move, p(3)))
  assert.ok(controller.useSkill(move, p(3)))
  assert.equal(controller.state.units[0].pp.cast, 8)
  controller.finish(false)
}

// Learned variants share action types but use their own PP and spatial rules.
function learned(id, seed = {}, enemies = [foe()], evolved = false) {
  const c = copy(id)
  c.skills[3] = c.skillPool[0]
  c.evolved = evolved
  c.level = evolved ? 3 : 2
  const move = skillFor(c, 3)
  assert.equal(move.maxPP, movePP(move.key))
  const { controller, field } = battle([c], enemies, seed)
  function cast(pos = p(3)) {
    const previous = field.version
    const preview = controller.check(move, pos)
    assert.ok(preview.ok, preview.text)
    assert.equal(field.version, previous, 'previews cannot change the terrain')
    const targets = controller.state.units.slice(1)
    const hp = targets.reduce((sum, target) => sum + target.hp, 0)
    assert.ok(controller.useSkill(move, pos))
    assert.equal(controller.state.selected.pp[move.key], move.maxPP - 1)
    assert.equal(hp - targets.reduce((sum, target) => sum + target.hp, 0), preview.damage)
    controller.finish(false)
    return preview
  }
  return {controller, field, cast, move, c}
}
{
  const {field,cast} = learned('emberling')
  cast()
  assert.equal(field.get(1,0),'fire')
  assert.equal(field.get(0,0),'')
}
for (const evolved of [true,false]) {
  const {field,cast} = learned('brookit',{},[foe()],evolved)
  cast()
  assert.equal(field.get(6,0),'water')
  assert.equal(field.get(7,0),evolved ? 'water' : '')
}
{
  const {cast} = learned('voltkit',{'3,0':'water','5,0':'water'},[foe('wet'),foe('shore'),foe('separate')])
  assert.deepEqual(cast().hits.map(h=>h.id),['wet','shore'])
}
{
  const {cast} = learned('frosthorn',{'3,0':'ice','4,0':'water'},[foe('ice'),foe('water')])
  const {reaction} = cast()
  assert.deepEqual(reaction.hits.map(h=>h.damage),[36,18])
}
{
  const {field,cast} = learned('mossback',{'4,0':'fire'})
  const {hits} = cast(p(2))
  assert.equal(hits[0].x,4)
  assert.equal(field.get(2,0),'')
}
{
  const {controller,cast,c} = learned('galeowl',{'1,0':'rock'})
  assert.equal(controller.check(skillFor(c,1),p(2)).ok,false)
  cast(p(2))
  assert.equal(controller.state.selected.mesh.position.x,2)
}
{
  const {cast,move} = learned('moonhare')
  // Moonhare's rare-element move receives the familiar same-type bonus before
  // its isolated-target bonus is applied.
  assert.equal(cast().damage,Math.round(move.damage*1.2*1.5))
  assert.equal(learned('moonhare',{},[foe('pair'),foe('buddy')]).cast().damage,Math.round(move.damage*1.2))
}

{
  const moon = copy('moonhare'), fire = copy('emberling'), rock = copy('mossback')
  fire.hp = 25
  const {controller,field} = battle([moon,fire,rock],[foe()],{'2,0':'vegetation'})
  controller.select(fire.id)
  controller.useSkill(skillFor(fire,0),p(2))
  controller.select(moon.id)
  const [caster,injured,tank] = controller.state.units
  const heal = skillFor(moon,3), shield = skillFor(moon,1)
  assert.ok(injured.statuses.burning)
  assert.match(controller.check(heal,p(2)).text,/清除灼烧.*扑灭/)
  assert.equal(field.get(2,0),'fire')
  assert.ok(controller.useSkill(heal,p(2)))
  assert.equal(injured.hp,73)
  assert.equal(injured.statuses.burning,undefined)
  assert.equal(field.get(2,0),'vegetation')
  assert.equal(field.remaining(2,0),0)
  tank.shield=48
  const delta = controller.check(shield,p(0)).benefits.map(b=>b.amount)
  assert.deepEqual(delta,[35,35,0])
  assert.ok(controller.useSkill(shield,p(0)))
  assert.deepEqual([caster.shield,injured.shield,tank.shield],[35,35,48])
  controller.finish(false)
}

// Camp rest restores finite PP and HP without inventing a PP cost for basic.
{
  const fire = copy('emberling')
  fire.hp = 1
  fire.pp = { cast: 0, shield: 2, basic: Infinity }
  restoreCreatureResources(fire, movePP)
  assert.equal(fire.hp, fire.maxHp)
  assert.equal(fire.pp.cast, movePP('cast'))
  assert.equal(fire.pp.shield, movePP('shield'))
  assert.equal(fire.pp.basic, Infinity)
}



// Trust ranks add a small tactical reward that is visible in formation and
// applied by the shared battle controller. Recruitment traits remain separate.
assert.deepEqual(bondBonuses({bond:1}), {})
assert.deepEqual(bondBonuses({bond:3}), {move:1})
assert.deepEqual(bondBonuses({bond:5}), {move:1,damageReduction:.04})

console.log('four-skill loadout checks passed')
