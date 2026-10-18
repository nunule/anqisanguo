import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Board } from '../src/board.js';
import { GameRules } from '../src/rules.js';
import { BattleSession, isValidSnapshot } from '../src/session.js';
import { ComputerAI } from '../src/ai.js';
import { SaveStore } from '../src/storage.js';
import { SaveConstants } from '../src/constants.js';
import { Game } from '../src/game.js';
import { Screen } from '../src/constants.js';

const data = JSON.parse(fs.readFileSync(new URL('../public/assets/original/game-data.json', import.meta.url)));
GameRules.setMovement(data.movement);
function empty() { return new Board({ ...data.maps[0], cells: Array(256).fill(0) }); }
function piece(board, r, c, kind = 5, faction = 1, covered = false) {
  const p = { id: 21, uid: r * 16 + c, kind, faction, covered, direction: 0, phase: 0 };
  board.setPiece(r, c, p); return p;
}
const has = (board, r, c, nr, nc) => GameRules.getValidMoves(board, r, c).some(m => m.r === nr && m.c === nc);
function seededRandom(seed) { return () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }; }

test('original executable metadata: five real boards, nine movement tables, balanced three-army rosters', () => {
  assert.equal(data.source.executableSha256, 'f0b644c0d51e8098496c1b0a6b0390bed3c7e9f0c075817625d07f433ff95656');
  assert.deepEqual(data.movement.map(m => m.length), [12, 8, 24, 8, 4, 12, 60, 60, 62]);
  assert.deepEqual(data.maps.map(m => [m.rows, m.cols]), [[16, 16], [10, 10], [16, 16], [14, 14], [16, 15]]);
  assert.deepEqual(data.maps.map(m => data.characters.reduce((n, c) => n + c.counts[m.id - 1], 0)), [60, 45, 57, 60, 18]);
  for (const map of data.maps) {
    const s = new BattleSession(data, map.id);
    assert.ok(s.board.count(1) > 0);
    assert.equal(s.board.count(1), s.board.count(2)); assert.equal(s.board.count(2), s.board.count(3));
    assert.ok(s.board.pieces().every(p => p.covered));
    assert.ok(isValidSnapshot(data, s.snapshot()));
  }
});

test('grid coordinates round-trip exactly on every valid tile of all five maps', () => {
  for (const map of data.maps) {
    const b = new Board(map);
    assert.deepEqual(b.gridToWorld(0, 0), { x: map.originX + 52, y: map.originY + map.cols * 26 });
    for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.isValidCoord(r, c)) {
      const p = b.gridToWorld(r, c); assert.deepEqual(b.worldToGrid(p.x, p.y), { r, c });
    }
    assert.equal(b.worldToGrid(-500, -500), null);
  }
});

test('each unit uses the actual executable movement offsets instead of rank hierarchy', () => {
  for (let kind = 1; kind <= 9; kind++) {
    const b = empty(); piece(b, 7, 7, kind);
    const expected = new Set(data.movement[kind - 1].map(([dr, dc]) => `${7 + dr},${7 + dc}`).filter(key => {
      const [r, c] = key.split(',').map(Number); return b.isValidCoord(r, c);
    }));
    assert.deepEqual(new Set(GameRules.getValidMoves(b, 7, 7).map(m => `${m.r},${m.c}`)), expected);
  }
  const b = empty(); piece(b, 4, 4, 5); piece(b, 4, 5, 1, 2);
  assert.equal(has(b, 4, 4, 4, 5), true, 'a basic infantry unit can capture a leader');
});

test('own pieces, covered units, blockers and blocked terrain cannot be captured or crossed', () => {
  const b = empty(); piece(b, 5, 5, 8); piece(b, 5, 7, 5, 1);
  assert.equal(has(b, 5, 5, 5, 7), false); assert.equal(has(b, 5, 5, 5, 9), false);
  b.removePiece(5, 7); piece(b, 5, 7, 5, 2, true);
  assert.equal(has(b, 5, 5, 5, 7), false); assert.equal(has(b, 5, 5, 5, 9), false);
  b.removePiece(5, 7); b.map.cells[5 * 16 + 7] = 5;
  assert.equal(has(b, 5, 5, 5, 9), false);
});

test('cannon requires exactly one screen to capture a revealed enemy', () => {
  const b = empty(); piece(b, 5, 2, 7); piece(b, 5, 8, 1, 2);
  assert.equal(has(b, 5, 2, 5, 8), false);
  piece(b, 5, 4, 5, 3, true);
  assert.equal(has(b, 5, 2, 5, 8), true);
  assert.equal(has(b, 5, 2, 5, 6), false);
  piece(b, 5, 6, 5, 1);
  assert.equal(has(b, 5, 2, 5, 8), false);
  b.removePiece(5, 6); b.getPiece(5, 8).covered = true;
  assert.equal(has(b, 5, 2, 5, 8), false);
});

