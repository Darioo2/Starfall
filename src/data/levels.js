// Definition data-driven des 6 niveaux. Chaque niveau introduit une nouveaute
// (nouvel ennemi / pattern / obstacle) et se termine par un boss unique.
//
// Les vagues sont GENEREES (buildWaves) a partir d'un pool de types propre a
// chaque monde + un nombre de vagues, pour obtenir des niveaux longs (~2.5-3 min)
// et varies, avec une escalade progressive. Le boss fait un caméo au debut puis
// revient a la fin pour le vrai combat.
//
// Types de vagues : row, vform, stream, sine, diveL, diveR, ufo, meteor, turret.
// Boss : hp de base + `phases` (seuil de vie -> patterns d'attaque + vitesse).

const ENEMY_SPRITES = {
  red: ['enemy_red1', 'enemy_red2', 'enemy_red3'],
  green: ['enemy_green1', 'enemy_green2', 'enemy_green3'],
  blue: ['enemy_blue1', 'enemy_blue2', 'enemy_blue3'],
  black: ['enemy_black1', 'enemy_black4', 'enemy_black5'],
};

// Genere une liste de vagues variees pour un monde.
// pool : types recurrents ; count : nombre de vagues ; gapMax->gapMin : l'espace
// entre vagues se resserre legerement au fil du niveau ; baseN : taille de vague.
function buildWaves(pool, count, gapMax, gapMin, baseN) {
  const waves = [];
  for (let i = 0; i < count; i++) {
    const prog = count > 1 ? i / (count - 1) : 0;
    let type;
    if (i === 0) {
      type = 'row'; // demarrage doux, sans tir dense
    } else if (i % 6 === 5) {
      type = 'meteor'; // respiration reguliere (obstacles a esquiver, peu de tirs)
    } else {
      type = pool[i % pool.length];
    }
    // Taille de vague croissante ; les meteores un peu plus nombreux
    let n = Math.round(baseN + prog * 3) + (type === 'meteor' ? 1 : 0);
    n = Math.max(2, n);
    const gap = +(gapMax - (gapMax - gapMin) * prog).toFixed(2);
    waves.push({ type, n, gap });
  }
  return waves;
}

