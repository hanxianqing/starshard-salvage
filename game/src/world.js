// The world: everything that happens in a run — the skiff, bullets, enemies,
// falling shards, power-ups, particles, waves and the score. The renderer
// only paints this state; the input only steers it. Fixed 1/60 s steps.
import {
  COLOURS, EXTRA_LIFE_AT, FIELD, PLAYER, POWERUP_DROP_CHANCE,
  POWERUP_TYPES, SCORING,
} from './config.js';
import { buildWaveQueue, makeBoss, makeEnemy, updateBoss, updateEnemy } from './enemies.js';
import { applyPowerup, freshLoadout, makePowerup, updatePowerup } from './powerups.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS = 8;

let nextBulletId = 1;

function circleHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius;
  return dx * dx + dy * dy < r * r;
}

export function createWorld(random) {
  const state = freshState();
  let audio = null;
  const world = {
    state,
    random,
    setAudio(a) { audio = a; },
    reset() {
      Object.assign(state, freshState());
      state.waveQueue = buildWaveQueue(1, random);
      state.waveTime = 0;
    },
    /** Jump a staged run to a later wave (screenshot scenes only): a real wave, mid-flow. */
    skipToWave(waveNumber, score) {
      state.wave = waveNumber;
      state.score = score;
      state.waveTime = 0;
      state.waveQueue = buildWaveQueue(waveNumber, random);
      state.bossWarned = false;
      state.flawless = true;
      state.chain = 24;
      state.multiplier = Math.min(SCORING.maxMultiplier, 1 + 23 * SCORING.multiplierStep);
      state.player.x = FIELD.width / 2;
      state.player.y = FIELD.height - 90;
    },
    /** Advance one fixed step. `steer` is {x, y, mouse}, `firing` a boolean. */
    step(dt, steer, firing, attract) {
      let events = 0;
      const s = state;
      s.time += dt;
      if (attract) {
        updateField(s, dt, true);
        return events;
      }
      if (s.over) return EVENT_OVER;

      // --- player ---
      const p = s.player;
      if (s.invulnerable > 0) s.invulnerable -= dt;
      if (s.loadout.spreadTimer > 0) s.loadout.spreadTimer -= dt;
      if (s.loadout.rapidTimer > 0) s.loadout.rapidTimer -= dt;
      if (s.loadout.magnetTimer > 0) s.loadout.magnetTimer -= dt;
      const speed = PLAYER.speed * (steer.mouse ? 1.15 : 1);
      p.x = Math.max(p.radius, Math.min(FIELD.width - p.radius, p.x + steer.x * speed * dt));
      p.y = Math.max(FIELD.height * 0.35, Math.min(FIELD.height - p.radius - 8, p.y + steer.y * speed * dt));
      p.tilt = steer.x * 0.35;
      p.thrust = Math.max(0, -steer.y);

      // --- fire ---
      s.fireTimer -= dt;
      const interval = PLAYER.fireInterval * (s.loadout.rapidTimer > 0 ? 0.55 : 1);
      if (firing && s.fireTimer <= 0) {
        s.fireTimer = interval;
        fireBullets(s);
        audio?.shoot();
      }

      updateField(s, dt, false);
      events |= updateWaves(s, dt);
      events |= updateCombat(s, dt);
      events |= updatePlayerHits(s, dt);
      updateParticles(s, dt);
      updatePopups(s, dt);
      if (s.dare >= SCORING.dareForBomb) {
        s.dare = 0;
        s.loadout.bombs += 1;
        addPopup(s, p.x, p.y - 40, 'DARE FULL — BOMB +1', COLOURS.danger);
      }
      return events;
    },
  };

  function freshState() {
    return {
      time: 0,
      score: 0,
      best: 0,
      lives: PLAYER.startLives,
      wave: 1,
      waveTime: 0,
      waveQueue: null,
      waveState: 'fight',
      boss: null,
      bossWarned: false,
      multiplier: 1,
      chain: 0,
      dare: 0,
      over: false,
      hitFlash: 0,
      invulnerable: 0,
      fireTimer: 0,
      flawless: true,
      extraLifeGiven: 0,
      player: { x: FIELD.width / 2, y: FIELD.height - 90, radius: PLAYER.radius, tilt: 0, thrust: 0 },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      shards: [],
      powerups: [],
      particles: [],
      popups: [],
      loadout: freshLoadout(),
      banner: null,
      bannerTime: 0,
    };
  }

  function fireBullets(s) {
    const p = s.player;
    const spread = s.loadout.spreadTimer > 0;
    const shots = spread
      ? [{ dx: 0, dy: -1 }, { dx: -0.22, dy: -0.97 }, { dx: 0.22, dy: -0.97 }]
      : [{ dx: 0, dy: -1 }];
    for (const shot of shots) {
      s.bullets.push({
        id: nextBulletId, x: p.x + shot.dx * 26, y: p.y - 16,
        vx: shot.dx * PLAYER.bulletSpeed, vy: shot.dy * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
      });
    }
  }

  function updateField(s, dt, attract) {
    // Falling starshards: the harvest. In attract mode they fall for the backdrop.
    s.shardTimer = (s.shardTimer ?? 0) - dt;
    if (s.shardTimer <= 0) {
      s.shardTimer = attract ? 0.35 : 0.9;
      s.shards.push({
        x: random.range(30, FIELD.width - 30), y: -12,
        vy: random.range(55, 110), radius: 9, phase: random.next() * Math.PI * 2, age: 0,
      });
    }
    for (let i = s.shards.length - 1; i >= 0; i -= 1) {
      const shard = s.shards[i];
      shard.age += dt;
      shard.y += shard.vy * dt;
      shard.x += Math.sin(shard.age * 2 + shard.phase) * 12 * dt;
      if (!attract && s.loadout.magnetTimer > 0) {
        const dx = s.player.x - shard.x;
        const dy = s.player.y - shard.y;
        const d = Math.hypot(dx, dy);
        if (d < 220 && d > 1) { shard.x += (dx / d) * 320 * dt; shard.y += (dy / d) * 320 * dt; }
      }
      if (shard.y > FIELD.height + 20) s.shards.splice(i, 1);
      else if (!attract && circleHit(shard, s.player)) {
        s.shards.splice(i, 1);
        addScore(s, SCORING.shard, shard.x, shard.y, 'SHARD');
        audio?.shard();
        burst(s, shard.x, shard.y, COLOURS.shard, 6);
      }
    }
    for (let i = s.powerups.length - 1; i >= 0; i -= 1) {
      const powerup = s.powerups[i];
      if (!updatePowerup(powerup, dt)) { s.powerups.splice(i, 1); continue; }
      if (!attract && circleHit(powerup, s.player)) {
        s.powerups.splice(i, 1);
        const label = applyPowerup(powerup.type, s.loadout);
        addPopup(s, s.player.x, s.player.y - 46, label, '#ffffff');
        addScore(s, 100, powerup.x, powerup.y, '');
        audio?.powerup();
        burst(s, powerup.x, powerup.y, '#ffffff', 10);
      }
    }
  }

  function updateWaves(s, dt) {
    if (s.waveState === 'done') return 0;
    s.waveTime += dt;
    const queue = s.waveQueue;
    if (queue && queue.queue.length > 0) {
      while (queue.queue.length > 0 && queue.queue[0].at <= s.waveTime) {
        const spawn = queue.queue.shift();
        s.enemies.push(makeEnemy(spawn.type, spawn.x, -30, spawn.tier, random));
      }
    }
    if (queue && queue.queue.length === 0 && s.enemies.length === 0 && !s.boss) {
      if (queue.boss && !s.bossWarned) {
        s.bossWarned = true;
        s.boss = makeBoss(queue.boss, queue.tier, random);
        s.banner = `${s.boss.name} APPROACHES`;
        s.bannerTime = 2.2;
        audio?.bossAlarm();
        return EVENT_BOSS;
      }
      if (!queue.boss) {
        return clearWave(s);
      }
    }
    return 0;
  }

  function clearWave(s) {
    const bonus = SCORING.waveClear + (s.flawless ? SCORING.flawlessWave : 0);
    addScore(s, bonus, FIELD.width / 2, FIELD.height / 2, s.flawless ? 'FLAWLESS!' : 'WAVE CLEAR');
    audio?.waveClear();
    s.wave += 1;
    s.waveTime = 0;
    s.waveQueue = buildWaveQueue(s.wave, random);
    s.bossWarned = false;
    s.flawless = true;
    s.banner = `WAVE ${s.wave}`;
    s.bannerTime = 1.6;
    return EVENT_WAVE_CLEAR;
  }

  function updateCombat(s, dt) {
    let events = 0;
    const p = s.player;
    // Player bullets move and hit.
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { s.bullets.splice(i, 1); continue; }
      let consumed = false;
      const targets = s.boss ? [...s.enemies, s.boss] : s.enemies;
      for (let j = 0; j < targets.length; j += 1) {
        const target = targets[j];
        if (target.hp > 0 && circleHit(b, target)) {
          target.hp -= 1;
          burst(s, b.x, b.y, target.colour, 3);
          if (target.hp <= 0) killTarget(s, target);
          consumed = true;
          break;
        }
      }
      if (consumed) s.bullets.splice(i, 1);
    }
    // Enemies move, shoot, and leave the field.
    for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = s.enemies[i];
      const action = updateEnemy(enemy, dt, p, random);
      if (action === 'shoot') fireAimed(s, enemy, 190);
      if (enemy.y > FIELD.height + 60 || enemy.y < -220) s.enemies.splice(i, 1);
    }
    if (s.boss) {
      const bossEvents = [];
      updateBoss(s.boss, dt, p, random, bossEvents);
      for (const event of bossEvents) {
        if (event.kind === 'radial') fireRadial(s, s.boss, event.count, event.speed);
        else if (event.kind === 'fan') fireFan(s, s.boss, event.count, event.speed, event.spread);
        else if (event.kind === 'spiral') fireSpiral(s, s.boss, event.count, event.speed);
        else if (event.kind === 'summon') {
          for (let k = 0; k < event.count; k += 1) {
            s.enemies.push(makeEnemy(event.type, random.range(80, FIELD.width - 80), s.boss.y + 30, 0, random));
          }
        }
      }
      if (s.boss.hp <= 0) {
        // The killing bullet already paid the boss score in killTarget; here
        // only the explosion and the wave clear.
        burst(s, s.boss.x, s.boss.y, COLOURS.boss, 60);
        audio?.explode(true);
        s.boss = null;
        s.waveState = 'fight';
        events |= clearWave(s);
      }
    }
    // Enemy bullets move.
    for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = s.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.age += dt;
      if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) s.enemyBullets.splice(i, 1);
    }
    return events;
  }

  function killTarget(s, target) {
    addScore(s, target.score, target.x, target.y, '');
    s.chain += 1;
    s.multiplier = Math.min(SCORING.maxMultiplier, 1 + (s.chain - 1) * SCORING.multiplierStep);
    burst(s, target.x, target.y, target.colour, target.kind === 'boss' ? 40 : 12);
    audio?.explode(target.radius > 20);
    if (target.kind === 'enemy') {
      const index = s.enemies.indexOf(target);
      if (index >= 0) s.enemies.splice(index, 1);
      if (target.type === 'splitter') {
        for (let k = -1; k <= 1; k += 1) {
          const mote = makeEnemy('mote', target.x + k * 26, target.y, 0, random);
          mote.vy = 120;
          s.enemies.push(mote);
        }
      }
      if (random.next() < POWERUP_DROP_CHANCE) {
        s.powerups.push(makePowerup(random.pick(POWERUP_TYPES), target.x, target.y));
      }
    }
  }

  function updatePlayerHits(s, dt) {
    if (s.over) return EVENT_OVER;
    const p = s.player;
    if (s.hitFlash > 0) s.hitFlash -= dt;
    if (s.invulnerable > 0) return 0;
    // Near misses: an enemy or bullet inside the graze ring but not touching pays.
    for (const enemy of s.enemies) {
      if (!enemy.grazed) {
        const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (d < SCORING.grazeRadius + enemy.radius) {
          enemy.grazed = true;
          s.dare += 1;
          addScore(s, SCORING.nearMiss, p.x, p.y - 30, 'NEAR MISS');
        }
      }
    }
    for (const b of s.enemyBullets) {
      if (!b.grazed) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < SCORING.grazeRadius) {
          b.grazed = true;
          s.dare += 1;
          addScore(s, SCORING.nearMiss, p.x, p.y - 30, 'NEAR MISS');
        }
      }
    }
    // Real hits: enemy body or enemy bullet.
    let hit = null;
    for (const enemy of s.enemies) {
      if (circleHit(enemy, p)) { hit = enemy; break; }
    }
    if (!hit) {
      for (let i = 0; i < s.enemyBullets.length; i += 1) {
        if (circleHit(s.enemyBullets[i], p)) { hit = s.enemyBullets[i]; s.enemyBullets.splice(i, 1); break; }
      }
    }
    if (s.boss && circleHit(s.boss, p)) hit = s.boss;
    if (!hit) return 0;
    if (s.loadout.shield) {
      s.loadout.shield = false;
      s.invulnerable = PLAYER.invulnerableSeconds;
      addPopup(s, p.x, p.y - 40, 'SHIELD DOWN', COLOURS.splitter);
      burst(s, p.x, p.y, COLOURS.splitter, 20);
      audio?.hit();
      return EVENT_HIT;
    }
    s.lives -= 1;
    s.flawless = false;
    s.chain = 0;
    s.multiplier = 1;
    s.dare = 0;
    s.hitFlash = 0.5;
    s.invulnerable = PLAYER.invulnerableSeconds;
    burst(s, p.x, p.y, COLOURS.player, 30);
    audio?.hit();
    if (hit.kind === 'enemy') {
      const index = s.enemies.indexOf(hit);
      if (index >= 0) s.enemies.splice(index, 1);
    }
    if (s.lives <= 0) {
      s.over = true;
      audio?.gameOver();
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function fireAimed(s, from, speed) {
    const dx = s.player.x - from.x;
    const dy = s.player.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    s.enemyBullets.push({ x: from.x, y: from.y + from.radius, vx: (dx / len) * speed, vy: (dy / len) * speed, radius: 6, age: 0, grazed: false });
  }

  function fireRadial(s, from, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + s.boss.phase;
      s.enemyBullets.push({ x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: 6, age: 0, grazed: false });
    }
  }

  function fireFan(s, from, count, speed, spread) {
    const base = Math.atan2(s.player.y - from.y, s.player.x - from.x);
    for (let i = 0; i < count; i += 1) {
      const angle = base + (i - (count - 1) / 2) * (spread / count);
      s.enemyBullets.push({ x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: 6, age: 0, grazed: false });
    }
  }

  function fireSpiral(s, from, count, speed) {
    const offset = s.boss.age * 1.3;
    for (let i = 0; i < count; i += 1) {
      const angle = offset + (i / count) * Math.PI * 2;
      s.enemyBullets.push({ x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: 6, age: 0, grazed: false });
    }
  }

  function addScore(s, base, x, y, label) {
    const gained = Math.round(base * s.multiplier);
    s.score += gained;
    if (label) addPopup(s, x, y, `+${gained} ${label}`, '#ffffff');
    while (s.extraLifeGiven < EXTRA_LIFE_AT.length && s.score >= EXTRA_LIFE_AT[s.extraLifeGiven]) {
      s.extraLifeGiven += 1;
      s.lives += 1;
      addPopup(s, s.player.x, s.player.y - 60, 'EXTRA LIFE!', COLOURS.shard);
    }
  }

  function addPopup(s, x, y, text, colour) {
    s.popups.push({ x, y, text, colour, age: 0 });
  }

  function burst(s, x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const speed = random.range(40, 260);
      s.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: random.range(0.3, 0.8), colour, size: random.range(2, 5) });
    }
  }

  function updateParticles(s, dt) {
    for (let i = s.particles.length - 1; i >= 0; i -= 1) {
      const pt = s.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
      if (pt.age >= pt.life) s.particles.splice(i, 1);
    }
  }

  function updatePopups(s, dt) {
    for (let i = s.popups.length - 1; i >= 0; i -= 1) {
      const popup = s.popups[i];
      popup.age += dt;
      popup.y -= 34 * dt;
      if (popup.age > 1.1) s.popups.splice(i, 1);
    }
    if (s.bannerTime > 0) s.bannerTime -= dt;
  }

  return world;
}
