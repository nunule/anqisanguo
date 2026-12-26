import { Board } from './board.js';
import { GameRules } from './rules.js';
import { Factions, SaveConstants } from './constants.js';
import { directionFromVector } from './combat.js';

export class BattleSession {
  constructor(data, mapId, controllers = ['human', 'ai', 'ai']) {
    this.data = data;
    this.mapId = mapId;
    this.controllers = [...controllers];
    this.board = new Board(data.maps.find(m => m.id === mapId));
    this.board.setup(data.characters);
    this.turn = 1;
    this.moves = 0;
    this.scores = [0, 0, 0];
    this.eliminated = [];
    this.history = [];
    this.recent = [];
    this.log = ['三軍列陣，戰局開始。'];
    this.outcome = null;
    this.passes = 0;
    this.noCaptureMoves = 0;
  }
  get humanTurn() { return this.controllers[this.turn - 1] === 'human'; }
  snapshot() {
    return { mapId: this.mapId, controllers: [...this.controllers], grid: this.board.snapshot(),
      turn: this.turn, moves: this.moves, scores: [...this.scores], eliminated: [...this.eliminated],
      log: [...this.log], recent: [...this.recent], outcome: this.outcome, passes: this.passes,
      noCaptureMoves: this.noCaptureMoves ?? 0 };
  }
  restore(state) {
    this.board.restore(state.grid);
    for (const key of ['turn', 'moves', 'outcome', 'passes']) this[key] = state[key] ?? null;
    this.noCaptureMoves = state.noCaptureMoves ?? 0;
    for (const key of ['controllers', 'scores', 'eliminated', 'log', 'recent']) this[key] = [...(state[key] ?? [])];
  }
  static fromSave(data, state) {
    if (!isValidSnapshot(data, state)) throw new Error('進度資料不完整或版本不符');
    const session = new BattleSession(data, state.mapId, state.controllers);
    session.restore(state);
    return session;
  }
  commit(action) {
    if (this.outcome) return null;
    const legal = GameRules.actions(this.board, this.turn).find(a => a.type === action.type &&
      a.r === action.r && a.c === action.c && a.fromR === action.fromR && a.fromC === action.fromC);
    if (!legal) throw new Error('不合法的步數');
    this.history.push(this.snapshot());
    if (this.history.length > SaveConstants.MAX_HISTORY) this.history.shift();
    const faction = Factions[this.turn - 1];
    const target = this.board.getPiece(action.r, action.c);
    let detail;
    if (action.type === 'reveal') {
      this.noCaptureMoves = 0;
      target.covered = false;
      if (target.id >= 18 && target.id <= 32) {
        // Generic unit (長槍兵, 刀盾兵, 騎兵, 火炮, 戰車)
        // In 1997 original EXE (0x406612-0x406654), generic units are claimed by the player who reveals them!
        const baseId = Math.floor((target.id - 18) / 3) * 3 + 18;
        target.id = baseId + (this.turn - 1);
        target.faction = this.turn;
        target.direction = this.turn % 4;
      }
      const char = this.data.characters[target.id];
      detail = { type: 'reveal', piece: { ...target }, faction: this.turn };
      this.log.unshift(`${faction.leader}翻開了${Factions[target.faction - 1].name}軍${char.name}。`);
    } else {
      const piece = this.board.getPiece(action.fromR, action.fromC);
      detail = { type: action.type, piece: { ...piece }, target: target ? { ...target } : null,
        fromR: action.fromR, fromC: action.fromC, r: action.r, c: action.c, faction: this.turn };
      const from = this.board.gridToWorld(piece.r, piece.c), to = this.board.gridToWorld(action.r, action.c);
      piece.direction = directionFromVector(to.x - from.x, to.y - from.y);
      this.board.removePiece(action.fromR, action.fromC);
      this.board.setPiece(action.r, action.c, piece);
      if (target) {
        this.noCaptureMoves = 0;
        this.scores[this.turn - 1]++;
        this.log.unshift(`${faction.leader}軍${this.data.characters[piece.id].name}擊破${this.data.characters[target.id].name}！`);
      } else {
        this.noCaptureMoves++;
        this.log.unshift(`${faction.leader}軍${this.data.characters[piece.id].name}移動。`);
      }
      this.recent.push(`${piece.uid}:${action.fromR},${action.fromC}>${action.r},${action.c}`);
      this.recent = this.recent.slice(-16);
    }
    this.log = this.log.slice(0, 60);
    this.moves++;
    this.passes = 0;
    this.advance();
    return detail;
  }
  advance() {
    const hasCovered = this.board.pieces().some(p => p.covered);
    for (const faction of Factions) {
      if (!this.eliminated.includes(faction.id)) {
        const count = this.board.count(faction.id);
        if (count === 0 && !hasCovered) {
          this.eliminated.push(faction.id);
          this.log.unshift(`${faction.leader}軍已全軍覆沒。`);
        }
      }
    }
    const active = Factions.filter(f => !this.eliminated.includes(f.id));
    if (active.length <= 1) { this.outcome = active[0]?.id ?? 'draw'; return; }
    if (this.noCaptureMoves >= 60) {
      this.outcome = 'draw';
      this.log.unshift('連續六十步未有吃子或翻棋，戰局作和。');
      return;
    }
    do { this.turn = this.turn % Factions.length + 1; } while (this.eliminated.includes(this.turn));
  }
  pass() {
    if (GameRules.actions(this.board, this.turn).length) return false;
    this.log.unshift(`${Factions[this.turn - 1].leader}軍無可行動，輪至下家。`);
    this.passes++;
    if (this.passes >= Factions.length - this.eliminated.length) this.outcome = 'draw';
    else this.advance();
    return true;
  }
  undo() {
    if (!this.history.length) return false;
    let index = this.history.length - 1;
    if (this.controllers.includes('human')) {
      while (index > 0 && this.history[index].controllers[this.history[index].turn - 1] !== 'human') index--;
    }
    const state = this.history[index];
    this.history = this.history.slice(0, index);
    this.restore(state);
    return true;
  }
}

