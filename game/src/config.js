// STARSHARD SALVAGE — tuning constants, colours and the wave table.
// One rule in ten seconds: shoot the void things, catch the falling shards.
// Everything that makes the game harder or richer to score lives here, so a
// balance pass touches this file and nothing else.
export const FIELD = { width: 960, height: 720 };
export const STEP = 1 / 60;
export const PLAYER = {
  radius: 14,
  speed: 340,
  fireInterval: 0.16,
  bulletSpeed: 640,
  bulletRadius: 4,
  startLives: 3,
  invulnerableSeconds: 2.0,
};
export const BEST_KEY = 'starshard-salvage-best';
export const EXTRA_LIFE_AT = [20000, 50000, 100000];

// Colours: a near-black indigo field, warm amber shards to catch, and a hot
// magenta/cyan enemy palette so the nearest threat is always the brightest
// thing on screen.
export const COLOURS = {
  fieldTop: '#0a0620',
  fieldBottom: '#160a2e',
  nebulaA: 'rgba(88, 40, 160, 0.20)',
  nebulaB: 'rgba(20, 120, 140, 0.16)',
  shard: '#ffc23d',
  shardCore: '#fff3c4',
  player: '#7df9ff',
  playerGlow: 'rgba(125, 249, 255, 0.35)',
  bullet: '#b8fff1',
  enemyBullet: '#ff5d8f',
  mote: '#ffb347',
  dart: '#ff4fd8',
  weaver: '#38e1ff',
  splitter: '#7Cfc66',
  bulwark: '#b78cff',
  boss: '#ff2e63',
  text: '#f4f1ff',
  dimText: '#9d94c7',
  danger: '#ff3860',
};

// One enemy type per behaviour. hp, speed and score are the base; waves scale them.
export const ENEMY_TYPES = {
  mote:     { hp: 1, speed: 70,  score: 50,  radius: 13, colour: COLOURS.mote },
  dart:     { hp: 1, speed: 150, score: 100, radius: 12, colour: COLOURS.dart },
  weaver:   { hp: 2, speed: 95,  score: 150, radius: 14, colour: COLOURS.weaver },
  splitter: { hp: 3, speed: 55,  score: 200, radius: 17, colour: COLOURS.splitter },
  bulwark:  { hp: 6, speed: 38,  score: 300, radius: 22, colour: COLOURS.bulwark },
};

// Scoring: kills pay base x multiplier. The multiplier climbs 0.25 per kill
// (to x5) and resets when you are hit — so staying alive is the economy.
// A near miss (an enemy or bullet passing within GRAZE_RADIUS of the skiff)
// pays +25 x multiplier and feeds the Dare meter; a full Dare meter is a bomb.
export const SCORING = {
  shard: 25,
  nearMiss: 25,
  maxMultiplier: 5,
  multiplierStep: 0.25,
  grazeRadius: 46,
  dareForBomb: 12,
  waveClear: 250,
  flawlessWave: 500,
  bossKill: 2000,
};

// Waves 1-12 are hand-shaped; after 12 the table loops with +1 difficulty tier.
// Each entry lists the squads that march in, in order, as [type, count, gapSeconds].
// Boss waves (5, 10, 12) end with a boss instead of a clear bonus.
export const WAVES = [
  { squads: [['mote', 8, 0.9]], boss: null },
  { squads: [['mote', 10, 0.7], ['dart', 4, 1.1]], boss: null },
  { squads: [['mote', 8, 0.6], ['weaver', 5, 1.0], ['dart', 5, 0.8]], boss: null },
  { squads: [['weaver', 6, 0.9], ['splitter', 3, 1.4], ['mote', 10, 0.5]], boss: null },
  { squads: [['mote', 10, 0.5], ['dart', 6, 0.7]], boss: 'gorgeMaw' },
  { squads: [['bulwark', 3, 1.6], ['weaver', 7, 0.8], ['dart', 6, 0.6]], boss: null },
  { squads: [['splitter', 5, 1.2], ['bulwark', 3, 1.5], ['mote', 12, 0.4]], boss: null },
  { squads: [['dart', 10, 0.5], ['weaver', 8, 0.7], ['bulwark', 4, 1.3]], boss: null },
  { squads: [['splitter', 6, 1.0], ['weaver', 8, 0.6], ['dart', 8, 0.5]], boss: null },
  { squads: [['bulwark', 5, 1.2], ['mote', 14, 0.35]], boss: 'twinMaw' },
  { squads: [['weaver', 10, 0.6], ['splitter', 6, 0.9], ['bulwark', 5, 1.1], ['dart', 10, 0.45]], boss: null },
  { squads: [['mote', 16, 0.3], ['dart', 12, 0.4], ['weaver', 10, 0.5]], boss: 'hollowStar' },
];

export const BOSSES = {
  gorgeMaw: { name: 'GORGE MAW', hp: 90, radius: 58, score: SCORING.bossKill },
  twinMaw: { name: 'TWIN MAW', hp: 140, radius: 52, score: SCORING.bossKill * 2 },
  hollowStar: { name: 'THE HOLLOW STAR', hp: 220, radius: 64, score: SCORING.bossKill * 3 },
};

// Power-up drop chances per kill, and what each one does (see powerups.js).
export const POWERUP_DROP_CHANCE = 0.09;
export const POWERUP_TYPES = ['spread', 'rapid', 'shield', 'magnet', 'bomb'];
