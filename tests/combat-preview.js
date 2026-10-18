import { assets } from '../src/assets.js';
import { Board } from '../src/board.js';
import { Renderer } from '../src/render.js';
import { CombatAnimation } from '../src/combat.js';
import { Screen, ViewConstants as V } from '../src/constants.js';

await assets.loadAll();
const board = new Board(assets.data.maps[0]);
const attacker = { uid: 1, id: 3, kind: 3, faction: 1, covered: false, r: 8, c: 8, direction: 1, phase: 0 };
const victim = { uid: 2, id: 8, kind: 3, faction: 2, covered: false, r: 8, c: 9, direction: 2, phase: 0 };
board.setPiece(8, 9, { ...attacker, r: 8, c: 9 });
const animation = new CombatAnimation({ type: 'capture', piece: attacker, target: victim,
  fromR: 8, fromC: 8, r: 8, c: 9 }, board, assets.data);
const midpoint = { x: (animation.from.x + animation.to.x) / 2, y: (animation.from.y + animation.to.y) / 2 };
const game = { screen: Screen.BATTLE, returnScreen: Screen.BATTLE, session: { board, mapId: 1, turn: 1, moves: 1, humanTurn: true },
  camera: { x: midpoint.x - V.FIELD.w / 2, y: midpoint.y - V.FIELD.h / 2 + 60 },
  overview: false, grid: false, selected: null, validMoves: [], animation, time: 0, toastTime: 0 };
const renderer = new Renderer(document.getElementById('canvas'));
let running = false, last = performance.now();
function draw() {
  renderer.render(game);
  const sample = animation.sample();
  document.getElementById('state').textContent = `時間 ${Math.round(animation.elapsed)}ms · 出招 ${sample.attacker.mode} · 被擊者 ${sample.defender.visible ? sample.defender.mode : '動作完成後移除'}`;
}
function jump(elapsed) { running = false; animation.elapsed = elapsed; draw(); }
document.getElementById('play').onclick = () => { animation.elapsed = 0; running = true; };
document.getElementById('attack').onclick = () => jump(animation.impactTime + 20);
document.getElementById('hit').onclick = () => jump(animation.impactTime + (animation.defeatEnd - animation.impactTime) * 0.65);
document.getElementById('done').onclick = () => jump(animation.duration);
function loop(now) {
  const dt = Math.min(50, now - last); last = now;
  if (running) { animation.elapsed = Math.min(animation.duration, animation.elapsed + dt); if (animation.elapsed >= animation.duration) running = false; }
  game.time += dt; draw(); requestAnimationFrame(loop);
}
draw(); requestAnimationFrame(loop);
