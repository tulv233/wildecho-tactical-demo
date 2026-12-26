import * as T from '../vendor/three.module.js'
import assert from 'node:assert/strict'
import { createField } from '../src/elements.js'
import { createTacticalBattle } from '../src/battle3d.js'

const pt = (x, z=0) => ({x, z})
const creature = (id, type) => ({id, name:id, type, hp:100, maxHp:100, atk:20})
const cast = (element, id='cast') => ({id, element, damage:20, range:10, cost:1})
function start(party, enemy, seed={}, enemyX=3) {
  const scene = new T.Scene(), field = createField(seed)
  const battle = createTacticalBattle({THREE:T, scene, field, party, enemies:[enemy],
    positions:{party:[[0,0]], enemies:[[enemyX,0]]}})
  return {battle, field}
}

{
  const {battle, field} = start([creature('水','水')], creature('敌','雷'))
  assert.equal(battle.useSkill(cast('水'), pt(3)), true)
  assert.equal(field.get(3,0), 'water')
  assert.equal(battle.state.units[1].statuses.wet.turns > 0, true)
  battle.finish(false)
}
{
  const {battle} = start([creature('火','火')], creature('敌','雷'), {'3,0':'vegetation'})
  assert.equal(battle.useSkill(cast('火'), pt(3)), true)
  assert.equal(battle.state.units[1].statuses.burning.turns > 0, true)
  battle.finish(false)
}
{
  const {battle} = start([creature('冰','冰')], creature('敌','火'), {'2,0':'water','3,0':'water'})
  assert.equal(battle.useSkill(cast('冰'), pt(3)), true)
  assert.equal(battle.state.units[1].statuses.frozen.turns > 0, true)
  assert.equal(battle.select('敌'), false)
  battle.finish(false)
}
{
  const {battle} = start([creature('风','风')], creature('敌','岩'), {}, 2)
  assert.equal(battle.useSkill(cast('风'), pt(2)), true)
  assert.equal(battle.state.units[1].statuses.offBalance.turns, 1)
  assert.equal(battle.state.units[1].mesh.position.x, 4)
  battle.finish(false)
}
console.log('status checks passed')
