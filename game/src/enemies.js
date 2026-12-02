// Enemies: five behaviours, each with its own shape, speed and counter, plus
// three bosses. A wave is a queue of squads; the world asks for the next
// squad when the field is quiet enough, so pressure rises and falls in
// readable beats instead of a constant trickle.
import { ENEMY_TYPES, FIELD, WAVES, BOSSES } from './config.js';

let nextId = 1;

export function makeEnemy(type, x, y, tier, random) {
  const def = ENEMY_TYPES[type];
  const hpScale = 1 + tier * 0.15;
  return {
    id: nextId,
    kind: 'enemy',
    type,
    x,
    y,
    vx: 0,
    vy: def.speed * (0.9 + random.next() * 0.2),
    hp: Math.max(1, Math.round(def.hp * hpScale)),
    maxHp: Math.max(1, Math.round(def.hp * hpScale)),
    radius: def.radius,
    score: def.score,
    colour: def.colour,
    phase: random.next() * Math.PI * 2,
    age: 0,
    // Darters hover, lock on, then dive. Weavers sway. Splitters are slow.
    state: 'enter',
    stateTime: 0,
    diveX: 0,
    diveY: 0,
    shootTimer: random.range(1.2, 2.4),
    grazed: false,
  };
}

export function makeBoss(key, tier, random) {
  const def = BOSSES[key];
  return {
    id: nextId,
    kind: 'boss',
    type: key,
    name: def.name,
    x: FIELD.width / 2,
    y: -def.radius - 20,
    vx: 0,
    vy: 40,
    hp: Math.round(def.hp * (1 + tier * 0.2)),
    maxHp: Math.round(def.hp * (1 + tier * 0.2)),
    radius: def.radius,
    score: def.score,
    colour: '#ff2e63',
    phase: 0,
    age: 0,
    state: 'enter',
    stateTime: 0,
    shootTimer: 2.0,
    attack: 0,
    grazed: false,
  };
}

/** The spawn queue for a wave number (1-based). After wave 12 the table loops harder. */
export function buildWaveQueue(waveNumber, random) {
  const tier = Math.floor((waveNumber - 1) / WAVES.length);
  const def = WAVES[(waveNumber - 1) % WAVES.length];
  const queue = [];
  let time = 0.5;
  for (const [type, count, gap] of def.squads) {
    for (let i = 0; i < count; i += 1) {
      queue.push({ at: time, type, x: random.range(50, FIELD.width - 50), tier });
      time += gap * (1 - Math.min(0.35, tier * 0.05));
    }
    time += 1.2;
  }
  return { queue, boss: def.boss, tier };
}

/** Steer one enemy for a step. Returns 'shoot' when a bulwark fires. */
export function updateEnemy(enemy, dt, player, random) {
  enemy.age += dt;
  enemy.stateTime += dt;
  switch (enemy.type) {
    case 'mote':
      enemy.y += enemy.vy * dt;
      enemy.x += Math.sin(enemy.age * 1.6 + enemy.phase) * 26 * dt;
      break;
    case 'dart':
      if (enemy.state === 'enter') {
        enemy.y += enemy.vy * dt;
        if (enemy.y > 130 || enemy.stateTime > 2.2) {
          enemy.state = 'aim';
          enemy.stateTime = 0;
          enemy.vy = 0;
        }
      } else if (enemy.state === 'aim') {
        enemy.x += Math.sin(enemy.age * 3 + enemy.phase) * 18 * dt;
        if (enemy.stateTime > 0.55) {
          enemy.state = 'dive';
          enemy.stateTime = 0;
          const dx = player.x - enemy.x;
          const dy = player.y - enemy.y;
          const len = Math.hypot(dx, dy) || 1;
          enemy.diveX = (dx / len) * 330;
          enemy.diveY = (dy / len) * 330;
        }
      } else {
        enemy.x += enemy.diveX * dt;
        enemy.y += enemy.diveY * dt;
      }
      break;
    case 'weaver':
      enemy.y += enemy.vy * dt;
      enemy.x += Math.sin(enemy.age * 3.2 + enemy.phase) * 95 * dt;
      break;
    case 'splitter':
      enemy.y += enemy.vy * dt;
      enemy.x += Math.sin(enemy.age * 1.1 + enemy.phase) * 14 * dt;
      break;
    case 'bulwark': {
      enemy.y += enemy.vy * dt;
      if (enemy.y > 150) enemy.vy = 12;
      enemy.shootTimer -= dt;
      if (enemy.shootTimer <= 0 && enemy.y > 40 && enemy.y < FIELD.height * 0.6) {
        enemy.shootTimer = random.range(1.8, 2.6);
        return 'shoot';
      }
      break;
    }
    default:
      enemy.y += enemy.vy * dt;
  }
  return null;
}

/** Boss brains: each boss cycles attacks — radial bursts, aimed fans, summons. */
export function updateBoss(boss, dt, player, random, events) {
  boss.age += dt;
  boss.stateTime += dt;
  if (boss.state === 'enter') {
    boss.y += boss.vy * dt;
    if (boss.y >= 130) { boss.state = 'fight'; boss.stateTime = 0; boss.vy = 0; }
    return;
  }
  // Drift side to side, faster as it gets hurt.
  const hurt = 1 - boss.hp / boss.maxHp;
  boss.x += Math.sin(boss.age * (0.7 + hurt)) * (46 + hurt * 40) * dt;
  boss.x = Math.max(boss.radius, Math.min(FIELD.width - boss.radius, boss.x));
  boss.shootTimer -= dt;
  if (boss.shootTimer > 0) return;
  boss.attack = (boss.attack + 1) % 3;
  if (boss.type === 'gorgeMaw') {
    boss.shootTimer = boss.attack === 2 ? 3.2 : 1.7;
    if (boss.attack === 2) events.push({ kind: 'summon', count: 3, type: 'mote' });
    else events.push({ kind: 'radial', count: 10 + Math.floor(hurt * 6), speed: 150 });
  } else if (boss.type === 'twinMaw') {
    boss.shootTimer = boss.attack === 2 ? 3.0 : 1.4;
    if (boss.attack === 2) events.push({ kind: 'summon', count: 2, type: 'dart' });
    else events.push({ kind: 'fan', count: 5, speed: 210, spread: 0.9 });
  } else {
    boss.shootTimer = boss.attack === 2 ? 3.4 : 1.5;
    if (boss.attack === 2) events.push({ kind: 'summon', count: 2, type: 'splitter' });
    else events.push({ kind: 'spiral', count: 12, speed: 170 });
  }
}
