// The renderer: one canvas, flat vector sprites with glow, a starfield and two
// nebulae for depth. The HUD is the arcade contract — score across the top,
// lives counted in the top-left corner, wave top-right — and the game-over
// screen shows the final score big. Nothing here changes game state.
import { COLOURS, FIELD } from './config.js';
import { POWERUP_DEFS } from './powerups.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  // A fixed starfield, so the backdrop never shimmers between frames.
  const stars = [];
  let seed = 1337;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 130; i += 1) {
    stars.push({ x: rand() * FIELD.width, y: rand() * FIELD.height, r: rand() * 1.6 + 0.4, tw: rand() * TAU });
  }

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, COLOURS.fieldTop);
    grad.addColorStop(1, COLOURS.fieldBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = COLOURS.nebulaA;
    ctx.beginPath();
    ctx.ellipse(220, 180, 260, 130, 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COLOURS.nebulaB;
    ctx.beginPath();
    ctx.ellipse(760, 520, 300, 150, -0.4, 0, TAU);
    ctx.fill();
    for (const star of stars) {
      const alpha = 0.35 + 0.35 * Math.sin(time * 1.5 + star.tw);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, tilt, thrust, invulnerable, time, mini) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    if (mini) ctx.scale(0.62, 0.62);
    if (invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // Engine flame (full-size ships only; the lives icons have none).
    if (!mini) {
      const flame = 14 + thrust * 14 + Math.sin(time * 30) * 3;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(-6, 14);
      ctx.lineTo(0, 14 + flame);
      ctx.lineTo(6, 14);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept dart with a cyan canopy.
    ctx.shadowColor = COLOURS.player;
    ctx.shadowBlur = 16;
    ctx.fillStyle = COLOURS.player;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a2e3d';
    ctx.beginPath();
    ctx.ellipse(0, -4, 4.5, 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy, time) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.shadowColor = enemy.colour;
    ctx.shadowBlur = 12;
    ctx.fillStyle = enemy.colour;
    ctx.strokeStyle = enemy.colour;
    ctx.lineWidth = 2;
    const r = enemy.radius;
    if (enemy.type === 'mote') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLOURS.shardCore;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, TAU);
      ctx.fill();
    } else if (enemy.type === 'dart') {
      ctx.rotate(Math.atan2(1, 0) + Math.sin(time * 6 + enemy.phase) * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, r + 4);
      ctx.lineTo(r, -r * 0.6);
      ctx.lineTo(0, -r * 0.2);
      ctx.lineTo(-r, -r * 0.6);
      ctx.closePath();
      ctx.fill();
    } else if (enemy.type === 'weaver') {
      ctx.rotate(Math.sin(time * 3 + enemy.phase) * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#062a33';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, TAU);
      ctx.fill();
    } else if (enemy.type === 'splitter') {
      ctx.rotate(time * 0.8 + enemy.phase);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#0a2e12';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, 0);
      ctx.lineTo(r * 0.5, 0);
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(0, r * 0.5);
      ctx.stroke();
    } else if (enemy.type === 'bulwark') {
      ctx.rotate(Math.sin(time * 1.2 + enemy.phase) * 0.12);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1d0b38';
      ctx.fillRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
      ctx.fillStyle = enemy.colour;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(enemy.x - r, enemy.y - r - 10, r * 2, 3);
      ctx.fillStyle = enemy.colour;
      ctx.fillRect(enemy.x - r, enemy.y - r - 10, r * 2 * (enemy.hp / enemy.maxHp), 3);
    }
  }

  function drawBoss(boss, time) {
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.shadowColor = COLOURS.boss;
    ctx.shadowBlur = 26;
    ctx.fillStyle = COLOURS.boss;
    const r = boss.radius;
    const pulse = 1 + Math.sin(time * 4) * 0.05;
    ctx.scale(pulse, pulse);
    // A spiked maw: a ring of teeth around a dark core.
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + time * 0.25;
      const outer = i % 2 === 0 ? r : r * 0.78;
      const x = Math.cos(a) * outer;
      const y = Math.sin(a) * outer;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2b0213';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    const eye = Math.sin(time * 2) * 0.4;
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.08 + eye * 6, r * 0.12, 0, TAU);
    ctx.arc(r * 0.2, -r * 0.08 - eye * 6, r * 0.12, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Boss bar under the top HUD.
    const barW = 420;
    const barX = (FIELD.width - barW) / 2;
    const barY = 64;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX - 6, barY - 6, barW + 12, 30);
    ctx.fillStyle = '#3d0a1e';
    ctx.fillRect(barX, barY, barW, 10);
    ctx.fillStyle = COLOURS.boss;
    ctx.fillRect(barX, barY, barW * (boss.hp / boss.maxHp), 10);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(boss.name, FIELD.width / 2, barY + 24);
  }

  function drawHud(state, best) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Lives, counted as little ships in the top-left corner.
    for (let i = 0; i < state.lives; i += 1) {
      drawShip(28 + i * 30, 22, 0, 0, 0, 0, true);
    }
    ctx.fillStyle = COLOURS.dimText;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('LIVES', 20, 52);
    // Score across the top, centred and biggest, on a dark plate so it stays
    // readable whatever flies behind it.
    ctx.fillStyle = 'rgba(5, 3, 18, 0.55)';
    ctx.fillRect(FIELD.width / 2 - 120, 4, 240, 56);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 36);
    ctx.fillStyle = COLOURS.dimText;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width / 2, 54);
    // Wave number, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 20, 34);
    ctx.fillStyle = COLOURS.dimText;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`x${state.multiplier.toFixed(2)} MULT`, FIELD.width - 20, 54);
    // Dare meter: near misses filling toward a free bomb.
    const dareW = 120;
    const dareX = FIELD.width - 20 - dareW;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(dareX, 62, dareW, 6);
    ctx.fillStyle = COLOURS.danger;
    ctx.fillRect(dareX, 62, dareW * (state.dare / 12), 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLOURS.dimText;
    ctx.font = 'bold 11px monospace';
    ctx.fillText('DARE', dareX - 6, 69);
    // Active loadout, bottom-left.
    ctx.textAlign = 'left';
    const loadout = state.loadout;
    const bits = [];
    if (loadout.spreadTimer > 0) bits.push(`SPREAD ${Math.ceil(loadout.spreadTimer)}`);
    if (loadout.rapidTimer > 0) bits.push(`RAPID ${Math.ceil(loadout.rapidTimer)}`);
    if (loadout.magnetTimer > 0) bits.push(`MAGNET ${Math.ceil(loadout.magnetTimer)}`);
    if (loadout.shield) bits.push('SHIELD');
    if (loadout.bombs > 0) bits.push(`BOMB x${loadout.bombs}`);
    if (bits.length > 0) {
      ctx.fillStyle = COLOURS.dimText;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(bits.join('   '), 20, FIELD.height - 16);
    }
  }

  function drawWorld(state) {
    const time = state.time;
    for (const shard of state.shards) {
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(Math.sin(shard.age * 3 + shard.phase) * 0.4);
      ctx.shadowColor = COLOURS.shard;
      ctx.shadowBlur = 10;
      ctx.fillStyle = COLOURS.shard;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLOURS.shardCore;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const powerup of state.powerups) {
      const def = POWERUP_DEFS[powerup.type];
      ctx.save();
      ctx.translate(powerup.x, powerup.y);
      ctx.shadowColor = def.colour;
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(10, 10, 30, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, powerup.radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = def.colour;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = def.colour;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.letter, 0, 1);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }
    for (const enemy of state.enemies) drawEnemy(enemy, time);
    if (state.boss) drawBoss(state.boss, time);
    for (const b of state.bullets) {
      ctx.fillStyle = COLOURS.bullet;
      ctx.shadowColor = COLOURS.bullet;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (const b of state.enemyBullets) {
      ctx.fillStyle = COLOURS.enemyBullet;
      ctx.shadowColor = COLOURS.enemyBullet;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    const p = state.player;
    drawShip(p.x, p.y, p.tilt, p.thrust, state.invulnerable, time);
    for (const pt of state.particles) {
      ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.colour;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const popup of state.popups) {
      ctx.globalAlpha = 1 - popup.age / 1.1;
      ctx.fillStyle = popup.colour;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
    if (state.bannerTime > 0 && state.banner) {
      ctx.globalAlpha = Math.min(1, state.bannerTime);
      ctx.fillStyle = COLOURS.text;
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner, FIELD.width / 2, 150);
      ctx.globalAlpha = 1;
    }
    if (state.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 40, 70, ${state.hitFlash * 0.35})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function panel(title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 3, 18, 0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px monospace';
    ctx.fillText(title, FIELD.width / 2, 220);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '20px monospace';
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 280 + i * 34));
  }

  return {
    draw(state, screen, best) {
      drawBackground(state.time);
      if (screen === SCREEN_TITLE) {
        drawWorld(state);
        panel('STARSHARD SALVAGE', [
          'Shoot the void things. Catch the falling shards.',
          'Graze danger to fill DARE — a full meter earns a bomb.',
          '',
          'ARROWS / WASD or MOUSE to fly   •   SPACE / CLICK to fire',
          'P pause   •   R instant restart   •   M mute',
          '',
          'PRESS SPACE OR CLICK TO LAUNCH',
        ], COLOURS.shard);
        if (best > 0) {
          ctx.fillStyle = COLOURS.dimText;
          ctx.font = 'bold 16px monospace';
          ctx.fillText(`BEST ${best}`, FIELD.width / 2, 560);
        }
      } else if (screen === SCREEN_PLAY) {
        drawWorld(state);
        drawHud(state, best);
      } else if (screen === SCREEN_PAUSED) {
        drawWorld(state);
        drawHud(state, best);
        panel('PAUSED', ['Press P or Space to keep flying.', 'R restarts the run instantly.'], COLOURS.player);
      } else if (screen === SCREEN_OVER) {
        drawWorld(state);
        drawHud(state, best);
        panel('GAME OVER', [
          `FINAL SCORE  ${state.score}`,
          `BEST  ${Math.max(best, state.score)}`,
          `WAVE REACHED  ${state.wave}`,
          '',
          'PRESS SPACE OR CLICK TO FLY AGAIN',
        ], COLOURS.danger);
      }
    },
  };
}
