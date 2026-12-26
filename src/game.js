import { assets } from './assets.js';
import { sounds } from './sound.js';
import { GameRules } from './rules.js';
import { ComputerAI } from './ai.js';
import { BattleSession } from './session.js';
import { SaveStore } from './storage.js';
import { Renderer } from './render.js';
import { CombatAnimation } from './combat.js';
import { Screen, ViewConstants as V, SaveConstants, Factions } from './constants.js';

export class Game {
  constructor(canvas, hotspots) {
    this.active = true; this.canvas = canvas; this.hotspots = hotspots;
    this.renderer = new Renderer(canvas);
    this.saves = new SaveStore(assets.data);
    GameRules.setMovement(assets.data.movement);
    this.ai = new ComputerAI();
    this.screen = Screen.TITLE; this.returnScreen = Screen.TITLE;
    this.controllers = ['human', 'ai', 'ai']; this.mapId = 1;
    this.session = null; this.camera = { x: 0, y: 0 }; this.cameraTarget = null;
    this.animation = null; this.aiWait = V.AI_DELAY; this.speed = 1;
    this.selected = null; this.validMoves = []; this.inspected = null; this.hoverCell = null; this.hoverButton = '';
    this.overview = false; this.grid = false; this.time = 0; this.keys = new Set();
    this.toastTime = 0; this.toastText = ''; this.helpPage = 0; this.helpKind = 0;
    this.selectedSlot = 0; this.pointer = null; this.drag = null;
    this.loadOptions(); this.bindEvents(); this.buildHotspots(); this.updateStatus();
  }
  loadOptions() {
    try {
      const o = JSON.parse(localStorage.getItem(SaveConstants.OPTIONS_KEY) || '{}');
      if (Array.isArray(o.controllers) && o.controllers.length === 3 && o.controllers.every(c => ['human', 'ai'].includes(c))) this.controllers = o.controllers;
      if (assets.data.maps.some(m => m.id === o.mapId)) this.mapId = o.mapId;
      sounds.enabled = o.sound !== false; sounds.voices = o.voices !== false;
      if (typeof o.grid === 'boolean') this.grid = o.grid;
      if ([1, 2, 3].includes(o.speed)) this.speed = o.speed;
    } catch { /* Defaults are sufficient when browser storage is unavailable. */ }
  }
  saveOptions() {
    try { localStorage.setItem(SaveConstants.OPTIONS_KEY, JSON.stringify({ controllers: this.controllers,
      mapId: this.mapId, sound: sounds.enabled, voices: sounds.voices, grid: this.grid, speed: this.speed })); } catch { /* Settings are optional. */ }
  }
  setScreen(screen) {
    this.screen = screen; this.hoverButton = ''; this.hoverCell = null; this.pointer = null; this.keys.clear();
    this.buildHotspots(); this.updateStatus();
  }
  open(screen) {
    if (this.animation) { this.toast('請稍候，武將正在行動。'); return; }
    if (screen === Screen.SAVE || screen === Screen.LOAD) this.selectedSlot = 0;
    if ([Screen.BATTLE, Screen.TITLE, Screen.PLAYERS, Screen.STAGE, Screen.PAUSE].includes(this.screen)) {
      this.returnScreen = this.session && this.screen === Screen.PAUSE ? Screen.BATTLE : this.screen;
    }
    this.setScreen(screen);
  }
  close() { this.setScreen(this.returnScreen); }
  toast(text) {
    this.toastText = text; this.toastTime = 2500;
    document.getElementById('announcement').textContent = text;
  }
  updateStatus() {
    const status = document.getElementById('status');
    if (this.screen === Screen.BATTLE && this.session) {
      const f = Factions[this.session.turn - 1];
      status.textContent = this.session.log[0] + `　輪到${f.leader}軍${this.session.humanTurn ? '（玩家）' : '（電腦思考中）'}`;
    } else {
      status.textContent = ({ title: '點擊「開始新遊戲」，選擇三軍與戰場。', players: '點擊玩家／電腦切換各軍的控制者。',
        stage: '選擇戰場後，按「下一步」出征。', load: '選擇進度欄位，按「下一步」讀取。',
        save: '選擇進度欄位，按「下一步」儲存。', pause: '對弈暫停。', help: '查看三軍規則與各兵種走法。',
        result: '戰局結束。' })[this.screen] ?? '';
    }
    document.getElementById('btnSound').textContent = sounds.enabled ? '音效 開' : '音效 關';
    document.getElementById('btnSound').setAttribute('aria-pressed', String(sounds.enabled));
    document.getElementById('btnResume').hidden = this.screen !== Screen.TITLE ||
      (!this.session && !this.saves.readAll()[SaveConstants.AUTO_SLOT]);
    document.getElementById('btnPause').hidden = !this.session || this.screen !== Screen.BATTLE;
    document.getElementById('btnUndo').hidden = !this.session || this.screen !== Screen.BATTLE;
    document.getElementById('speed').value = String(this.speed);
  }
  addHotspot(id, label, x, y, w, h, onClick) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'hotspot'; button.dataset.id = id;
    button.setAttribute('aria-label', label); button.title = label;
    Object.assign(button.style, { left: `${x / V.WIDTH * 100}%`, top: `${y / V.HEIGHT * 100}%`,
      width: `${w / V.WIDTH * 100}%`, height: `${h / V.HEIGHT * 100}%` });
    button.addEventListener('pointerenter', () => { this.hoverButton = id; });
    button.addEventListener('pointerleave', () => { if (this.hoverButton === id) this.hoverButton = ''; });
    button.addEventListener('focus', () => { this.hoverButton = id; });
    button.addEventListener('blur', () => { if (this.hoverButton === id) this.hoverButton = ''; });
    button.addEventListener('click', () => { sounds.click(); onClick(); });
    this.hotspots.append(button);
  }
  buildHotspots() {
    this.hotspots.replaceChildren();
    const add = this.addHotspot.bind(this);
    switch (this.screen) {
      case Screen.TITLE:
        add('new', '開始新遊戲', 205, 280, 250, 42, () => this.setScreen(Screen.PLAYERS));
        add('load', '讀取進度', 228, 338, 216, 42, () => this.open(Screen.LOAD));
        add('exit', '離開遊戲', 228, 393, 216, 44, () => { sounds.stop(); this.toast('感謝遊玩《暗棋三國志》。下回再戰！'); });
        break;
      case Screen.PLAYERS:
        for (let i = 0; i < 3; i++) add(`controller-${i}`, `${Factions[i].leader}：${this.controllers[i] === 'human' ? '玩家' : '電腦'}`,
          340, 156 + i * 42, 102, 32, () => { this.controllers[i] = this.controllers[i] === 'human' ? 'ai' : 'human'; this.saveOptions(); this.buildHotspots(); });
        add('back', '上一步', 233, 286, 79, 34, () => this.setScreen(Screen.TITLE));
        add('next', '下一步：選擇戰場', 333, 286, 79, 34, () => this.setScreen(Screen.STAGE));
        break;
      case Screen.STAGE:
        for (const map of assets.data.maps) add(`stage-${map.id}`, map.name, 223, 147 + (map.id - 1) * 28, 193, 28,
          () => { this.mapId = map.id; this.saveOptions(); });
        add('back', '上一步：三軍設定', 233, 286, 79, 34, () => this.setScreen(Screen.PLAYERS));
        add('start', '出征：開始對局', 333, 286, 79, 34, () => this.startBattle());
        break;
      case Screen.BATTLE: {
        const xs = [97, 183, 270, 356, 441, 526];
        const entries = [['load', '讀取進度', () => this.open(Screen.LOAD)], ['save', '儲存進度', () => this.open(Screen.SAVE)],
          ['sound', '音效開關', () => this.toggleSound()],
          ['music', '音樂開關', () => { const on = sounds.toggleMusic(); this.toast(on ? '背景音樂：開啟' : '背景音樂：關閉'); }],
          ['title', '回主畫面', () => this.goTitle()], ['pause', '結束遊戲／暫停選單', () => this.open(Screen.PAUSE)]];
        entries.forEach(([id, label, fn], i) => add(id, label, xs[i], 426, 76, 27, fn));
        break;
      }
      case Screen.LOAD:
      case Screen.SAVE:
        for (let i = 0; i < SaveConstants.SLOTS; i++) add(`slot-${i}`, `進度欄位 ${i + 1}`, 185, 149 + i * 25, 270, 24,
          () => { this.selectedSlot = i; });
        add('back', '返回', 233, 286, 79, 34, () => this.close());
        add('slot-confirm', this.screen === Screen.SAVE ? '儲存' : '讀取', 333, 286, 79, 34,
          () => this.screen === Screen.SAVE ? this.saveSlot() : this.loadSlot());
        break;
      case Screen.PAUSE:
        add('continue', '繼續遊戲', 224, 193, 192, 26, () => this.setScreen(Screen.BATTLE));
        add('help', '玩法與兵種', 224, 228, 192, 26, () => this.open(Screen.HELP));
        add('title', '回主畫面', 224, 263, 192, 26, () => this.goTitle());
        break;
      case Screen.HELP:
        add('rules', '對弈規則', 76, 64, 120, 28, () => { this.helpPage = 0; this.buildHotspots(); });
        add('units', '兵種走法', 203, 64, 120, 28, () => { this.helpPage = 1; this.buildHotspots(); });
        add('back', '關閉玩法說明', 480, 64, 82, 28, () => this.close());
        if (this.helpPage === 1) for (let i = 0; i < 8; i++) add(`kind-${i}`, ['主公', '軍師', '武將', '長槍兵', '刀盾兵', '騎兵', '火炮', '戰車'][i],
          76 + i % 4 * 124, 108 + Math.floor(i / 4) * 33, 116, 26, () => { this.helpKind = i; });
        break;
    }
  }
  startBattle() {
    this.saveOptions();
    this.session = new BattleSession(assets.data, this.mapId, this.controllers);
    this.animation = null; this.aiWait = V.AI_DELAY; this.clearSelection();
    this.overview = false; this.cameraTarget = null; this.hoverCell = null;
    const map = this.session.board.map;
    this.camera = { x: (map.width - V.FIELD.w) / 2, y: (map.height - V.FIELD.h) / 2 };
    this.returnScreen = Screen.BATTLE;
    this.setScreen(Screen.BATTLE); this.autoSave();
    sounds.select(assets.character(Factions[this.session.turn - 1].leaderId));
    this.toast('三軍列陣！右鍵看全景，拖曳或方向鍵移動畫面。');
  }
  autoSave() {
    if (!this.session) return;
    try { this.saves.write(SaveConstants.AUTO_SLOT, this.session.snapshot()); }
    catch { this.toast('無法自動儲存；請確認瀏覽器的儲存空間。'); }
  }
  saveSlot() {
    if (!this.session) return;
    try { this.saves.write(this.selectedSlot, this.session.snapshot()); this.close(); this.toast(`已儲存至第 ${this.selectedSlot + 1} 欄。`); }
    catch { this.toast('儲存失敗；請確認瀏覽器的儲存空間。'); }
  }
  loadSlot() {
    const saved = this.saves.readAll()[this.selectedSlot];
    if (!saved) { this.toast('此欄尚無進度。'); return; }
    try {
      this.session = BattleSession.fromSave(assets.data, saved.state);
      this.mapId = this.session.mapId; this.controllers = [...this.session.controllers];
      this.animation = null; this.clearSelection(); this.aiWait = V.AI_DELAY;
      this.overview = false; this.returnScreen = Screen.BATTLE;
      const map = this.session.board.map;
      this.camera = saved.camera && Number.isFinite(saved.camera.x) && Number.isFinite(saved.camera.y) ? saved.camera :
        { x: (map.width - V.FIELD.w) / 2, y: (map.height - V.FIELD.h) / 2 };
      this.cameraTarget = null; this.clampCamera();
      this.setScreen(this.session.outcome ? Screen.RESULT : Screen.BATTLE);
      this.toast('進度已讀取。');
    } catch { this.toast('無法讀取這份進度。'); }
  }
  resume() {
    if (this.session) { this.returnScreen = Screen.BATTLE; this.setScreen(this.session.outcome ? Screen.RESULT : Screen.BATTLE); }
    else { this.selectedSlot = SaveConstants.AUTO_SLOT; this.loadSlot(); }
  }
  goTitle() {
    if (this.session) this.autoSave();
    sounds.stop(); this.returnScreen = Screen.TITLE; this.setScreen(Screen.TITLE);
  }
  undo() {
    if (this.animation || this.screen !== Screen.BATTLE) return;
    if (!this.session?.undo()) { this.toast('還沒有可以悔棋的步數。'); return; }
    this.clearSelection(); this.hoverCell = null; this.pointer = null; this.aiWait = V.AI_DELAY;
    this.autoSave(); this.updateStatus(); this.toast('已回到上一次玩家行動前。');
  }
  toggleSound() { sounds.toggle(); this.saveOptions(); this.updateStatus(); this.toast(sounds.enabled ? '原版音效與語音已開啟。' : '音效已關閉。'); }
  clampCamera() {
    if (!this.session) return;
    const map = this.session.board.map;
    this.camera.x = Math.min(Math.max(0, this.camera.x), Math.max(0, map.width - V.FIELD.w));
    this.camera.y = Math.min(Math.max(0, this.camera.y), Math.max(0, map.height - V.FIELD.h));
  }
  focus(r, c) {
    const p = this.session.board.gridToWorld(r, c);
    this.cameraTarget = { x: p.x - V.FIELD.w / 2, y: p.y - V.FIELD.h / 2 + 35 };
  }
  fieldPoint(x, y) {
    const tr = this.renderer.transform(this);
    return { x: (x - tr.x) / tr.scale, y: (y - tr.y) / tr.scale };
  }
  inField(x, y) { const f = V.FIELD; return x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h; }
  pieceAtWorld(x, y) {
    const board = this.session.board;
    const pieces = board.pieces().map(piece => ({ piece, ...board.gridToWorld(piece.r, piece.c) }))
      .sort((a, b) => b.y - a.y || b.x - a.x);
    for (const point of pieces) {
      const piece = point.piece;
      if (piece.covered) {
        if (x > point.x - 14 && x < point.x + 17 && y > point.y - 44 && y < point.y + 2) return piece;
        continue;
      }
      const anim = assets.animation(piece.id, piece.direction, this.time + piece.phase);
      const frame = assets.character(piece.id).frames[anim.frame];
      const anchorX = frame.pivotX + frame.shadow / 2;
      const px = (anim.mirror ? point.x - x : x - point.x) + anchorX;
      const py = y - point.y + frame.h - frame.pivotY;
      if (px >= 0 && py >= 0 && px < frame.w && py < frame.h &&
          assets.opaquePixel(`char-${String(piece.id).padStart(2, '0')}`, frame.x + px, frame.y + py)) return piece;
    }
    return null;
  }
  clearSelection() {
    this.selected = null; this.validMoves = []; this.inspected = null;
  }
  getInspection() {
    if (!this.session || this.animation || this.drag?.moved) return null;
    const board = this.session.board;
    return GameRules.inspect(board, this.hoverCell) ?? GameRules.inspect(board, this.inspected) ??
      GameRules.inspect(board, this.selected);
  }
  updateHover() {
    this.hoverCell = null;
    if (!this.pointer || this.animation || this.drag?.moved || !this.inField(this.pointer.x, this.pointer.y)) return;
    const world = this.fieldPoint(this.pointer.x, this.pointer.y);
    const hit = this.pieceAtWorld(world.x, world.y);
    this.hoverCell = hit ? { r: hit.r, c: hit.c } : this.session.board.worldToGrid(world.x, world.y);
  }
  inspectAt(pos) {
    const inspection = GameRules.inspect(this.session.board, pos);
    if (!inspection) return;
    this.clearSelection(); this.inspected = pos;
    const { piece, moves } = inspection;
    const attacks = moves.filter(move => move.type !== 'move').length;
    document.getElementById('announcement').textContent = `${Factions[piece.faction - 1].name}軍 ${assets.character(piece.id).name}：可走 ${moves.length - attacks} 格，可攻擊 ${attacks} 子。`;
  }
  battleClick(x, y, inspectOnly = false) {
    if (!this.inField(x, y)) return;
    const world = this.fieldPoint(x, y);
    if (this.overview) {
      this.camera = { x: world.x - V.FIELD.w / 2, y: world.y - V.FIELD.h / 2 };
      this.clampCamera(); this.overview = false; return;
    }
    if (this.animation) return;
    let pos = this.session.board.worldToGrid(world.x, world.y);
    const hit = this.pieceAtWorld(world.x, world.y);
    if (hit && (inspectOnly || !this.validMoves.some(m => m.r === pos?.r && m.c === pos?.c))) pos = { r: hit.r, c: hit.c };
    if (!pos) { this.clearSelection(); return; }
    const board = this.session.board, piece = board.getPiece(pos.r, pos.c);
    if (inspectOnly || !this.session.humanTurn) { this.inspectAt(pos); return; }
    const move = this.validMoves.find(m => m.r === pos.r && m.c === pos.c);
    if (this.selected && board.getPiece(this.selected.r, this.selected.c)?.faction === this.session.turn && move) {
      this.perform({ ...move, fromR: this.selected.r, fromC: this.selected.c }); return;
    }
    if (piece?.covered) {
      if (this.selected) {
        this.clearSelection();
        sounds.cancel();
        return;
      }
      this.perform({ type: 'reveal', ...pos });
      return;
    }
    if (piece?.faction === this.session.turn) {
      this.inspected = null; this.selected = pos; this.validMoves = GameRules.getValidMoves(board, pos.r, pos.c);
      sounds.select(assets.character(piece.id));
      document.getElementById('announcement').textContent = `${assets.character(piece.id).name}，${this.validMoves.length}個可行位置。`;
    } else if (piece) this.inspectAt(pos);
    else this.clearSelection();
  }
  perform(action) {
    const detail = this.session.commit(action);
    if (!detail) return;
    this.clearSelection(); this.hoverCell = null; this.pointer = null;
    const duration = detail.type === 'reveal' ? V.REVEAL_TIME : V.MOVE_TIME;
    this.animation = detail.target ? new CombatAnimation(detail, this.session.board, assets.data) : { detail, elapsed: 0, duration };
    if (detail.type === 'reveal') { sounds.flip(); sounds.select(assets.character(detail.piece.id)); }
    else if (!detail.target) sounds.step();
    this.aiWait = V.AI_DELAY;
    this.updateStatus();
  }
  toggleOverview() { if (this.screen === Screen.BATTLE) { this.overview = !this.overview; this.hoverCell = null; } }
  rightClick() {
    if (this.active === false || this.screen !== Screen.BATTLE) return;
    if (!this.overview && (this.selected || this.inspected)) {
      this.clearSelection(); this.hoverCell = null; this.pointer = null;
      sounds.cancel();
    } else this.toggleOverview();
  }
  bindEvents() {
    const point = e => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * V.WIDTH / rect.width, y: (e.clientY - rect.top) * V.HEIGHT / rect.height };
    };
    this.canvas.addEventListener('pointerdown', e => {
      sounds.initAudioContext();
      if (this.active === false || e.button !== 0) return;
      if (this.screen === Screen.RESULT) { this.goTitle(); return; }
      if (this.screen !== Screen.BATTLE) return;
      const p = point(e); this.pointer = p;
      this.drag = { x: p.x, y: p.y, lastX: p.x, lastY: p.y, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', e => {
      if (this.active === false || this.screen !== Screen.BATTLE) return;
      const p = point(e); this.pointer = p;
      if (this.drag) {
        if (Math.hypot(p.x - this.drag.x, p.y - this.drag.y) > 6) this.drag.moved = true;
        if (this.drag.moved && !this.overview) {
          this.cameraTarget = null;
          this.camera.x -= p.x - this.drag.lastX; this.camera.y -= p.y - this.drag.lastY; this.clampCamera();
        }
        this.drag.lastX = p.x; this.drag.lastY = p.y;
      }
      this.updateHover();
    });
    this.canvas.addEventListener('pointerup', e => {
      if (this.drag && !this.drag.moved && this.screen === Screen.BATTLE) { const p = point(e); this.battleClick(p.x, p.y, e.shiftKey); }
      this.drag = null;
      if (e.pointerType === 'touch') { this.pointer = null; this.hoverCell = null; }
    });
    this.canvas.addEventListener('pointercancel', () => { this.drag = null; });
    this.canvas.addEventListener('pointerleave', () => { this.pointer = null; this.hoverCell = null; });
    this.canvas.addEventListener('contextmenu', e => { e.preventDefault(); this.rightClick(); });
    this.canvas.addEventListener('wheel', e => {
      if (this.active === false || this.screen !== Screen.BATTLE || this.overview) return;
      e.preventDefault(); this.cameraTarget = null;
      this.camera.x += e.deltaX; this.camera.y += e.deltaY; this.clampCamera();
    }, { passive: false });
    window.addEventListener('keydown', e => {
      if (this.active === false) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) && this.screen === Screen.BATTLE) {
        e.preventDefault(); this.keys.add(key); this.cameraTarget = null; return;
      }
      if (e.repeat) return;
      if (this.screen === Screen.RESULT) { this.goTitle(); return; }
      if (key === 'escape') { if (this.screen === Screen.BATTLE) this.open(Screen.PAUSE); else if (this.screen !== Screen.TITLE) this.close(); }
      else if (key === 'h') this.open(Screen.HELP);
      else if (key === 'f') document.getElementById('btnFullscreen').click();
      else if (this.screen === Screen.BATTLE) {
        if (key === 'm') this.toggleOverview();
        else if (key === 'g') { this.grid = !this.grid; this.saveOptions(); }
        else if (key === 'u') this.undo();
        else if (key === 's') this.open(Screen.SAVE);
        else if (key === 'l') this.open(Screen.LOAD);
      }
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.drag = null; });
    document.addEventListener('visibilitychange', () => {
      if (this.active !== false && document.hidden && this.screen === Screen.BATTLE && !this.animation) this.open(Screen.PAUSE);
    });
  }
  update(dt) {
    this.time += dt; this.toastTime = Math.max(0, this.toastTime - dt);
    if (this.active === false || this.screen !== Screen.BATTLE) return;
    if (!this.overview) {
      let dx = Number(this.keys.has('arrowright')) - Number(this.keys.has('arrowleft'));
      let dy = Number(this.keys.has('arrowdown')) - Number(this.keys.has('arrowup'));

      // 1997 authentic PC mouse edge scrolling (when pointer is near viewport borders)
      if (!this.drag?.moved && this.pointer && this.inField(this.pointer.x, this.pointer.y)) {
        const edgeMargin = 24;
        const f = V.FIELD;
        if (this.pointer.x <= f.x + edgeMargin) dx -= 1;
        else if (this.pointer.x >= f.x + f.w - edgeMargin) dx += 1;
        if (this.pointer.y <= f.y + edgeMargin) dy -= 1;
        else if (this.pointer.y >= f.y + f.h - edgeMargin) dy += 1;
      }

      this.camera.x += dx * V.PAN_SPEED * dt / 1000; this.camera.y += dy * V.PAN_SPEED * dt / 1000;
      if (this.cameraTarget) {
        const ease = 1 - Math.exp(-dt / 110);
        this.camera.x += (this.cameraTarget.x - this.camera.x) * ease;
        this.camera.y += (this.cameraTarget.y - this.camera.y) * ease;
        if (Math.hypot(this.cameraTarget.x - this.camera.x, this.cameraTarget.y - this.camera.y) < 1) this.cameraTarget = null;
      }
      this.clampCamera();
    }
    this.updateHover();
    if (this.animation) {
      const a = this.animation;
      a.elapsed += dt * this.speed;
      if (a.detail.target && !a.attackPlayed && a.elapsed >= a.impactTime) {
        sounds.attack(assets.character(a.detail.piece.id)); a.attackPlayed = true;
      }
      if (a.detail.target && !a.hurtPlayed && a.elapsed >= a.hurtSoundTime) {
        sounds.hurt(assets.character(a.detail.target.id)); a.hurtPlayed = true;
      }
      if (a.elapsed >= a.duration) {
        this.animation = null; this.autoSave();
        if (this.session.outcome) { sounds.select(assets.character(Factions[(this.session.outcome || 1) - 1]?.leaderId ?? 0)); this.setScreen(Screen.RESULT); }
      }
      return;
    }
    if (this.session.outcome) { this.setScreen(Screen.RESULT); return; }
    this.aiWait -= dt * this.speed;
    if (this.aiWait <= 0) {
      if (!GameRules.actions(this.session.board, this.session.turn).length) {
        this.clearSelection(); this.session.pass(); this.aiWait = V.AI_DELAY; this.autoSave(); this.updateStatus(); return;
      }
      if (!this.session.humanTurn) {
        const action = this.ai.decideMove(this.session.board, this.session.turn, this.session.recent);
        if (action) { this.focus(action.r, action.c); this.perform(action); }
      }
    }
  }
  render(dt) { this.update(dt); this.renderer.render(this); }
}
