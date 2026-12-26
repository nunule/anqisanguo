import { assets } from './assets.js';
import { Factions, UnitKinds, ViewConstants as V, Screen, AnimationConstants as A, RangeColors } from './constants.js';

const FONT = '"PMingLiU", "Songti TC", "Noto Serif TC", serif';
export class Renderer {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.ctx.imageSmoothingEnabled = false; }
  image(name, x = 0, y = 0, w, h) {
    const img = assets.image(name);
    if (img) this.ctx.drawImage(img, Math.round(x), Math.round(y), w ?? img.width, h ?? img.height);
  }
  text(text, x, y, size = 14, color = '#ffe4a0', align = 'left') {
    const ctx = this.ctx;
    ctx.save(); ctx.font = `${size >= 20 ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.shadowColor = '#000'; ctx.shadowBlur = 2; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 1;
    ctx.fillText(text, x, y); ctx.restore();
  }
  stone(x, y, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = '#282721'; ctx.fillRect(x, y, w, h);
    for (let yy = y; yy < y + h; yy += 8) for (let xx = x; xx < x + w; xx += 8) {
      ctx.fillStyle = ((xx + yy) % 24) ? '#383830' : '#45453b'; ctx.fillRect(xx + 1, yy + 1, 6, 6);
    }
    ctx.strokeStyle = '#bbb9a0'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = '#050504'; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }
  button(label, x, y, w, h = 26, selected = false) {
    const ctx = this.ctx;
    ctx.fillStyle = selected ? '#574825' : '#292b27'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = selected ? '#ffdb69' : '#999a88'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = '#080907'; ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
    this.text(label, x + w / 2, y + h / 2, 14, selected ? '#ffeb98' : '#ddd8c3', 'center');
  }
  render(game) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, V.WIDTH, V.HEIGHT);
    ctx.imageSmoothingEnabled = false;
    if (game.session && [Screen.PAUSE, Screen.HELP, Screen.SAVE, Screen.LOAD].includes(game.screen) && game.returnScreen === Screen.BATTLE) {
      this.battle(game);
    } else this.title(game);
    if (game.screen === Screen.BATTLE) this.battle(game);
    else if (game.screen === Screen.PLAYERS) this.players(game);
    else if (game.screen === Screen.STAGE) this.stages(game);
    else if ([Screen.LOAD, Screen.SAVE].includes(game.screen)) this.slots(game);
    else if (game.screen === Screen.HELP) this.help(game);
    else if (game.screen === Screen.PAUSE) this.pause(game);
    else if (game.screen === Screen.RESULT) this.result(game);
    if (game.toastTime > 0) {
      const width = Math.min(580, Math.max(180, game.toastText.length * 14 + 28));
      ctx.fillStyle = 'rgba(15,13,9,.92)'; ctx.fillRect((640 - width) / 2, 376, width, 28);
      ctx.strokeStyle = '#a6976e'; ctx.strokeRect((640 - width) / 2 + 0.5, 376.5, width - 1, 27);
      this.text(game.toastText, 320, 390, 13, '#fff3bd', 'center');
    }
  }
  title(game) {
    this.image('back');
    if (game.screen !== Screen.TITLE) {
      this.ctx.fillStyle = 'rgba(0,0,0,.48)'; this.ctx.fillRect(0, 0, 640, 480);
      return;
    }
    const menu = { new: ['s1', 207, 282], load: ['s2', 229, 339], exit: ['s3', 230, 394] };
    const hovered = menu[game.hoverButton];
    if (hovered) this.image(...hovered);
    this.text('力藝資訊  ·  1997', 320, 464, 11, '#b6c6c9', 'center');
  }
  players(game) {
    this.image('com-b', 160, 140);
    game.controllers.forEach((controller, i) => {
      this.image(controller === 'human' ? 'com-p' : 'com-c', 345, 158 + i * 42);
      if (game.hoverButton === `controller-${i}`) {
        this.ctx.strokeStyle = '#ffe583'; this.ctx.strokeRect(342.5, 156.5 + i * 42, 99, 29);
      }
    });
    this.image('upstep', 237, 284);
    if (game.hoverButton === 'back') {
      this.ctx.strokeStyle = '#ffe583'; this.ctx.strokeRect(234.5, 283.5, 76, 39);
    }
    this.image('downstep', 337, 284);
    if (game.hoverButton === 'next') {
      this.ctx.strokeStyle = '#ffe583'; this.ctx.strokeRect(334.5, 283.5, 76, 39);
    }
    this.text('點擊各軍設定玩家或電腦', 320, 122, 14, '#f5e9b6', 'center');
    this.text('三家爭霸  ·  可同機對弈或全電腦觀戰', 320, 360, 12, '#d0c6ac', 'center');
  }
  stages(game) {
    this.image('stage-b', 160, 140);
    assets.data.maps.forEach((map, i) => {
      const y = 147 + i * 28;
      this.image(`stage-${map.id}`, 241, y, 155, 28);
      if (game.mapId === map.id) {
        this.ctx.strokeStyle = '#ffdb6a'; this.ctx.strokeRect(225.5, y + 0.5, 188, 27);
        this.text('▶', 231, y + 14, 11);
      }
    });
    this.image('upstep', 237, 284);
    if (game.hoverButton === 'back') {
      this.ctx.strokeStyle = '#ffe583'; this.ctx.strokeRect(234.5, 283.5, 76, 39);
    }
    this.image('downstep', 337, 284);
    if (game.hoverButton === 'start') {
      this.ctx.strokeStyle = '#ffe583'; this.ctx.strokeRect(334.5, 283.5, 76, 39);
    }
    this.text('選 擇 戰 場', 320, 122, 18, '#ffdc72', 'center');
    const map = assets.data.maps[game.mapId - 1];
    const count = assets.data.characters.reduce((n, c) => n + c.counts[map.id - 1], 0);
    this.text(`${map.rows} × ${map.cols} 戰場  ·  三軍共 ${count} 子`, 320, 360, 12, '#d0c6ac', 'center');
  }
  transform(game) {
    const { map } = game.session.board, field = V.FIELD;
    if (game.overview) {
      const scale = Math.min(field.w / map.width, field.h / map.height);
      return { scale, x: field.x + (field.w - map.width * scale) / 2,
        y: field.y + (field.h - map.height * scale) / 2 };
    }
    return { scale: 1, x: field.x - game.camera.x, y: field.y - game.camera.y };
  }
  battle(game) {
    const ctx = this.ctx, session = game.session, board = session.board, f = V.FIELD;
    const tr = this.transform(game);
    ctx.fillStyle = '#151b16'; ctx.fillRect(0, 0, 640, 480);
    ctx.save(); ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip();
    ctx.translate(tr.x, tr.y); ctx.scale(tr.scale, tr.scale);
    this.image(`map${session.mapId}`);
    this.scenery(game);
    const selected = game.selected;
    const inspection = game.getInspection?.();
    if (game.grid || selected) {
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) {
        if (!board.isValidCoord(r, c)) continue;
        const move = game.validMoves.find(m => m.r === r && m.c === c);
        const isSelected = selected?.r === r && selected?.c === c;
        if (!game.grid && !move && !isSelected) continue;
        const p = board.gridToWorld(r, c);
        this.diamond(p.x, p.y, isSelected ? RangeColors.selected : (move?.type === 'move' ? RangeColors.move : move ? RangeColors.attack : RangeColors.grid),
          isSelected || Boolean(move), tr.scale);
      }
    }
    if (inspection) {
      const color = Factions[inspection.piece.faction - 1].color;
      for (const cell of inspection.range) {
        const p = board.gridToWorld(cell.r, cell.c);
        this.rangeMarker(p.x, p.y, cell.type, color, tr.scale);
      }
      const p = board.gridToWorld(inspection.pos.r, inspection.pos.c);
      this.diamond(p.x, p.y, color, false, tr.scale);
    }
    if (game.hoverCell && !game.overview) {
      const p = board.gridToWorld(game.hoverCell.r, game.hoverCell.c);
      this.diamond(p.x, p.y, '#fff0b7', false);
    }
    const animation = game.animation;
    const objects = board.pieces().map(piece => {
      const pos = board.gridToWorld(piece.r, piece.c);
      return { piece, ...pos, alpha: 1, mode: 'idle' };
    });
    if (animation && animation.detail.type !== 'reveal') {
      const d = animation.detail, moving = objects.find(o => o.piece.uid === d.piece.uid);
      const from = board.gridToWorld(d.fromR, d.fromC), to = board.gridToWorld(d.r, d.c);
      if (d.target) {
        const actors = animation.sample();
        if (moving) {
          Object.assign(moving, actors.attacker);
          moving.piece = { ...moving.piece, direction: actors.attacker.direction };
        }
        if (actors.defender.visible) objects.push({ ...actors.defender, alpha: 1, depth: to.y,
          piece: { ...d.target, direction: actors.defender.direction } });
      } else if (moving) {
        const progress = Math.min(1, animation.elapsed / animation.duration);
        moving.x = from.x + (to.x - from.x) * progress;
        moving.y = from.y + (to.y - from.y) * progress;
        moving.mode = 'walk'; moving.elapsed = animation.elapsed;
      }
    }
    objects.sort((a, b) => (a.depth ?? a.y) - (b.depth ?? b.y) || a.x - b.x);
    for (const obj of objects) {
      const reveal = animation?.detail.type === 'reveal' && animation.detail.piece.uid === obj.piece.uid;
      if (reveal) { obj.alpha = Math.min(1, animation.elapsed / 180); obj.mode = 'reveal'; }
      ctx.globalAlpha = obj.alpha;
      this.piece(obj.piece, obj.x, obj.y, game.time, obj.mode, obj.elapsed ?? animation?.elapsed ?? 0, game.overview);
      if ((selected?.r === obj.piece.r && selected?.c === obj.piece.c || inspection?.piece.uid === obj.piece.uid) && !obj.piece.covered) {
        const char = assets.character(obj.piece.id);
        this.text(char.name, obj.x, obj.y + 14, 12, Factions[obj.piece.faction - 1].color, 'center');
      }
      ctx.globalAlpha = 1;
    }
    if (game.overview) {
      ctx.strokeStyle = '#fff3af'; ctx.lineWidth = 2 / tr.scale;
      ctx.strokeRect(game.camera.x, game.camera.y, f.w, f.h);
    }
    ctx.restore();
    this.image('ui-jman');
    // jman.pcx has empty button wells; jman00.pcx contains the normal captions.
    this.image('ui-jman00', 0, 411);
    const toolbarIndex = ['load', 'save', 'sound', 'music', 'title', 'pause'].indexOf(game.hoverButton);
    if (toolbarIndex >= 0) this.image(`ui-jman0${toolbarIndex + 1}`, [97, 183, 270, 356, 441, 526][toolbarIndex], 426);
    const faction = Factions[session.turn - 1];
    this.text(board.map.name, 32, 21, 13, '#f5e4b3');
    this.text(`${faction.leader}軍  ${session.humanTurn ? '玩家' : '電腦'}`, 320, 21, 14, faction.color, 'center');
    this.text(`第 ${session.moves + 1} 手`, 608, 21, 13, '#f5e4b3', 'right');
    ctx.save(); ctx.beginPath(); ctx.arc(56, 444, 24, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#151815'; ctx.fillRect(30, 418, 52, 52);
    const infoPiece = inspection?.piece ?? (selected ? board.getPiece(selected.r, selected.c) : null);
    this.piece(infoPiece && !infoPiece.covered ? infoPiece : {
      id: faction.leaderId, covered: false, direction: 3, phase: 0, faction: faction.id,
    }, 56, 482, game.time, 'idle', 0, false, 0.68);
    ctx.restore();
    if (inspection) {
      const { moves, piece } = inspection;
      const attacks = moves.filter(move => move.type !== 'move').length;
      ctx.fillStyle = 'rgba(12,15,12,.88)'; ctx.fillRect(96, 376, 510, 31);
      ctx.strokeStyle = '#5a523b'; ctx.strokeRect(96.5, 376.5, 509, 30);
      this.text(`${Factions[piece.faction - 1].name}軍 ${assets.character(piece.id).name} · ${UnitKinds[piece.kind - 1].name} · 可走 ${moves.length - attacks} 格 / 可攻擊 ${attacks} 子`,
        351, 391, 12, Factions[piece.faction - 1].color, 'center');
    } else if (game.overview) {
      ctx.fillStyle = 'rgba(12,15,12,.88)'; ctx.fillRect(96, 376, 510, 31);
      ctx.strokeStyle = '#5a523b'; ctx.strokeRect(96.5, 376.5, 509, 30);
      this.text('全景  ·  點擊定位  ·  右鍵返回', 351, 391, 12, '#fff1be', 'center');
    }
  }
  rangeMarker(x, y, type, color, scale = 1) {
    const ctx = this.ctx, blocked = type === 'blocked', attack = !blocked && type !== 'move';
    ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2 / scale;
    ctx.strokeStyle = attack ? RangeColors.attack : blocked ? RangeColors.blocked : color;
    ctx.fillStyle = ctx.strokeStyle;
    if (attack) {
      this.diamond(0, 0, RangeColors.attack, true, scale);
      ctx.beginPath(); ctx.moveTo(-5 / scale, -5 / scale); ctx.lineTo(5 / scale, 5 / scale);
      ctx.moveTo(5 / scale, -5 / scale); ctx.lineTo(-5 / scale, 5 / scale); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, (blocked ? 2 : 4) / scale, 0, Math.PI * 2);
      if (blocked) ctx.stroke(); else { ctx.fill(); ctx.strokeStyle = '#142019'; ctx.lineWidth = 1 / scale; ctx.stroke(); }
    }
    ctx.restore();
  }
  scenery(game) {
    const map = game.session.board.map, scenery = map.scenery;
    const atlas = assets.image(`scenery-${map.id}`);
    if (!scenery || !atlas) return;
    for (const instance of scenery.instances) {
      const group = scenery.groups[instance.group];
      if (!group?.length) continue;
      const total = group.reduce((n, step) => n + step.duration, 0);
      let time = (game.time + instance.x) % total, step = group[0];
      for (const frame of group) { time -= frame.duration; if (time < 0) { step = frame; break; } }
      const rect = scenery.frames[step.frame];
      this.ctx.drawImage(atlas, rect.x, rect.y, rect.w, rect.h, instance.x + step.x, instance.y - step.y, rect.w, rect.h);
    }
  }
  diamond(x, y, color, fill, scale = 1) {
    const ctx = this.ctx; ctx.save(); ctx.beginPath();
    ctx.moveTo(x, y - 24); ctx.lineTo(x + 48, y); ctx.lineTo(x, y + 24); ctx.lineTo(x - 48, y); ctx.closePath();
    if (fill) { ctx.fillStyle = color; ctx.globalAlpha = 0.24; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = color; ctx.lineWidth = (fill ? 2 : 0.65) / scale; ctx.stroke(); ctx.restore();
  }
  piece(piece, x, y, time, mode = 'idle', elapsed = 0, overview = false, scale = 1) {
    const ctx = this.ctx;
    if (piece.covered) {
      const baseFlag = Factions[piece.faction - 1]?.flag ?? [2, 6, 10][piece.uid % 3];
      const frameIdx = baseFlag + Math.floor((time + piece.phase) / 150) % 4;
      const img = assets.image(`flag-${String(frameIdx).padStart(2, '0')}`);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (img) ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height), img.width, img.height);
      return;
    }
    const char = assets.character(piece.id);
    const state = (mode === 'walk' ? A.WALK : mode === 'attack' ? A.ATTACK :
      mode === 'defeat' ? A.DEFEAT : mode === 'reveal' ? A.REVEAL : A.IDLE) + (piece.direction ?? 0);
    const anim = assets.animation(piece.id, state, mode === 'idle' ? time + piece.phase : elapsed,
      mode === 'idle' || mode === 'walk');
    const frame = char.frames[anim.frame], atlas = assets.image(`char-${String(piece.id).padStart(2, '0')}`);
    if (!frame || !atlas) return;
    const w = frame.w * scale, h = frame.h * scale;
    const anchorX = frame.pivotX + frame.shadow / 2;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    if (mode !== 'defeat') {
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 1, Math.max(7, frame.shadow / 2) * scale, 5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (!overview && mode !== 'defeat') {
      ctx.strokeStyle = Factions[piece.faction - 1].color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 1, 13 * scale, 5 * scale, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.scale(anim.mirror ? -1 : 1, anim.flipY ? -1 : 1);
    ctx.drawImage(atlas, frame.x, frame.y, frame.w, frame.h,
      -anchorX * scale, -(frame.h - frame.pivotY) * scale, w, h);
    ctx.restore();
  }
  slots(game) {
    this.image('load-b', 160, 140);
    const isSave = game.screen === Screen.SAVE;
    this.text(isSave ? '儲 存 進 度' : '讀 取 進 度', 320, 130, 18, '#ffe583', 'center');
    const slots = game.saves.readAll();
    for (let i = 0; i < 5; i++) {
      const y = 160 + i * 25, slot = slots[i];
      this.ctx.fillStyle = game.selectedSlot === i ? 'rgba(157,129,54,.6)' : 'rgba(0,0,0,.85)';
      this.ctx.fillRect(186, y - 9, 266, 22);
      this.text(String(i + 1).padStart(2, '0'), 194, y + 2, 12, '#f6d775');
      if (slot) {
        const map = assets.data.maps[slot.state.mapId - 1];
        this.text(`${map.name} · ${slot.state.moves} 手`, 224, y + 2, 11, '#e8e2cc');
        const date = new Date(slot.date);
        this.text(Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' }), 442, y + 2, 10, '#aaa894', 'right');
      } else this.text('空 白 進 度', 224, y + 2, 12, '#8c8b7c');
    }
    this.button('返回', 233, 286, 79, 32, game.hoverButton === 'back');
    this.button(isSave ? '儲存' : '讀取', 333, 286, 79, 32, game.hoverButton === 'slot-confirm');
  }
  pause(game) {
    this.ctx.fillStyle = 'rgba(0,0,0,.5)'; this.ctx.fillRect(16, 42, 608, 368);
    this.stone(190, 137, 260, 200);
    this.text('暫 停 對 弈', 320, 165, 22, '#ffe299', 'center');
    this.button('繼續遊戲', 224, 193, 192);
    this.button('玩法與兵種', 224, 228, 192);
    this.button('回主畫面', 224, 263, 192);
    this.text('Esc 返回戰場', 320, 312, 12, '#bab49d', 'center');
  }
  help(game) {
    this.ctx.fillStyle = 'rgba(0,0,0,.58)'; this.ctx.fillRect(0, 0, 640, 480);
    this.stone(55, 45, 530, 390);
    this.button('對弈規則', 76, 64, 120, 28, game.helpPage === 0);
    this.button('兵種走法', 203, 64, 120, 28, game.helpPage === 1);
    this.button('返回', 480, 64, 82, 28);
    if (game.helpPage === 0) {
      this.text('三 國 爭 霸', 320, 122, 23, '#ffdf85', 'center');
      const lines = [
        '劉備、曹操、孫權三軍輪流行動。可自由設定玩家或電腦。',
        '每手可翻開一面軍旗，或移動一枚己方明子。',
        '棋子不分大小；能走到的位置，就能擊破敵方明子。',
        '暗子須先翻開；火炮攻擊必須隔一子，不能直接吃鄰子。',
        '每個戰場都有獨立的大小和三軍配置，消滅其餘兩軍獲勝。',
      ];
      lines.forEach((line, i) => this.text(line, 80, 164 + i * 30, 13, '#e6ddbd'));
      this.ctx.strokeStyle = '#75715b'; this.ctx.beginPath(); this.ctx.moveTo(80, 311); this.ctx.lineTo(560, 311); this.ctx.stroke();
      this.text('懸停明子 看敵我範圍；Shift＋點擊 只查看，不落子', 80, 331, 13);
      this.text('左鍵 翻棋／走棋；右鍵 取消選子，再按看全景', 80, 355, 13);
      this.text('拖曳／方向鍵 移動畫面；M 全景；G 格線；U 悔棋', 80, 379, 13);
      this.text('Esc 暫停    F 全螢幕    S 儲存    L 讀取    H 玩法', 80, 403, 13);
    } else {
      const kind = UnitKinds[game.helpKind];
      for (let i = 0; i < 8; i++) this.button(UnitKinds[i].name, 76 + i % 4 * 124, 108 + Math.floor(i / 4) * 33, 116, 26, game.helpKind === i);
      this.text(kind.rule, 320, 192, 13, '#f6e5b5', 'center');
      const ox = 253, oy = 218, step = 24;
      for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) {
        const x = ox + (c + 3) * step, y = oy + (r + 3) * step;
        this.ctx.fillStyle = (r + c) % 2 ? '#484536' : '#36382d'; this.ctx.fillRect(x, y, step - 1, step - 1);
        const move = assets.data.movement[kind.id - 1].some(([dr, dc]) => dr === r && dc === c);
        if (move) { this.ctx.fillStyle = '#c1d792'; this.ctx.beginPath(); this.ctx.arc(x + 11, y + 11, 4, 0, Math.PI * 2); this.ctx.fill(); }
        if (r === 0 && c === 0) this.text('兵', x + 11, y + 11, 17, '#ffdc7b', 'center');
      }
      const char = assets.data.characters.find(c => c.kind === kind.id);
      this.piece({ id: char.id, faction: char.faction, direction: 3, phase: 0 }, 154, 334, game.time, 'idle', 0, false, 1.1);
      this.text(kind.name, 154, 358, 18, '#ffe194', 'center');
      this.text('綠點為可達位置；實際落子仍受路徑、敵我與暗子限制。', 320, 410, 12, '#bbb79f', 'center');
    }
  }
  result(game) {
    const outcome = game.session.outcome, faction = Factions.find(f => f.id === outcome);
    const winnerKey = faction?.winner ?? 'b';
    this.image(`ui-winner-${winnerKey}`);
    if (faction) {
      // 4 authentic 88x88 victory calligraphy seal stamps
      const startX = 144, y = 160;
      for (let i = 1; i <= 4; i++) {
        this.image(`ui-winner${winnerKey}${i}`, startX + (i - 1) * 88, y);
      }
    }
  }
}
