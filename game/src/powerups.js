// Power-ups: lettered capsules that drift down after a kill. Catch one to
// take it; miss it and it is gone. Spread and Rapid stack their timers,
// Shield blocks one hit, Magnet pulls shards in, Bomb clears the field.
import { FIELD } from './config.js';

export const POWERUP_DEFS = {
  spread: { letter: 'S', colour: '#ffb347', label: 'SPREAD SHOT' },
  rapid: { letter: 'R', colour: '#38e1ff', label: 'RAPID FIRE' },
  shield: { letter: 'H', colour: '#7Cfc66', label: 'SHIELD' },
  magnet: { letter: 'M', colour: '#ff8fd8', label: 'MAGNET' },
  bomb: { letter: 'B', colour: '#ff3860', label: 'BOMB' },
};

export function makePowerup(type, x, y) {
  return { kind: 'powerup', type, x, y, vy: 85, radius: 15, age: 0 };
}

export function updatePowerup(powerup, dt) {
  powerup.age += dt;
  powerup.y += powerup.vy * dt;
  powerup.x += Math.sin(powerup.age * 2.4) * 22 * dt;
  return powerup.y < FIELD.height + 30;
}

/** Apply a caught power-up to the player's loadout. Returns a label for the HUD popup. */
export function applyPowerup(type, loadout) {
  const def = POWERUP_DEFS[type];
  if (type === 'spread') loadout.spreadTimer = Math.min(20, loadout.spreadTimer + 10);
  else if (type === 'rapid') loadout.rapidTimer = Math.min(20, loadout.rapidTimer + 10);
  else if (type === 'shield') loadout.shield = true;
  else if (type === 'magnet') loadout.magnetTimer = Math.min(20, loadout.magnetTimer + 12);
  else if (type === 'bomb') loadout.bombs += 1;
  return def.label;
}

export function freshLoadout() {
  return { spreadTimer: 0, rapidTimer: 0, shield: false, magnetTimer: 0, bombs: 1 };
}
