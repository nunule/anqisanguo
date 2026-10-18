import { GameRules } from './rules.js';
import { UnitKinds } from './constants.js';

export class ComputerAI {
  decideMove(board, faction, recent = []) {
    const actions = GameRules.actions(board, faction);
    if (!actions.length) return null;
    const danger = new Map();
    for (const enemy of board.pieces()) {
      if (enemy.covered || enemy.faction === faction) continue;
      for (const move of GameRules.getValidMoves(board, enemy.r, enemy.c)) {
        const key = `${move.r},${move.c}`;
        danger.set(key, (danger.get(key) ?? 0) + 1);
      }
    }
    for (const action of actions) {
      let score;
      if (action.type === 'reveal') {
        // Never inspect a hidden unit's identity, kind, or faction to score a flip.
        score = 25 + Math.random() * 16;
        if (danger.has(`${action.r},${action.c}`)) score -= 8;
      } else {
        const piece = board.getPiece(action.fromR, action.fromC);
        const target = board.getPiece(action.r, action.c);
        const value = UnitKinds[piece.kind - 1].value;
        score = 10 + Math.random() * 10;
        const opponents = board.pieces().filter(p => !p.covered && p.faction !== faction);
        if (opponents.length) {
          const distance = (r, c) => Math.min(...opponents.map(p => Math.abs(p.r - r) + Math.abs(p.c - c)));
          score += (distance(piece.r, piece.c) - distance(action.r, action.c)) * 7;
        }
        if (target) score += 90 + UnitKinds[target.kind - 1].value / 7;
        if (danger.has(`${piece.r},${piece.c}`)) score += 50 + value / 18;
        board.grid[piece.r][piece.c] = null;
        board.grid[action.r][action.c] = piece;
        let threatened = false;
        for (const enemy of board.pieces()) {
          if (enemy.covered || enemy.faction === faction) continue;
          if (GameRules.getValidMoves(board, enemy.r, enemy.c).some(m => m.r === action.r && m.c === action.c)) {
            threatened = true; break;
          }
        }
        board.grid[action.fromR][action.fromC] = piece;
        board.grid[action.r][action.c] = target;
        if (threatened) score -= 75 + value / 9;
        const key = `${piece.uid}:${action.fromR},${action.fromC}>${action.r},${action.c}`;
        score -= recent.filter(x => x === key).length * 35;
        action.key = key;
      }
      action.score = score;
    }
    actions.sort((a, b) => b.score - a.score);
    return actions[0];
  }
}
