import Phaser from 'phaser';
import { COLORS, CSS, FONTS, W, H } from '../utils/Ui.js';

const BASE = 'game/assets/';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // Barre de chargement
    const barW = 420;
    const bx = W / 2 - barW / 2;
    const by = H / 2 + 40;
    this.add
      .text(W / 2, H / 2 - 30, 'STARFALL', {
        fontFamily: FONTS.title,
        fontSize: '52px',
        fontStyle: '800',
        color: CSS.accent,
      })
      .setOrigin(0.5);
    this.add
      .text(W / 2, H / 2 + 12, 'Chargement…', {
        fontFamily: FONTS.body,
        fontSize: '16px',
        color: CSS.muted,
      })
      .setOrigin(0.5);
    const barBg = this.add.graphics();
    barBg.fillStyle(0xffffff, 0.06);
    barBg.fillRoundedRect(bx, by, barW, 10, 5);
    const bar = this.add.graphics();
    this.load.on('progress', (p) => {
      bar.clear();
      bar.fillStyle(COLORS.accent, 1);
      bar.fillRoundedRect(bx, by, Math.max(10, barW * p), 10, 5);
    });

    this.load.path = BASE;

    // Vaisseau joueur + degats
    this.load.image('player', 'sprites/player.png');
    this.load.image('player_dmg1', 'sprites/player_dmg1.png');
    this.load.image('player_dmg2', 'sprites/player_dmg2.png');
    this.load.image('player_dmg3', 'sprites/player_dmg3.png');

    // Ennemis
    ['red', 'green', 'blue', 'black'].forEach((c) => {
      const idx = c === 'black' ? [1, 4, 5] : [1, 2, 3];
      idx.forEach((i) => this.load.image(`enemy_${c}${i}`, `sprites/enemy_${c}${i}.png`));
    });
    this.load.image('ufo_red', 'sprites/ufo_red.png');
    this.load.image('ufo_yellow', 'sprites/ufo_yellow.png');

    // Lasers
    this.load.image('laser_player', 'sprites/laser_player.png');
    this.load.image('laser_player2', 'sprites/laser_player2.png');
    this.load.image('laser_enemy', 'sprites/laser_enemy.png');
    this.load.image('laser_boss', 'sprites/laser_boss.png');

    // Meteores
    this.load.image('meteor_big1', 'sprites/meteor_big1.png');
    this.load.image('meteor_big2', 'sprites/meteor_big2.png');
    this.load.image('meteor_med1', 'sprites/meteor_med1.png');
    this.load.image('meteor_grey_big1', 'sprites/meteor_grey_big1.png');
    this.load.image('meteor_grey_med1', 'sprites/meteor_grey_med1.png');
    this.load.image('meteor_small1', 'sprites/meteor_small1.png');

    // Power-ups
    this.load.image('pw_bolt', 'sprites/pw_bolt.png');
    this.load.image('pw_shield', 'sprites/pw_shield.png');
    this.load.image('pw_life', 'sprites/pw_life.png');
    this.load.image('pw_spread', 'sprites/pw_spread.png');

    // Effets
    this.load.image('shield_fx', 'sprites/shield_fx.png');
    this.load.image('star_particle', 'sprites/star_particle.png');
    this.load.image('life_icon', 'sprites/life_icon.png');

    // Fonds
    this.load.image('bg_black', 'backgrounds/black.png');
    this.load.image('bg_blue', 'backgrounds/blue.png');
    this.load.image('bg_purple', 'backgrounds/purple.png');
    this.load.image('bg_darkpurple', 'backgrounds/darkPurple.png');

    // Boss
    for (let i = 1; i <= 6; i++) this.load.image(`boss${i}`, `bosses/boss${i}.png`);
    // Planetes
    for (let i = 1; i <= 6; i++) this.load.image(`planet${i}`, `planets/planet${i}.png`);
  }

  create() {
    // Genere une petite texture "particule" carree pour explosions/etincelles
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 8, 8);
    g.generateTexture('spark', 8, 8);
    g.destroy();

    if (this.registry.get('musicOn') === undefined) this.registry.set('musicOn', true);
    this.scene.start('Menu');
  }
}
