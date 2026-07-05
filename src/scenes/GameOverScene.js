import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, makeButton, createMusicButton, highScore, setHighScore } from '../utils/Ui.js';

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  init(data) {
    this.finalScore = data.score || 0;
    this.reachedLevel = data.level || 1;
  }

  create() {
    const isNewRecord = this.finalScore > highScore();
    setHighScore(this.finalScore);

    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_black');

    this.add
      .text(W / 2, 230, 'GAME OVER', {
        fontFamily: FONTS.title,
        fontSize: '76px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, CSS.red, 24, false, true);

    this.add
      .text(W / 2, 300, `Vaincu au Monde ${this.reachedLevel}`, {
        fontFamily: FONTS.body,
        fontSize: '18px',
        color: CSS.muted,
      })
      .setOrigin(0.5);

    this.add
      .text(W / 2, 360, `Score : ${this.finalScore.toLocaleString('fr-FR')}`, {
        fontFamily: FONTS.title,
        fontSize: '30px',
        fontStyle: '700',
        color: CSS.gold,
      })
      .setOrigin(0.5);

    if (isNewRecord) {
      const rec = this.add
        .text(W / 2, 400, '★ NOUVEAU RECORD ★', {
          fontFamily: FONTS.title,
          fontSize: '18px',
          fontStyle: '700',
          color: CSS.green,
        })
        .setOrigin(0.5);
      this.tweens.add({ targets: rec, scale: 1.1, duration: 700, yoyo: true, repeat: -1 });
    } else {
      this.add
        .text(W / 2, 400, `Meilleur score : ${highScore().toLocaleString('fr-FR')}`, {
          fontFamily: FONTS.body,
          fontSize: '15px',
          color: CSS.muted,
        })
        .setOrigin(0.5);
    }

    makeButton(this, W / 2, 490, '↻  REJOUER', () => this.restart(), { width: 240 });
    makeButton(this, W / 2, 560, 'MENU PRINCIPAL', () => this.scene.start('Menu'), {
      width: 240,
      primary: false,
    });

    createMusicButton(this);
    audio.playTheme('menu', 0);
    this.input.keyboard.once('keydown-SPACE', () => this.restart());
  }

  restart() {
    this.scene.start('Transition', { level: 1, score: 0, lives: 3 });
  }

  update() {
    this.bg.tilePositionY -= 0.3;
  }
}
