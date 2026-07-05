import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, makeButton, createMusicButton, drawGlow, highScore } from '../utils/Ui.js';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    if (this.registry.get('musicOn') === undefined) this.registry.set('musicOn', true);

    // Fond étoilé défilant (2 couches parallax)
    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_black');
    this.bg2 = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_black').setAlpha(0.5).setScale(1.6);

    // Planète décorative
    this.add.image(W - 150, 170, 'planet2').setScale(0.9).setAlpha(0.85);
    drawGlow(this, W / 2, 230, 260, COLORS.accent, 14, 0.02);

    // Vaisseau du joueur qui flotte
    this.ship = this.add.image(W / 2, 452, 'player').setScale(0.9);
    this.tweens.add({ targets: this.ship, y: 468, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Titre
    this.add
      .text(W / 2, 172, 'STARFALL', {
        fontFamily: FONTS.title,
        fontSize: '86px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, CSS.accent, 26, false, true);
    this.add
      .text(W / 2, 234, 'Shoot’em up spatial — 6 mondes, 6 boss', {
        fontFamily: FONTS.body,
        fontSize: '16px',
        color: CSS.muted,
      })
      .setOrigin(0.5);

    // Bouton jouer
    makeButton(this, W / 2, 548, '▶  JOUER', () => this.startGame(), { width: 260, height: 62, fontSize: '24px' });

    // Bouton crédits (secondaire)
    makeButton(this, W / 2, 612, 'CRÉDITS', () => this.scene.start('Credits'), {
      width: 170,
      height: 44,
      primary: false,
      fontSize: '16px',
    });

    // Signature
    this.add
      .text(W / 2, 656, 'Développé par Dario', {
        fontFamily: FONTS.title,
        fontSize: '15px',
        fontStyle: '700',
        color: CSS.accent2,
      })
      .setOrigin(0.5);

    // Meilleur score
    this.add
      .text(W / 2, 682, `Meilleur score : ${highScore().toLocaleString('fr-FR')}`, {
        fontFamily: FONTS.body,
        fontSize: '14px',
        color: CSS.gold,
      })
      .setOrigin(0.5);

    // Aide contrôles (hybride + tactile)
    this.add
      .text(
        W / 2,
        716,
        'Clavier ↑↓←→ / ZQSD · Souris · Tactile  —  déplacement (tir automatique) · ÉCHAP pause',
        { fontFamily: FONTS.body, fontSize: '12.5px', color: CSS.muted }
      )
      .setOrigin(0.5);

    createMusicButton(this);

    // Musique menu (démarre au premier geste)
    audio.playTheme('menu', 0);
    this.input.once('pointerdown', () => audio.unlock());
    this.input.keyboard.once('keydown', () => audio.unlock());
    this.input.keyboard.once('keydown-SPACE', () => this.startGame());
    this.input.keyboard.once('keydown-ENTER', () => this.startGame());
  }

  startGame() {
    audio.unlock();
    this.scene.start('Transition', { level: 1, score: 0, lives: 3 });
  }

  update() {
    this.bg.tilePositionY -= 0.4;
    this.bg2.tilePositionY -= 0.9;
  }
}
