import { assets } from '../src/assets.js';
import { sounds } from '../src/sound.js';
import { Game } from '../src/game.js';
import { BattleSession } from '../src/session.js';
import { Board } from '../src/board.js';
import { SaveStore } from '../src/storage.js';
import { Screen, ViewConstants as V } from '../src/constants.js';
await assets.loadAll();
const game = new Game(document.getElementById('gameCanvas'), document.getElementById('hotspots'));
const storage = new Map();
game.saves = new SaveStore(assets.data, { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) });
sounds.enabled = false;
function put(r, c, id, covered = false) {
  const char = assets.character(id);
  game.session.board.setPiece(r, c, { uid: r * 16 + c, id, faction: char.faction, kind: char.kind,
    covered, direction: 1, phase: 0 });
}
function reset(cannon = false) {
  game.session = new BattleSession(assets.data, 1, ['human', 'human', 'human']);
  game.session.board = new Board(assets.data.maps[0]);
  game.animation = null; game.clearSelection(); game.overview = false; game.grid = false; game.toastTime = 0;
  game.cameraTarget = null; game.speed = 1;
  if (cannon) {
    put(8, 6, assets.data.characters.find(c => c.kind === 7 && c.faction === 2).id);
    put(8, 8, 0, true); put(8, 10, 3); put(5, 8, 14);
  } else {
    put(8, 6, 3); put(8, 8, 8); put(8, 10, 14); put(9, 8, 6, true); put(5, 8, 0);
  }
  const center = game.session.board.gridToWorld(8, 8);
  game.camera = { x: center.x - V.FIELD.w / 2, y: center.y - V.FIELD.h / 2 + 35 };
  game.returnScreen = Screen.BATTLE; game.setScreen(Screen.BATTLE);
  document.getElementById('announcement').textContent = '';
}
document.getElementById('reset').onclick = () => reset();
document.getElementById('cannon').onclick = () => reset(true);
document.getElementById('overview').onclick = () => game.toggleOverview();
reset();
let last = performance.now();
function loop(now) {
  game.render(Math.min(50, now - last)); last = now;
  const view = game.getInspection();
  document.getElementById('state').textContent = `已走 ${game.session.moves} 手 · 選中 ${game.selected ? assets.character(game.session.board.getPiece(game.selected.r, game.selected.c).id).name : '無'} · 查看 ${view ? assets.character(view.piece.id).name : '無'} · 可走 ${view?.moves.filter(m => m.type === 'move').length ?? 0} 格 · 可攻擊 ${view?.moves.filter(m => m.type !== 'move').length ?? 0} 子 · ${game.overview ? '全景' : '近景'}`;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
