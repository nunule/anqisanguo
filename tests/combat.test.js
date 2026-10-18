import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Board } from '../src/board.js';
import { AssetManager } from '../src/assets.js';
import { CombatAnimation, sequenceDuration, eventTime, sequenceMotion } from '../src/combat.js';
import { AnimationConstants as A } from '../src/constants.js';

const data = JSON.parse(fs.readFileSync(new URL('../public/assets/original/game-data.json', import.meta.url)));
const board = new Board(data.maps[0]);
function combat(type = 'capture') {
  return new CombatAnimation({ type, fromR: 8, fromC: 8, r: 8, c: 9,
    piece: { id: 3, kind: 3, faction: 1 }, target: { id: 8, kind: 3, faction: 2 } }, board, data);
}

test('native attack and death sequences are separate from walking and include impact and knockback', () => {
  const c = data.characters[3];
  assert.notDeepEqual(c.groups[A.ATTACK].map(s => s.frame), c.groups[A.WALK].map(s => s.frame));
  assert.ok(c.groups[A.ATTACK].some(s => s.hit));
  assert.ok(c.groups[A.DEFEAT].some(s => s.dx || s.dy || s.dz));
  assert.deepEqual(c.groups[A.DEFEAT].map(s => s.duration), [70, 210, 140]);
  assert.equal(eventTime(c.groups[A.ATTACK], 'hit'), 210);
});

test('defender stays until the complete native death sequence finishes', () => {
  const animation = combat();
  assert.equal(animation.sample(animation.impactTime - 1).defender.mode, 'idle');
  assert.equal(animation.sample(animation.impactTime).defender.mode, 'defeat');
  assert.equal(animation.sample(animation.defeatEnd - 1).defender.visible, true);
  assert.equal(animation.sample(animation.defeatEnd).defender.visible, false);
  const flying = animation.sample(animation.impactTime + sequenceDuration(animation.defeatGroup) * 0.7).defender;
  assert.ok(Math.hypot(flying.x - animation.to.x, flying.y - animation.to.y) > 20);
  assert.ok(animation.settleStart >= animation.defeatEnd);
  assert.deepEqual({ x: animation.sample(animation.duration).attacker.x, y: animation.sample(animation.duration).attacker.y }, animation.to);
});

test('attack and death play once; finished animation clamps to its last source frame', () => {
  const assets = new AssetManager(); assets.data = data;
  for (const group of [A.ATTACK, A.DEFEAT]) {
    const sequence = data.characters[3].groups[group];
    assert.equal(assets.animation(3, group, sequenceDuration(sequence) * 5, false).frame, sequence.at(-1).frame);
  }
  assert.deepEqual(sequenceMotion(data.characters[3].groups[A.DEFEAT], 0), { x: 0, y: 0, z: 0 });
});

test('cannon fires from its starting square and only advances after the hit animation', () => {
  const animation = combat('cannon');
  assert.equal(animation.approachEnd, 0);
  assert.deepEqual(animation.attackPosition, animation.from);
  assert.equal(animation.sample(animation.impactTime).attacker.mode, 'attack');
  assert.ok(animation.hurtSoundTime >= animation.impactTime);
  assert.ok(animation.hurtSoundTime < animation.defeatEnd);
});

test('all four source death directions knock the victim away from the attacker', () => {
  for (const [r, c] of [[8, 9], [8, 7], [7, 8], [9, 8]]) {
    const animation = new CombatAnimation({ type: 'capture', fromR: 8, fromC: 8, r, c,
      piece: { id: 3, kind: 3 }, target: { id: 8, kind: 3 } }, board, data);
    const victim = animation.sample(animation.defeatEnd - 1).defender;
    const dx = animation.to.x - animation.from.x, dy = animation.to.y - animation.from.y;
    assert.ok((victim.x - animation.to.x) * dx + (victim.y - animation.to.y) * dy > 0);
  }
});
