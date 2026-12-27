import test from 'node:test'
import assert from 'node:assert/strict'
import { creatureCatalog } from '../src/catalog.js'
import { createField } from '../src/elements.js'
import { learnMove, skillFor } from '../src/encounters.js'
import { abilities, spendAbility, hearths, seedRuins } from '../src/fieldAbilities.js'

test('A learned exploration move shares battle PP and survives changing the team', () => {
  const fire = structuredClone(creatureCatalog.emberling)
  const water = structuredClone(creatureCatalog.brookit)
  fire.level = 2
  assert.ok(learnMove(fire, [fire, water], 'echo-brookit', 3))
  const key = skillFor(fire, 3).key
  const native = abilities([fire, water], ['水'], water.id)[0]
  assert.equal(native.c, water)
  assert.ok(spendAbility(native))
  assert.equal(water.pp, undefined)
  const taught = abilities([fire, water], ['水'], fire.id)[0]
  assert.equal(taught.c, fire)
  assert.ok(spendAbility(taught))
  assert.equal(fire.pp[key], 2)
  const saved = JSON.parse(JSON.stringify(fire))
  saved.pp[key]-- // one use in combat
  const last = abilities([saved], ['水'], fire.id)[0]
  assert.ok(spendAbility(last))
  assert.equal(saved.pp[key], 0)
  assert.equal(spendAbility(last), false)
  assert.deepEqual(abilities([saved], ['水'], fire.id), [])
})

test('A river valley crossing changes terrain in the rescue encounter', () => {
  const ruins = route => {
    const f = createField({'8,5':'rock','11,2':'vegetation'})
    seedRuins(f, route)
    return f
  }
  const wet = ruins('踏浪')
  for (const {x,z} of hearths) assert.equal(wet.get(x,z), 'water')
  const ice = ruins('冰桥')
  for (let x=8; x<=14; x++) {
    assert.equal(ice.get(x,4), 'ice')
    assert.ok(ice.walk(x,4))
  }
  assert.ok(ruins('搬石架桥').walk(8,5))
  assert.equal(ruins('').walk(8,5), false)
  assert.equal(ruins('烧藤放桥').get(11,2), 'fire')
})

test('Rescue landmarks are real blocked terrain before their route is opened', () => {
  const f = createField()
  seedRuins(f, '')
  for (const cell of ['12,4', '13,4', '12,3']) assert.equal(f.get(...cell.split(',').map(Number)), 'vine')
  assert.equal(f.get(8,4), 'rock')
  assert.equal(f.get(13,1), 'gap')
  assert.equal(f.get(15,3), 'gap')
  for (const cell of ['12,4', '13,4', '12,3']) assert.equal(f.walk(...cell.split(',').map(Number)), false)
  assert.equal(f.walk(8,4), false)
})

test('Preview highlights the cells actually changed without editing terrain', () => {
  for (const type of ['水','火','冰','岩']) {
    const f = createField({'3,1':'river','3,-1':'vegetation'})
    const args = [type, {x:0,z:0}, {x:3,z:0}, []]
    const version = f.version
    const preview = f.react(...args,true)
    assert.equal(f.version, version)
    assert.ok(preview.cells.length > 0)
    assert.deepEqual(f.react(...args).cells, preview.cells)
    for (const {x,z,value} of preview.cells) assert.equal(f.get(x,z), value)
  }
})
