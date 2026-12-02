// The screenshot scenes behind ?shot=action|boss|title|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The action and boss scenes jump
// to their wave first (see world.skipToWave) so the shot shows the game at
// full pressure instead of its quiet opening seconds.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;
const CANDIDATES = [-160, -100, -50, 0, 50, 100, 160];

/** Danger of standing at `x` soon: nearby enemies and bullets above the skiff. */
function dangerAt(state, x, horizon) {
  const p = state.player;
  let danger = 0;
  for (const enemy of state.enemies) {
    const dx = Math.abs(enemy.x - x);
    const dy = p.y - enemy.y;
    if (dy > -20 && dy < 320 && dx < enemy.radius + 26) danger += 3 + (320 - dy) / 100;
  }
  if (state.boss) {
    const dx = Math.abs(state.boss.x - x);
    if (dx < state.boss.radius + 30) danger += 4;
  }
  for (const b of state.enemyBullets) {
    const dx = Math.abs(b.x - x);
    const timeToPlayer = b.vy > 0 ? (p.y - b.y) / b.vy : 99;
    if (timeToPlayer > 0 && timeToPlayer < horizon && dx < 34) danger += 2.5;
  }
  return danger;
}

/** The good pilot: stay out of danger, line up shots on the lowest enemy or the boss, drift toward shards. */
function autopilot(state) {
  const p = state.player;
  let aimX = null;
  let lowest = null;
  for (const enemy of state.enemies) {
    if (enemy.y < p.y && enemy.y > p.y - 520 && (!lowest || enemy.y > lowest.y)) lowest = enemy;
  }
  if (state.boss) aimX = state.boss.x;
  else if (lowest) aimX = lowest.x;
  let bestX = p.x;
  let bestScore = Infinity;
  for (const offset of CANDIDATES) {
    const x = Math.max(p.radius, Math.min(FIELD.width - p.radius, p.x + offset));
    let score = dangerAt(state, x, 0.9) * 10 + Math.abs(x - p.x) * 0.01;
    if (aimX !== null) score += Math.abs(aimX - x) * 0.03;
    let shard = null;
    for (const s of state.shards) if (!shard || s.y > shard.y) shard = s;
    if (shard) score += Math.abs(shard.x - x) * 0.008;
    if (score < bestScore) { bestScore = score; bestX = x; }
  }
  const dx = bestX - p.x;
  return { x: dx > 12 ? 1 : dx < -12 ? -1 : 0, y: 0, mouse: false };
}

/** The doomed pilot: chase shards and ignore everything else, so it dies. */
function doomedPilot(state) {
  const p = state.player;
  let shard = null;
  for (const s of state.shards) if (!shard || s.y > shard.y) shard = s;
  const target = shard ? shard.x : FIELD.width / 2;
  const dx = target - p.x;
  return { x: dx > 8 ? 1 : dx < -8 ? -1 : 0, y: 0, mouse: false };
}

function runSteps(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot(world.state), true, false);
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { x: 0, y: 0, mouse: false }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'boss') {
    world.skipToWave(5, 14800);
    // Play until the boss arrives, then fight it for a few seconds.
    for (let i = 0; i < 40 / STEP; i += 1) {
      world.step(STEP, autopilot(world.state), true, false);
      if (world.state.boss) break;
    }
    runSteps(world, 9, autopilot);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const over = runSteps(world, 600, doomedPilot);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // action: wave 9, mid-fight, multiplier high, field busy.
  world.skipToWave(9, 23150);
  runSteps(world, 10, autopilot);
  return { screen: SCREEN_PLAY, best: world.state.score };
}
