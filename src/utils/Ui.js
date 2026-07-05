// Helpers UI partages : palette DarioCraft, boutons, bouton musique ♪, glow.
import audio from '../audio/AudioManager.js';

export const COLORS = {
  bg: 0x0a0a0f,
  bgAlt: 0x0f0f18,
  accent: 0x6c63ff,
  accent2: 0x8b85ff,
  text: 0xe8e8f0,
  muted: 0x8888aa,
  green: 0x5dde8b,
  red: 0xff5d6c,
  gold: 0xffd45d,
  cyan: 0x5ad1ff,
};
export const CSS = {
  accent: '#6C63FF',
  accent2: '#8b85ff',
  text: '#e8e8f0',
  muted: '#8888aa',
  green: '#5dde8b',
  red: '#ff5d6c',
  gold: '#ffd45d',
  cyan: '#5ad1ff',
};
export const FONTS = {
  title: '"Syne", system-ui, sans-serif',
  body: '"DM Sans", system-ui, sans-serif',
};
export const W = 950;
export const H = 750;

// Bouton stylise (fond arrondi + hover). onClick appele au relachement.
export function makeButton(scene, x, y, label, onClick, opts = {}) {
  const w = opts.width || 240;
  const h = opts.height || 58;
  const primary = opts.primary !== false;
  const fill = opts.color != null ? opts.color : COLORS.accent;
  const g = scene.add.graphics();
  const draw = (hover) => {
    g.clear();
    if (primary) {
      g.fillStyle(fill, hover ? 1 : 0.92);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    } else {
      g.fillStyle(0xffffff, hover ? 0.1 : 0.05);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
      g.lineStyle(1, fill, hover ? 0.6 : 0.25);
      g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    }
  };
  draw(false);
  const txt = scene.add
    .text(x, y, label, {
      fontFamily: FONTS.title,
      fontSize: opts.fontSize || '22px',
      fontStyle: '700',
      color: primary ? '#ffffff' : CSS.text,
    })
    .setOrigin(0.5);
  const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
  zone.on('pointerover', () => {
    draw(true);
    txt.setScale(1.04);
  });
  zone.on('pointerout', () => {
    draw(false);
    txt.setScale(1);
  });
  zone.on('pointerup', () => {
    audio.playSfx('click');
    onClick();
  });
  if (opts.depth != null) {
    g.setDepth(opts.depth);
    txt.setDepth(opts.depth);
    zone.setDepth(opts.depth);
  }
  return { g, txt, zone };
}

// Bouton musique (coin haut droit) : coupe UNIQUEMENT la musique, jamais les SFX.
export function createMusicButton(scene) {
  if (scene.registry.get('musicOn') === undefined) scene.registry.set('musicOn', true);
  audio.musicOn = scene.registry.get('musicOn');
  const x = W - 40;
  const y = 34;
  const g = scene.add.graphics().setDepth(1000);
  const draw = (a) => {
    g.clear();
    g.fillStyle(COLORS.accent, a);
    g.fillRoundedRect(x - 20, y - 20, 40, 40, 10);
    g.lineStyle(1, COLORS.accent, 0.35);
    g.strokeRoundedRect(x - 20, y - 20, 40, 40, 10);
  };
  draw(0.12);
  const icon = scene.add
    .text(x, y, audio.musicOn ? '♪' : '🔇', {
      fontFamily: FONTS.body,
      fontSize: '24px',
      color: CSS.text,
    })
    .setOrigin(0.5)
    .setDepth(1001);
  const zone = scene.add
    .zone(x, y, 40, 40)
    .setInteractive({ useHandCursor: true })
    .setDepth(1001);
  zone.on('pointerover', () => draw(0.28));
  zone.on('pointerout', () => draw(0.12));
  zone.on('pointerup', () => {
    const on = !scene.registry.get('musicOn');
    scene.registry.set('musicOn', on);
    audio.setMusicOn(on);
    icon.setText(on ? '♪' : '🔇');
    audio.playSfx('click');
  });
  return { g, icon, zone };
}

// Glow radial diffus (cercles alpha superposes)
export function drawGlow(scene, x, y, radius, color = COLORS.accent, steps = 12, baseAlpha = 0.03) {
  const g = scene.add.graphics();
  for (let i = steps; i >= 1; i--) {
    g.fillStyle(color, baseAlpha);
    g.fillCircle(x, y, (radius * i) / steps);
  }
  return g;
}

export function highScore() {
  const v = parseInt(localStorage.getItem('spaceFighterHigh') || '0', 10);
  return isNaN(v) ? 0 : v;
}
export function setHighScore(v) {
  if (v > highScore()) localStorage.setItem('spaceFighterHigh', String(v));
}
