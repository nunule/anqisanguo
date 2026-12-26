import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Board } from '../src/board.js';
import { GameRules } from '../src/rules.js';
import { Game } from '../src/game.js';
import { BattleSession } from '../src/session.js';
import { assets } from '../src/assets.js';
import { sounds } from '../src/sound.js';
import { Screen } from '../src/constants.js';

const data = JSON.parse(fs.readFileSync(new URL('../public/assets/original/game-data.json', import.meta.url)));
GameRules.setMovement(data.movement); assets.data = data; sounds.enabled = false;
const announcement = {};
globalThis.document = { getElementById: () => announcement };
function setup() {
  const game = Object.create(Game.prototype);
  game.session = new BattleSession(data, 1);
  game.session.board = new Board({ ...data.maps[0], cells: Array(256).fill(0) });
  Object.assign(game, { animation: null, overview: false, screen: Screen.BATTLE, hoverCell: null, pointer: null,
    inField: () => true, fieldPoint: (x, y) => ({ x, y }), pieceAtWorld: () => null,
    toast(message) { this.message = message; }, perform(action) { this.session.commit(action); this.clearSelection(); } });
  game.clearSelection();
  return game;
}
function put(game, r, c, id, covered = false) {
  const character = data.characters[id];
  const piece = { uid: r * 16 + c, id, kind: character.kind, faction: character.faction, direction: 0, phase: 0, covered };
  game.session.board.setPiece(r, c, piece); return piece;
}
function click(game, r, c, inspectOnly = false) {
  const { x, y } = game.session.board.gridToWorld(r, c);
  game.battleClick(x, y, inspectOnly);
}

test('both enemy armies can be inspected without advancing the turn or moving them', () => {
  const game = setup(); put(game, 5, 5, 8); put(game, 10, 10, 14); put(game, 2, 2, 0);
  const before = game.session.snapshot();
  for (const pos of [{ r: 5, c: 5 }, { r: 10, c: 10 }]) {
    click(game, pos.r, pos.c);
    assert.equal(game.selected, null); assert.deepEqual(game.inspected, pos);
    const view = game.getInspection(); assert.ok(view.moves.length);
    const move = view.moves.find(m => m.type === 'move');
    click(game, move.r, move.c);
    assert.deepEqual(game.session.snapshot(), before);
  }
});

test('hovering enemy previews its range while retaining the selected friendly unit', () => {
  const game = setup(); put(game, 5, 5, 3); put(game, 7, 7, 8);
  click(game, 5, 5); const moves = structuredClone(game.validMoves);
  game.hoverCell = { r: 7, c: 7 };
  assert.equal(game.getInspection().piece.faction, 2);
  assert.deepEqual(game.selected, { r: 5, c: 5 }); assert.deepEqual(game.validMoves, moves);
  game.hoverCell = null; assert.equal(game.getInspection().piece.faction, 1);
});

test('Shift inspection on an attackable enemy does not attack; normal click still attacks', () => {
  const game = setup(); put(game, 5, 5, 3); put(game, 5, 6, 8); put(game, 12, 12, 14);
  click(game, 5, 5); click(game, 5, 6, true);
  assert.equal(game.session.moves, 0); assert.equal(game.getInspection().piece.faction, 2);
  click(game, 5, 5); click(game, 5, 6);
  assert.equal(game.session.moves, 1); assert.equal(game.session.board.getPiece(5, 6).faction, 1);
});

test('covered identity never contributes to inspection and inspect-only never reveals it', () => {
  const game = setup(); const hidden = put(game, 5, 5, 8, true);
  game.hoverCell = { r: 5, c: 5 }; assert.equal(game.getInspection(), null);
  click(game, 5, 5, true); assert.equal(game.session.moves, 0); assert.equal(hidden.covered, true);
  hidden.kind = 1; hidden.id = 0; hidden.faction = 1;
  assert.equal(game.getInspection(), null);
  click(game, 5, 5); assert.equal(game.session.moves, 1); assert.equal(hidden.covered, false);
});

test('computer turn allows inspection but rejects all player movement and reveal clicks', () => {
  const game = setup(); put(game, 5, 5, 8); put(game, 2, 2, 0, true); put(game, 12, 12, 14);
  game.session.turn = 2; const before = game.session.snapshot();
  click(game, 5, 5); assert.equal(game.getInspection().piece.faction, 2);
  click(game, 5, 6); click(game, 2, 2);
  assert.deepEqual(game.session.snapshot(), before);
});

test('cannon inspection distinguishes legal movement, screened targets, and blocked range', () => {
  const game = setup(), board = game.session.board;
  const cannon = data.characters.find(c => c.kind === 7 && c.faction === 2);
  put(game, 5, 2, cannon.id); put(game, 5, 4, 0, true); put(game, 5, 8, 3);
  const before = JSON.stringify(board.grid);
  const view = GameRules.inspect(board, { r: 5, c: 2 });
  const type = c => view.range.find(p => p.r === 5 && p.c === c)?.type;
  assert.equal(type(3), 'move'); assert.equal(type(4), 'blocked'); assert.equal(type(6), 'blocked');
  assert.equal(type(8), 'cannon'); assert.equal(JSON.stringify(board.grid), before);
});

test('right click clears selection or pinned inspection before opening overview', () => {
  const game = setup(); put(game, 5, 5, 8); click(game, 5, 5);
  game.rightClick(); assert.equal(game.inspected, null); assert.equal(game.overview, false);
  game.rightClick(); assert.equal(game.overview, true);
  game.rightClick(); assert.equal(game.overview, false);
});

test('an in-progress animation suppresses stale inspection and selection changes', () => {
  const game = setup(); put(game, 5, 5, 8); game.inspected = { r: 5, c: 5 }; game.animation = {};
  assert.equal(game.getInspection(), null); click(game, 5, 6);
  assert.equal(game.session.moves, 0); assert.deepEqual(game.inspected, { r: 5, c: 5 });
});

test('clicking a covered piece while a unit is selected deselects the unit instead of revealing', () => {
  const game = setup();
  put(game, 5, 5, 0);
  const covered = put(game, 5, 7, 8, true);
  click(game, 5, 5);
  assert.deepEqual(game.selected, { r: 5, c: 5 });
  click(game, 5, 7);
  assert.equal(game.selected, null, 'friendly piece must be deselected');
  assert.equal(covered.covered, true, 'covered piece must NOT be revealed');
  assert.equal(game.session.moves, 0, 'must not consume turn');
});
