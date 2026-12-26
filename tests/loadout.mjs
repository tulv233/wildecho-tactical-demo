import * as T from '../vendor/three.module.js'
import assert from 'node:assert/strict'
import { createField } from '../src/elements.js'
import { createTacticalBattle } from '../src/battle3d.js'
import { creatureCatalog, enemyCatalog } from '../src/catalog.js'
import { skillFor } from '../src/encounters.js'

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
  assert.ok(controller.state.units[1].mesh.position.x > 3)
  controller.finish(false)
}

{
  const water = copy('brookit'), lightning = copy('voltkit')
  const { controller } = battle([water, lightning], [foe()], { '3,0': 'water' })
  controller.useSkill(skillFor(water, 0), p(3))
  controller.select(lightning.id)
  assert.ok(controller.useSkill(skillFor(lightning, 3), p(3)), 'lightning mark casts')
  assert.ok(controller.state.units[2].hp < 140)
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

console.log('four-skill loadout checks passed')