test('general bent moves need an open path', () => {
  const b = empty(); piece(b, 5, 5, 3);
  assert.equal(has(b, 5, 5, 7, 6), true);
  piece(b, 6, 5, 5, 1); piece(b, 5, 6, 5, 1);
  assert.equal(has(b, 5, 5, 7, 6), false);
});

test('flips advance all three armies, preserve pieces, and undo restores the player decision', () => {
  const s = new BattleSession(data, 1);
  const before = s.snapshot();
  for (let turn = 1; turn <= 3; turn++) {
    assert.equal(s.turn, turn);
    const p = s.board.pieces().find(p => p.covered); s.commit({ type: 'reveal', r: p.r, c: p.c });
  }
  assert.equal(s.turn, 1); assert.equal(s.moves, 3); assert.equal(s.board.pieces().length, 60);
  assert.equal(s.undo(), true); assert.deepEqual(s.snapshot(), before);
});

test('illegal and out-of-turn actions are rejected without changing the board', () => {
  const s = new BattleSession(data, 5), before = s.snapshot();
  assert.throws(() => s.commit({ type: 'move', fromR: 0, fromC: 0, r: 0, c: 1 }));
  assert.deepEqual(s.snapshot(), before);
});

test('a wiped-out army is skipped and the final army wins', () => {
  const s = new BattleSession(data, 1);
  s.board = empty(); piece(s.board, 4, 4, 5, 1); piece(s.board, 4, 5, 1, 2); piece(s.board, 8, 8, 5, 3);
  s.commit({ type: 'capture', fromR: 4, fromC: 4, r: 4, c: 5 });
  assert.equal(s.turn, 3); assert.deepEqual(s.eliminated, [2]); assert.equal(s.board.pieces().length, 2);
  s.board.removePiece(8, 8); s.advance(); assert.equal(s.outcome, 1);
});

test('AI returns legal actions for any army without modifying the board', () => {
  const ai = new ComputerAI();
  for (const map of data.maps) {
    const s = new BattleSession(data, map.id, ['ai', 'ai', 'ai']);
    for (let n = 0; n < 55 && !s.outcome; n++) {
      const before = s.snapshot(), action = ai.decideMove(s.board, s.turn, s.recent);
      assert.deepEqual(s.snapshot(), before, 'AI evaluation must be read-only');
      if (action) s.commit(action); else s.pass();
      assert.equal(s.board.pieces().length + s.scores.reduce((a, b) => a + b, 0), before.grid.flat().filter(Boolean).length + before.scores.reduce((a, b) => a + b, 0));
    }
  }
});

test('hidden identities do not influence AI reveal decisions', () => {
  const b = empty(); piece(b, 2, 2, 5, 1, true); piece(b, 3, 3, 3, 2, true);
  const ai = new ComputerAI(), random = Math.random;
  try {
    Math.random = seededRandom(42); const a = ai.decideMove(b, 1);
    b.getPiece(2, 2).kind = 1; b.getPiece(2, 2).faction = 3; b.getPiece(3, 3).kind = 8;
    Math.random = seededRandom(42); assert.deepEqual(ai.decideMove(b, 1), a);
  } finally { Math.random = random; }
});

test('manual and auto saves survive round-trip; corrupt slots cannot reach the session', () => {
  const memory = new Map(), storage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) };
  const saves = new SaveStore(data, storage), s = new BattleSession(data, 3);
  saves.write(0, s.snapshot()); saves.write(SaveConstants.AUTO_SLOT, s.snapshot());
  assert.deepEqual(BattleSession.fromSave(data, saves.readAll()[0].state).snapshot(), s.snapshot());
  const invalid = structuredClone(s.snapshot()); invalid.grid[0].push(null);
  assert.equal(isValidSnapshot(data, invalid), false); assert.throws(() => saves.write(0, invalid));
  storage.setItem(SaveConstants.KEY, '{bad json'); assert.ok(saves.readAll().every(x => x === null));
  storage.setItem(SaveConstants.KEY, JSON.stringify([{ version: 2, state: invalid }])); assert.equal(saves.readAll()[0], null);
});

test('opening manual save after automatic resume selects a manual slot', () => {
  const menu = { animation: null, selectedSlot: SaveConstants.AUTO_SLOT, screen: Screen.BATTLE,
    session: {}, setScreen(screen) { this.screen = screen; } };
  Game.prototype.open.call(menu, Screen.SAVE);
  assert.equal(menu.selectedSlot, 0);
  assert.equal(menu.screen, Screen.SAVE);
});
