import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, makeButton, createMusicButton, drawGlow } from '../utils/Ui.js';

export default class CreditsScene extends Phaser.Scene {
  constructor() {
    super('Credits');
  }

  create() {
    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_darkpurple');
    this.bg2 = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_darkpurple').setAlpha(0.5).setScale(1.6);
    drawGlow(this, W / 2, 300, 300, COLORS.accent, 14, 0.02);

    this.add
      .text(W / 2, 90, 'CRÉDITS', {
        fontFamily: FONTS.title,
        fontSize: '52px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, CSS.accent, 20, false, true);

    this.add
      .text(W / 2, 150, 'STARFALL', {
        fontFamily: FONTS.title,
        fontSize: '24px',
        fontStyle: '700',
        color: CSS.accent2,
      })
      .setOrigin(0.5);

    // Signature mise en avant
    this.add
      .text(W / 2, 210, 'Développé par Dario', {
        fontFamily: FONTS.title,
        fontSize: '26px',
        fontStyle: '800',
        color: CSS.gold,
      })
      .setOrigin(0.5);

    const lines = [
      ['Conception & développement', 'Dario'],
      ['Moteur', 'Phaser 4'],
      ['Musique & effets sonores', 'Procéduraux (Web Audio) + SFX Kenney'],
      ['Sprites (vaisseaux, ennemis, lasers)', 'Kenney — Space Shooter Redux (CC0)'],
      ['Boss (pixel art)', 'JEROMBD (CC-BY 3.0)'],
      ['Planètes', 'Mesardesigns'],
    ];
    let y = 248;
    for (const [role, who] of lines) {
      this.add
        .text(W / 2, y, role, { fontFamily: FONTS.body, fontSize: '14px', fontStyle: '700', color: CSS.muted })
        .setOrigin(0.5);
      this.add
        .text(W / 2, y + 20, who, { fontFamily: FONTS.body, fontSize: '16px', color: CSS.text })
        .setOrigin(0.5);
      y += 53;
    }

    this.add
      .text(W / 2, y + 12, 'Merci d’avoir joué ! ★', {
        fontFamily: FONTS.title,
        fontSize: '18px',
        fontStyle: '700',
        color: CSS.green,
      })
      .setOrigin(0.5);

    makeButton(this, W / 2, H - 56, '‹  RETOUR', () => this.scene.start('Menu'), { width: 200, primary: false });

    createMusicButton(this);
    audio.playTheme('menu', 0);
    this.input.keyboard.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  update() {
    this.bg.tilePositionY -= 0.25;
    this.bg2.tilePositionY -= 0.5;
  }
}
