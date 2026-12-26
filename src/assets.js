const BASE = '/assets/original/';
const UI_IMAGES = ['back', 's1', 's2', 's3', 'com-b', 'com-p', 'com-c', 'stage-b',
  'stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5', 'load-b',
  'upstep', 'downstep',
  'ui-jman', 'ui-jman00', 'ui-jman01', 'ui-jman02', 'ui-jman03', 'ui-jman04', 'ui-jman05', 'ui-jman06',
  'ui-load-b', 'ui-load-w', 'ui-save-w', 'ui-yes', 'ui-no',
  'ui-object', 'ui-winner-b', 'ui-winner-r', 'ui-winner-y',
  'ui-winnerb1', 'ui-winnerb2', 'ui-winnerb3', 'ui-winnerb4',
  'ui-winnerr1', 'ui-winnerr2', 'ui-winnerr3', 'ui-winnerr4',
  'ui-winnery1', 'ui-winnery2', 'ui-winnery3', 'ui-winnery4'];

export class AssetManager {
  constructor() { this.images = new Map(); this.data = null; this.pixelMasks = new Map(); }
  async loadAll(onProgress = () => {}) {
    const response = await fetch(BASE + 'game-data.json');
    if (!response.ok) throw new Error('無法讀取遊戲資料');
    this.data = await response.json();
    const names = [...UI_IMAGES, ...this.data.maps.flatMap(m => [`map${m.id}`, `scenery-${m.id}`]),
      ...this.data.characters.map(c => `char-${String(c.id).padStart(2, '0')}`),
      ...Array.from({ length: 14 }, (_, i) => `flag-${String(i).padStart(2, '0')}`)];
    let done = 0;
    await Promise.all(names.map(name => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { this.images.set(name, img); onProgress(++done / names.length); resolve(); };
      img.onerror = () => reject(new Error(`無法載入圖片：${name}`));
      img.src = BASE + name + '.png';
    })));
  }
  image(name) { return this.images.get(name); }
  character(id) { return this.data.characters[id]; }
  opaquePixel(name, x, y) {
    const img = this.image(name);
    if (!img || x < 0 || y < 0 || x >= img.width || y >= img.height) return false;
    if (!this.pixelMasks.has(name)) {
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
      this.pixelMasks.set(name, ctx.getImageData(0, 0, img.width, img.height).data);
    }
    return this.pixelMasks.get(name)[(Math.floor(y) * img.width + Math.floor(x)) * 4 + 3] > 32;
  }
  animation(id, state, elapsed, loop = true) {
    const char = this.character(id);
    const group = char.groups[state] ?? char.groups[0];
    if (!group?.length) return { frame: char.frames.findIndex(f => f.w > 2), mirror: false };
    const total = group.reduce((n, f) => n + f.duration, 0);
    let t = loop ? ((elapsed % total) + total) % total : Math.max(0, Math.min(elapsed, total - 0.001));
    for (const step of group) { t -= step.duration; if (t < 0) return step; }
    return group[0];
  }
}
export const assets = new AssetManager();
