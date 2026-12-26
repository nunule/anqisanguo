import { ViewConstants } from './constants.js';

export class Board {
  constructor(map) {
    this.map = map;
    this.rows = map.rows;
    this.cols = map.cols;
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
  }
  isInBounds(r, c) {
    return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 &&
      r < this.rows && c < this.cols;
  }
  isObstacle(r, c) {
    return this.isInBounds(r, c) && this.map.cells[r * 16 + c] === 5;
  }
  isValidCoord(r, c) {
    return this.isInBounds(r, c) && !this.isObstacle(r, c);
  }
  getPiece(r, c) { return this.grid[r]?.[c] ?? null; }
  setPiece(r, c, piece) {
    if (!this.isValidCoord(r, c)) throw new Error('棋位超出戰場');
    this.grid[r][c] = piece;
    if (piece) { piece.r = r; piece.c = c; }
  }
  removePiece(r, c) { const p = this.getPiece(r, c); this.grid[r][c] = null; return p; }
  gridToWorld(r, c) {
    return { x: this.map.originX + (r + c + 1) * ViewConstants.STEP_X,
      y: this.map.originY + (this.cols + c - r) * ViewConstants.STEP_Y };
  }
  worldToGrid(x, y) {
    const dx = (x - this.map.originX) / ViewConstants.STEP_X - 1;
    const dy = (y - this.map.originY) / ViewConstants.STEP_Y - this.cols;
    const r = Math.round((dx - dy) / 2), c = Math.round((dx + dy) / 2);
    if (!this.isValidCoord(r, c)) return null;
    const center = this.gridToWorld(r, c);
    return Math.abs(x - center.x) / ViewConstants.STEP_X +
      Math.abs(y - center.y) / ViewConstants.STEP_Y <= 1.03 ? { r, c } : null;
  }
  pieces() { return this.grid.flat().filter(Boolean); }
  count(faction) { return this.pieces().filter(p => p.faction === faction).length; }
  setup(characters, random = Math.random) {
    const cells = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      if (this.isValidCoord(r, c)) cells.push({ r, c });
    }
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    let serial = 0;
    for (const character of characters) for (let n = 0; n < character.counts[this.map.id - 1]; n++) {
      const pos = cells[serial];
      if (!pos) throw new Error('原版棋子數量超出地圖容量');
      this.setPiece(pos.r, pos.c, { uid: serial++, id: character.id, faction: character.faction,
        kind: character.kind, covered: true, direction: character.faction % 4, phase: random() * 700 });
    }
  }
  snapshot() { return this.grid.map(row => row.map(p => p ? { ...p } : null)); }
  restore(grid) { this.grid = grid.map(row => row.map(p => p ? { ...p } : null)); }
}