export function isValidSnapshot(data, s) {
  if (!s || !Number.isInteger(s.mapId) || ![1, 2, 3].includes(s.turn)) return false;
  const map = data.maps.find(m => m.id === s.mapId);
  if (!map || !Array.isArray(s.grid) || s.grid.length !== map.rows) return false;
  if (!Array.isArray(s.controllers) || s.controllers.length !== 3 ||
      !s.controllers.every(c => c === 'human' || c === 'ai')) return false;
  if (!Number.isInteger(s.moves) || s.moves < 0 || !Array.isArray(s.scores) || s.scores.length !== 3 ||
      !s.scores.every(n => Number.isInteger(n) && n >= 0)) return false;
  if (!Array.isArray(s.log) || s.log.length > 100 || !s.log.every(x => typeof x === 'string' && x.length < 300)) return false;
  if (!Array.isArray(s.eliminated) || !s.eliminated.every(x => [1, 2, 3].includes(x))) return false;
  if (s.outcome != null && ![1, 2, 3, 'draw'].includes(s.outcome)) return false;
  if (s.noCaptureMoves != null && (!Number.isInteger(s.noCaptureMoves) || s.noCaptureMoves < 0)) return false;
  const ids = new Set(), counts = new Map();
  for (let r = 0; r < map.rows; r++) {
    if (!Array.isArray(s.grid[r]) || s.grid[r].length !== map.cols) return false;
    for (let c = 0; c < map.cols; c++) {
      const p = s.grid[r][c];
      if (p === null) continue;
      const char = data.characters[p?.id];
      if (!char || p.faction !== char.faction || p.kind !== char.kind || p.r !== r || p.c !== c ||
          typeof p.covered !== 'boolean' || !Number.isInteger(p.uid) || ids.has(p.uid) ||
          map.cells[r * 16 + c] === 5 || !Number.isFinite(p.phase) || ![0, 1, 2, 3].includes(p.direction)) return false;
      ids.add(p.uid);
      if (p.id >= 18 && p.id <= 32) {
        const baseId = Math.floor((p.id - 18) / 3) * 3 + 18;
        counts.set(baseId, (counts.get(baseId) ?? 0) + 1);
        const maxGeneric = (data.characters[baseId]?.counts[map.id - 1] ?? 0) +
                           (data.characters[baseId + 1]?.counts[map.id - 1] ?? 0) +
                           (data.characters[baseId + 2]?.counts[map.id - 1] ?? 0);
        if (counts.get(baseId) > maxGeneric) return false;
      } else {
        counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
        if (counts.get(p.id) > char.counts[map.id - 1]) return false;
      }
    }
  }
  return true;
}
