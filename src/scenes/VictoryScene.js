import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, makeButton, createMusicButton, drawGlow, highScore, setHighScore } from '../utils/Ui.js';

export default class VictoryScene extends Phaser.Scene {
  constructor() {
    super('Victory');
  }

  init(data) {
    this.finalScore = data.score || 0;
  }

  create() {
    const isNewRecord = this.finalScore > highScore();
    setHighScore(this.finalScore);

    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_darkpurple');
    this.bg2 = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_darkpurple').setAlpha(0.5).setScale(1.6);
    drawGlow(this, W / 2, 260, 300, COLORS.accent, 16, 0.025);

    // Vaisseau victorieux + planetes
    this.add.image(150, 180, 'planet1').setScale(0.7).setAlpha(0.8);
    this.add.image(W - 160, 200, 'planet3').setScale(0.6).setAlpha(0.8);
    const ship = this.add.image(W / 2, 300, 'player').setScale(1.0);
    this.tweens.add({ targets: ship, y: 285, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.add
      .text(W / 2, 150, 'VICTOIRE !', {
        fontFamily: FONTS.title,
        fontSize: '84px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, CSS.gold, 28, false, true);

    this.add
      .text(W / 2, 420, 'Vous avez terrassé le Souverain du Vide\net libéré les six mondes.', {
        fontFamily: FONTS.body,
        fontSize: '18px',
        color: CSS.text,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(W / 2, 500, `Score final : ${this.finalScore.toLocaleString('fr-FR')}`, {
        fontFamily: FONTS.title,
        fontSize: '32px',
        fontStyle: '700',
        color: CSS.gold,
      })
      .setOrigin(0.5);

    if (isNewRecord) {
      const rec = this.add
        .text(W / 2, 540, '★ NOUVEAU RECORD ★', {
          fontFamily: FONTS.title,
          fontSize: '18px',
          fontStyle: '700',
          color: CSS.green,
        })
        .setOrigin(0.5);
      this.tweens.add({ targets: rec, scale: 1.1, duration: 700, yoyo: true, repeat: -1 });
    }

    makeButton(this, W / 2, 610, '↻  REJOUER', () => this.scene.start('Transition', { level: 1, score: 0, lives: 3 }), {
      width: 240,
    });
    makeButton(this, W / 2, 680, 'MENU PRINCIPAL', () => this.scene.start('Menu'), { width: 240, primary: false });

    createMusicButton(this);
    audio.playTheme('menu', 0);
    audio.playSfx('victory');

    // Confettis d'etincelles
    this.time.addEvent({
      delay: 400,
      repeat: 20,
      callback: () => {
        const x = Phaser.Math.Between(60, W - 60);
        const p = this.add.particles(x, -10, 'spark', {
          speedY: { min: 80, max: 200 },
          speedX: { min: -40, max: 40 },
          lifespan: 2200,
          scale: { start: 1, end: 0 },
          alpha: { start: 1, end: 0 },
          tint: [0xffd45d, 0x6c63ff, 0x5dde8b, 0x5ad1ff],
          quantity: 6,
          emitting: false,
        });
        p.explode(6);
        this.time.delayedCall(2300, () => p.destroy());
      },
    });
  }

  update() {
    this.bg.tilePositionY -= 0.25;
    this.bg2.tilePositionY -= 0.5;
  }
}
