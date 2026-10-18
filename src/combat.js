import { AnimationConstants as A } from './constants.js';

export function sequenceDuration(group) {
  return group?.reduce((sum, frame) => sum + frame.duration, 0) ?? 0;
}

export function eventTime(group, field) {
  let elapsed = 0;
  for (const step of group ?? []) {
    if (step[field]) return elapsed;
    elapsed += step.duration;
  }
  return null;
}

export function sequenceMotion(group, elapsed) {
  let x = 0, y = 0, z = 0;
  for (const step of group ?? []) {
    const active = Math.max(0, Math.min(elapsed, step.duration));
    const ticks = active / (A.TICK_MS * (step.motionPeriod ?? 1));
    x += (step.dx ?? 0) * ticks;
    y += (step.dy ?? 0) * ticks;
    z += (step.dz ?? 0) * ticks;
    elapsed -= step.duration;
    if (elapsed <= 0) break;
  }
  return { x, y, z };
}

export function directionFromVector(dx, dy) {
  return dx >= 0 ? (dy >= 0 ? 1 : 2) : (dy >= 0 ? 0 : 3);
}

export class CombatAnimation {
  constructor(detail, board, data) {
    this.detail = detail;
    this.elapsed = 0;
    this.from = board.gridToWorld(detail.fromR, detail.fromC);
    this.to = board.gridToWorld(detail.r, detail.c);
    const dx = this.to.x - this.from.x, dy = this.to.y - this.from.y;
    const distance = Math.hypot(dx, dy);
    this.direction = directionFromVector(dx, dy);
    this.defenderDirection = (this.direction + 2) % 4;
    this.attackGroup = data.characters[detail.piece.id].groups[A.ATTACK + this.direction];
    this.defeatGroup = data.characters[detail.target.id].groups[A.DEFEAT + this.defenderDirection];
    const approachFraction = detail.type === 'cannon' ? 0 : Math.max(0, 1 - A.MELEE_DISTANCE / distance);
    this.attackPosition = { x: this.from.x + dx * approachFraction, y: this.from.y + dy * approachFraction };
    this.approachEnd = approachFraction ? Math.min(650, Math.max(160, distance * approachFraction * 1.5)) : 0;
    const attackTime = sequenceDuration(this.attackGroup) || 350;
    this.attackEnd = this.approachEnd + attackTime;
    this.impactTime = this.approachEnd + (eventTime(this.attackGroup, 'hit') ?? attackTime / 2);
    this.hurtSoundTime = this.impactTime + (eventTime(this.defeatGroup, 'hurtSound') ?? 0);
    this.defeatEnd = this.impactTime + (sequenceDuration(this.defeatGroup) || 420);
    this.settleStart = Math.max(this.attackEnd, this.defeatEnd);
    this.duration = this.settleStart + A.SETTLE_TIME;
  }

  sample(elapsed = this.elapsed) {
    let mode = 'idle', actorTime = 0, position = this.attackPosition;
    if (elapsed < this.approachEnd) {
      const t = elapsed / this.approachEnd;
      position = { x: this.from.x + (this.attackPosition.x - this.from.x) * t,
        y: this.from.y + (this.attackPosition.y - this.from.y) * t };
      mode = 'walk'; actorTime = elapsed;
    } else if (elapsed < this.attackEnd) {
      mode = 'attack'; actorTime = elapsed - this.approachEnd;
    } else if (elapsed >= this.settleStart) {
      const t = Math.min(1, (elapsed - this.settleStart) / A.SETTLE_TIME);
      position = { x: this.attackPosition.x + (this.to.x - this.attackPosition.x) * t,
        y: this.attackPosition.y + (this.to.y - this.attackPosition.y) * t };
      mode = 'walk'; actorTime = elapsed - this.settleStart;
    }
    const hit = elapsed >= this.impactTime;
    const defenderTime = Math.max(0, elapsed - this.impactTime);
    const motion = hit ? sequenceMotion(this.defeatGroup, defenderTime) : { x: 0, y: 0, z: 0 };
    return {
      attacker: { ...position, direction: this.direction, mode, elapsed: actorTime },
      defender: { visible: elapsed < this.defeatEnd, x: this.to.x + motion.x,
        y: this.to.y - motion.y + motion.z, direction: this.defenderDirection,
        mode: hit ? 'defeat' : 'idle', elapsed: defenderTime },
    };
  }
}
