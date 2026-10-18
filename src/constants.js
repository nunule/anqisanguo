export const Screen = Object.freeze({ TITLE: 'title', PLAYERS: 'players', STAGE: 'stage',
  BATTLE: 'battle', LOAD: 'load', SAVE: 'save', HELP: 'help', PAUSE: 'pause', RESULT: 'result' });

export class ViewConstants {
  static WIDTH = 640;
  static HEIGHT = 480;
  static FIELD = Object.freeze({ x: 16, y: 42, w: 608, h: 368 });
  static STEP_X = 52;
  static STEP_Y = 26;
  static PAN_SPEED = 340;
  static AI_DELAY = 650;
  static MOVE_TIME = 340;
  static REVEAL_TIME = 350;
}

export const Factions = Object.freeze([
  { id: 1, name: '蜀', leader: '劉備', color: '#65c9fa', leaderId: 0, flag: 2, winner: 'b' },
  { id: 2, name: '魏', leader: '曹操', color: '#ff7656', leaderId: 6, flag: 6, winner: 'r' },
  { id: 3, name: '吳', leader: '孫權', color: '#f6db64', leaderId: 12, flag: 10, winner: 'y' },
]);

export const UnitKinds = Object.freeze([
  { id: 1, name: '主公', value: 1100, rule: '縱橫一至三格，路徑不可有子。' },
  { id: 2, name: '軍師', value: 800, rule: '周圍八個方向各走一格。' },
  { id: 3, name: '武將', value: 1700, rule: '縱橫最多三格；也可斜走一格或走日字。' },
  { id: 4, name: '長槍兵', value: 800, rule: '縱橫一至兩格，路徑不可有子。' },
  { id: 5, name: '刀盾兵', value: 200, rule: '縱橫各走一格。' },
  { id: 6, name: '騎兵', value: 1100, rule: '縱橫一至兩格，或斜走一格。' },
  { id: 7, name: '火炮', value: 800, rule: '縱橫移動；攻擊時必須隔一枚棋子。' },
  { id: 8, name: '戰車', value: 1500, rule: '縱橫不限格數，路徑不可有子。' },
  { id: 9, name: '呂布', value: 3000, rule: '特殊武將，移動範圍依原版資料。' },
]);

export class SaveConstants {
  static VERSION = 2;
  static KEY = 'chess3.restoration.saves.v2';
  static OPTIONS_KEY = 'chess3.restoration.options.v2';
  static SLOTS = 5;
  static AUTO_SLOT = 5;
  static MAX_HISTORY = 60;
}

export class AnimationConstants {
  static TICK_MS = 70;
  static IDLE = 0;
  static WALK = 4;
  static ATTACK = 12;
  static DEFEAT = 16;
  static REVEAL = 20;
  static MELEE_DISTANCE = 72;
  static SETTLE_TIME = 280;
}

export const RangeColors = Object.freeze({
  selected: '#ffe489', move: '#b9fa9a', attack: '#ff7656', blocked: '#b4b4ae', grid: '#f3e8c2',
});
