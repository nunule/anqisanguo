export class GameRules {
  static setMovement(table) { this.movement = table; }
  static canCapture(attacker, defender) {
    return Boolean(attacker && defender && !attacker.covered && !defender.covered &&
      attacker.faction !== defender.faction);
  }
  static linePieces(board, r, c, nr, nc) {
    const dr = Math.sign(nr - r), dc = Math.sign(nc - c);
    let count = 0;
    for (let rr = r + dr, cc = c + dc; rr !== nr || cc !== nc; rr += dr, cc += dc) {
      if (!board.isValidCoord(rr, cc)) return Infinity;
      if (board.getPiece(rr, cc)) count++;
    }
    return count;
  }
  static getValidMoves(board, r, c) {
    const piece = board.getPiece(r, c);
    if (!piece || piece.covered) return [];
    const result = [], seen = new Set();
    for (const [dr, dc] of this.movement?.[piece.kind - 1] ?? []) {
      const nr = r + dr, nc = c + dc, key = `${nr},${nc}`;
      if (seen.has(key) || !board.isValidCoord(nr, nc)) continue;
      seen.add(key);
      const target = board.getPiece(nr, nc);
      if (target && !this.canCapture(piece, target)) continue;
      const straight = dr === 0 || dc === 0;
      if (piece.kind === 7) {
        if (this.linePieces(board, r, c, nr, nc) !== (target ? 1 : 0)) continue;
      } else if (straight && this.linePieces(board, r, c, nr, nc) !== 0) continue;
      else if (Math.abs(dr) + Math.abs(dc) === 3 && dr && dc) {
        if (!this.clearBentPath(board, r, c, nr, nc, true) &&
            !this.clearBentPath(board, r, c, nr, nc, false)) continue;
      }
      result.push({ r: nr, c: nc, type: target ? (piece.kind === 7 ? 'cannon' : 'capture') : 'move' });
    }
    return result;
  }
  static inspect(board, pos) {
    const piece = pos && board.getPiece(pos.r, pos.c);
    if (!piece || piece.covered) return null;
    const moves = this.getValidMoves(board, pos.r, pos.c);
    const legal = new Map(moves.map(move => [`${move.r},${move.c}`, move]));
    const range = new Map();
    for (const [dr, dc] of this.movement?.[piece.kind - 1] ?? []) {
      const r = pos.r + dr, c = pos.c + dc, key = `${r},${c}`;
      if (board.isValidCoord(r, c)) range.set(key, legal.get(key) ?? { r, c, type: 'blocked' });
    }
    return { piece, pos, moves, range: [...range.values()] };
  }
  static clearBentPath(board, r, c, nr, nc, rowFirst) {
    const steps = rowFirst ? [[nr - r, 0], [0, nc - c]] : [[0, nc - c], [nr - r, 0]];
    let rr = r, cc = c;
    for (const [dr, dc] of steps) for (let i = 0; i < Math.abs(dr || dc); i++) {
      rr += Math.sign(dr); cc += Math.sign(dc);
      if (rr === nr && cc === nc) return true;
      if (!board.isValidCoord(rr, cc) || board.getPiece(rr, cc)) return false;
    }
    return true;
  }
  static actions(board, faction) {
    const actions = [];
    for (const p of board.pieces()) {
      if (p.covered) actions.push({ type: 'reveal', r: p.r, c: p.c });
      else if (p.faction === faction) for (const move of this.getValidMoves(board, p.r, p.c)) {
        actions.push({ ...move, fromR: p.r, fromC: p.c });
      }
    }
    return actions;
  }
}
