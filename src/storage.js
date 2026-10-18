import { SaveConstants } from './constants.js';
import { isValidSnapshot } from './session.js';

export class SaveStore {
  constructor(data, storage = globalThis.localStorage) { this.data = data; this.storage = storage; }
  readAll() {
    try {
      const saved = JSON.parse(this.storage.getItem(SaveConstants.KEY) || '[]');
      return Array.from({ length: SaveConstants.SLOTS + 1 }, (_, i) => {
        const slot = saved?.[i];
        return slot?.version === SaveConstants.VERSION && isValidSnapshot(this.data, slot.state) ? slot : null;
      });
    } catch { return Array(SaveConstants.SLOTS + 1).fill(null); }
  }
  write(index, state) {
    if (!Number.isInteger(index) || index < 0 || index > SaveConstants.AUTO_SLOT || !isValidSnapshot(this.data, state)) {
      throw new Error('無法儲存這份進度');
    }
    const slots = this.readAll();
    slots[index] = { version: SaveConstants.VERSION, date: new Date().toISOString(), state };
    this.storage.setItem(SaveConstants.KEY, JSON.stringify(slots));
  }
}