export const LEVELS = [
  {
    id: 1,
    name: 'Ceinture d’Astéroïdes',
    subtitle: 'Zone d’entraînement — Secteur 7',
    mechanic: 'Ennemis en ligne + astéroïdes',
    bg: 'bg_black',
    planet: 'planet1',
    color: 'red',
    enemyTier: 1,
    waves: buildWaves(['row', 'stream', 'row', 'vform', 'stream'], 24, 4.4, 3.4, 3),
    boss: {
      sprite: 'boss1',
      name: 'GARDIEN LARVAIRE',
      hp: 240,
      scale: 1.0,
      phases: [
        { above: 0.5, patterns: ['aimed'], fireGap: 1.5, moveSpeed: 90 },
        { above: 0.0, patterns: ['aimed', 'spread3'], fireGap: 1.15, moveSpeed: 130 },
      ],
    },
  },
  {
    id: 2,
    name: 'Nébuleuse Azur',
    subtitle: 'Nuages de gaz ionisé',
    mechanic: 'Nouveau : chasseurs sinueux',
    bg: 'bg_blue',
    planet: 'planet2',
    color: 'blue',
    enemyTier: 2,
    waves: buildWaves(['sine', 'row', 'sine', 'stream', 'vform'], 26, 4.2, 3.2, 3),
    boss: {
      sprite: 'boss2',
      name: 'DÉVOREUR AZUR',
      hp: 380,
      scale: 1.0,
      phases: [
        { above: 0.6, patterns: ['aimed', 'spread3'], fireGap: 1.2, moveSpeed: 120 },
        { above: 0.3, patterns: ['spread5'], fireGap: 1.05, moveSpeed: 150 },
        { above: 0.0, patterns: ['spread5', 'ring'], fireGap: 0.9, moveSpeed: 170 },
      ],
    },
  },
  {
    id: 3,
    name: 'Champs Pourpres',
    subtitle: 'Frontière de l’essaim',
    mechanic: 'Nouveau : plongeurs latéraux',
    bg: 'bg_purple',
    planet: 'planet3',
    color: 'green',
    enemyTier: 3,
    waves: buildWaves(['diveL', 'sine', 'diveR', 'row', 'sine', 'vform'], 28, 4.0, 3.0, 3),
    boss: {
      sprite: 'boss3',
      name: 'SERPENT STELLAIRE',
      hp: 560,
      scale: 0.9,
      phases: [
        { above: 0.6, patterns: ['aimed', 'stream'], fireGap: 1.05, moveSpeed: 150 },
        { above: 0.3, patterns: ['spread5', 'sweep'], fireGap: 0.9, moveSpeed: 180 },
        { above: 0.0, patterns: ['ring', 'aimed'], fireGap: 0.75, moveSpeed: 200 },
      ],
    },
  },
  {
    id: 4,
    name: 'Cimetière Orbital',
    subtitle: 'Débris orbitaux',
    mechanic: 'Nouveau : OVNIs à tir en éventail',
    bg: 'bg_darkpurple',
    planet: 'planet4',
    color: 'black',
    enemyTier: 4,
    waves: buildWaves(['ufo', 'sine', 'diveL', 'row', 'ufo', 'diveR', 'vform'], 30, 3.9, 2.9, 4),
    boss: {
      sprite: 'boss4',
      name: 'IMPÉRATRICE AILÉE',
      hp: 760,
      scale: 1.0,
      phases: [
        { above: 0.7, patterns: ['spread5', 'aimed'], fireGap: 0.95, moveSpeed: 160 },
        { above: 0.35, patterns: ['ring', 'stream'], fireGap: 0.8, moveSpeed: 190 },
        { above: 0.0, patterns: ['spread7', 'ring', 'sweep'], fireGap: 0.65, moveSpeed: 220 },
      ],
    },
  },
  {
    id: 5,
    name: 'Essaim Vorace',
    subtitle: 'Ruche en approche',
    mechanic: 'Nouveau : tourelles blindées',
    bg: 'bg_black',
    planet: 'planet5',
    color: 'red',
    enemyTier: 5,
    waves: buildWaves(['turret', 'ufo', 'diveL', 'sine', 'diveR', 'ufo', 'vform'], 34, 3.7, 2.7, 4),
    boss: {
      sprite: 'boss5',
      name: 'MATRIARCHE ARACHNÉENNE',
      hp: 960,
      scale: 1.0,
      phases: [
        { above: 0.7, patterns: ['spread7', 'aimed'], fireGap: 0.85, moveSpeed: 180 },
        { above: 0.4, patterns: ['ring', 'stream', 'aimed'], fireGap: 0.7, moveSpeed: 210 },
        { above: 0.0, patterns: ['spread7', 'ring', 'sweep'], fireGap: 0.55, moveSpeed: 240 },
      ],
    },
  },
  {
    id: 6,
    name: 'Cœur de l’Empire',
    subtitle: 'Affrontement final',
    mechanic: 'Toutes les menaces réunies',
    bg: 'bg_darkpurple',
    planet: 'planet6',
    color: 'black',
    enemyTier: 6,
    waves: buildWaves(['ufo', 'turret', 'diveL', 'sine', 'diveR', 'row', 'ufo', 'vform'], 38, 3.5, 2.5, 4),
    boss: {
      sprite: 'boss6',
      name: 'SOUVERAIN DU VIDE',
      hp: 1300,
      scale: 1.05,
      phases: [
        { above: 0.75, patterns: ['spread7', 'aimed', 'stream'], fireGap: 0.75, moveSpeed: 190 },
        { above: 0.5, patterns: ['ring', 'spread7', 'sweep'], fireGap: 0.6, moveSpeed: 220 },
        { above: 0.25, patterns: ['ring', 'stream', 'aimed'], fireGap: 0.5, moveSpeed: 250 },
        { above: 0.0, patterns: ['spread7', 'ring', 'sweep', 'aimed'], fireGap: 0.42, moveSpeed: 280 },
      ],
    },
  },
];

export function enemySpriteFor(level, variant = 0) {
  const list = ENEMY_SPRITES[level.color] || ENEMY_SPRITES.red;
  return list[variant % list.length];
}

export const TOTAL_LEVELS = LEVELS.length;
