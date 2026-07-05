import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, createMusicButton, drawGlow } from '../utils/Ui.js';
import { LEVELS, TOTAL_LEVELS } from '../data/levels.js';

// Intro cinematique d'un niveau : la planete du monde grossit, on affiche le
// numero, le nom et la nouveaute du niveau, puis on lance GameScene.
export default class TransitionScene extends Phaser.Scene {
  constructor() {
    super('Transition');
  }

  init(data) {
    const params = data || {};
    this.level = params.level || 1;
    this.score = params.score || 0;
    this.lives = params.lives != null ? params.lives : 3;
  }

  create() {
    const cfg = LEVELS[this.level - 1];
    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, cfg.bg);

    // Planete qui approche (grossit)
    const planet = this.add.image(W / 2, 300, cfg.planet).setScale(0.1).setAlpha(0);
    drawGlow(this, W / 2, 300, 220, COLORS.accent, 12, 0.02);
    this.tweens.add({ targets: planet, scale: 1.15, alpha: 1, duration: 2200, ease: 'Cubic.out' });
    this.tweens.add({ targets: planet, angle: 8, duration: 6000, ease: 'Sine.inOut' });

    // Textes
    const c = this.add.container(0, 0).setAlpha(0);
    c.add(
      this.add
        .text(W / 2, 520, `MONDE ${this.level} / ${TOTAL_LEVELS}`, {
          fontFamily: FONTS.title,
          fontSize: '20px',
          fontStyle: '700',
          color: CSS.accent2,
        })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(W / 2, 560, cfg.name.toUpperCase(), {
          fontFamily: FONTS.title,
          fontSize: '44px',
          fontStyle: '800',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setShadow(0, 0, CSS.accent, 18, false, true)
    );
    c.add(
      this.add
        .text(W / 2, 600, cfg.subtitle, { fontFamily: FONTS.body, fontSize: '16px', color: CSS.muted })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(W / 2, 645, `◆  ${cfg.mechanic}`, {
          fontFamily: FONTS.body,
          fontSize: '15px',
          fontStyle: '500',
          color: CSS.gold,
        })
        .setOrigin(0.5)
    );
    this.tweens.add({ targets: c, alpha: 1, duration: 800, delay: 700 });

    this.add
      .text(W / 2, 710, 'Préparez-vous…', { fontFamily: FONTS.body, fontSize: '14px', color: CSS.muted })
      .setOrigin(0.5)
      .setAlpha(0.7);

    createMusicButton(this);
    audio.playTheme('menu', 0);
    this.input.once('pointerdown', () => audio.unlock());
    this.input.keyboard.once('keydown', () => audio.unlock());

    // Passage au jeu (clic pour accelerer)
    this.launched = false;
    this.time.delayedCall(3400, () => this.launch());
    this.input.once('pointerdown', () => this.time.delayedCall(400, () => this.launch()));
    this.input.keyboard.once('keydown-SPACE', () => this.launch());
  }

  launch() {
    if (this.launched) return;
    this.launched = true;
    this.cameras.main.fadeOut(350, 10, 10, 15);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('Game', { level: this.level, score: this.score, lives: this.lives });
    });
  }

  update() {
    this.bg.tilePositionY -= 0.5;
  }
}
