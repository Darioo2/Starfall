import Phaser from 'phaser';
import audio from '../audio/AudioManager.js';
import { COLORS, CSS, FONTS, W, H, createMusicButton, makeButton } from '../utils/Ui.js';
import { LEVELS, TOTAL_LEVELS, enemySpriteFor } from '../data/levels.js';

const PLAYER_Y = H - 90;

// Interrupteur de debug : invincibilité (aucune vie perdue) + bandeau à l'écran.
// Laisser sur `false` en production. (Servait au test complet de Dario.)
const GOD_MODE = false;

const BAL = {
  playerSpeed: 390,
  bulletSpeed: 660,
  bulletDmg: 10,
  fireCooldown: 165, // cadence plus vive qu'avant (260 -> 165)
  fireCooldownRapid: 85,
  invincMs: 2000,
  shieldMs: 8000,
  rapidMs: 9000,
  maxWeapon: 4,
};

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.levelNum = data.level || 1;
    this.cfg = LEVELS[this.levelNum - 1];
    this.score = data.score || 0;
    this.lives = data.lives != null ? data.lives : 3;
  }

  create() {
    this.paused = false;
    this.levelDone = false;
    this.bossActive = false;
    this.bossIncoming = false;
    this.transitioning = false; // sinon reste true après le 1er passage de monde -> bouton "suivant" bloqué
    this.boss = null;

    // ---- Fonds paralaxe ----
    this.bgFar = this.add.tileSprite(W / 2, H / 2, W, H, this.cfg.bg).setScale(1.5).setAlpha(0.55);
    this.bgNear = this.add.tileSprite(W / 2, H / 2, W, H, this.cfg.bg);
    // Planete decorative qui derive lentement
    this.decorPlanet = this.add
      .image(Phaser.Math.Between(120, W - 120), -220, this.cfg.planet)
      .setScale(0.7)
      .setAlpha(0.5);

    // ---- Groupes physiques ----
    this.playerBullets = this.physics.add.group();
    this.enemyBullets = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.meteors = this.physics.add.group();
    this.powerups = this.physics.add.group();

    // ---- Joueur ----
    this.createPlayer();

    // ---- Entrees ----
    this.setupInput();

    // ---- HUD ----
    this.createHUD();
    createMusicButton(this);

    // ---- Collisions ----
    this.physics.add.overlap(this.playerBullets, this.enemies, this.hitEnemy, null, this);
    this.physics.add.overlap(this.playerBullets, this.meteors, this.hitMeteor, null, this);
    this.physics.add.overlap(this.enemyBullets, this.player, this.playerHitByBullet, null, this);
    this.physics.add.overlap(this.enemies, this.player, this.playerHitByBody, null, this);
    this.physics.add.overlap(this.meteors, this.player, this.playerHitByBody, null, this);
    this.physics.add.overlap(this.powerups, this.player, this.collectPowerup, null, this);

    // ---- Musique du monde ----
    const intensity = (this.levelNum - 1) / (TOTAL_LEVELS - 1);
    audio.playTheme('game', intensity);
    audio.unlock();

    // ---- Sequenceur de vagues ----
    this.waveIndex = 0;

    // Fondu d'entree
    this.cameras.main.fadeIn(350, 10, 10, 15);

    // Les vagues démarrent directement (plus de caméo de boss au début :
    // le boss n'apparaît qu'à la fin, après un temps mort et le nettoyage des
    // ennemis restants).
    this.time.delayedCall(900, () => this.startNextWave());

    this.events.on('shutdown', () => this.cleanup());
  }

  // ============================================================ JOUEUR
  createPlayer() {
    this.player = this.physics.add.sprite(W / 2, PLAYER_Y, 'player').setScale(0.7);
    this.player.body.setSize(this.player.width * 0.55, this.player.height * 0.6, true);
    this.player.setDepth(20);
    this.player.setCollideWorldBounds(true);
    // Etat d'armement (niveau d'arme 1..4, toujours un faisceau central droit)
    this.weaponLevel = 1;
    this.rapidUntil = 0;
    this.shieldUntil = 0;
    this.invincUntil = 0;
    this.lastFire = 0;
    // Reacteur (particules)
    this.thruster = this.add.particles(0, 0, 'spark', {
      speedY: { min: 60, max: 140 },
      lifespan: 300,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: [0x6c63ff, 0x5ad1ff],
      frequency: 30,
      follow: this.player,
      followOffset: { x: 0, y: 26 },
    });
    this.thruster.setDepth(19);
    // Bouclier visuel
    this.shieldSprite = this.add.image(0, 0, 'shield_fx').setScale(0.9).setVisible(false).setDepth(21);
  }

  setupInput() {
    // Mode HYBRIDE : clavier + souris + tactile actifs simultanement.
    // Le tir est automatique (permanent) -> pas de bouton de tir a gerer,
    // ideal pour le tactile, et corrige le bug de "tir bloque".
    const k = this.input.keyboard;
    this.keys = k.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      w: 'W', a: 'A', s: 'S', d: 'D',
      z: 'Z', q: 'Q',
      fire: 'SPACE',
    });
    k.on('keydown-ESC', () => this.togglePause());
    k.on('keydown-P', () => this.togglePause());

    // Pointeur (souris ET tactile) : on suit sa position.
    this.pointer = { active: false, down: false, x: this.player.x, y: this.player.y, isTouch: false, lastMove: 0 };
    const upd = (p) => {
      this.pointer.x = p.worldX;
      this.pointer.y = p.worldY;
      this.pointer.isTouch = p.wasTouch;
      this.pointer.lastMove = this.time.now;
      this.pointer.active = true;
    };
    this.input.on('pointerdown', (p) => {
      if (this.paused) return;
      this.pointer.down = true;
      upd(p);
    });
    this.input.on('pointerup', () => (this.pointer.down = false));
    this.input.on('pointerupoutside', () => (this.pointer.down = false));
    this.input.on('pointermove', (p) => {
      if (this.paused) return;
      upd(p);
    });
    audio.unlock();
  }

  // ============================================================ HUD
  createHUD() {
    const s = { fontFamily: FONTS.body, fontSize: '18px', color: CSS.text };
    this.scoreText = this.add.text(20, 14, '', { ...s, fontSize: '20px', fontStyle: '700' }).setDepth(1000);
    // Libelle "VIES" + icones : en HAUT A GAUCHE, sous le score (loin du bouton ♪)
    this.livesLabel = this.add
      .text(20, 46, 'VIES', { ...s, fontSize: '12px', fontStyle: '700', color: CSS.muted })
      .setDepth(1000);
    // Nom du monde : en BAS A GAUCHE
    this.levelText = this.add
      .text(20, H - 28, `Monde ${this.levelNum} — ${this.cfg.name}`, { ...s, fontSize: '13px', color: CSS.muted })
      .setDepth(1000);
    this.lifeIcons = [];
    this.refreshHUD();

    // Barre de vie du boss (cachee au depart)
    this.bossBarBg = this.add.graphics().setDepth(1000).setVisible(false);
    this.bossBarFill = this.add.graphics().setDepth(1001).setVisible(false);
    this.bossName = this.add
      .text(W / 2, 26, '', { fontFamily: FONTS.title, fontSize: '16px', fontStyle: '700', color: CSS.red })
      .setOrigin(0.5)
      .setDepth(1001)
      .setVisible(false);

    // Indicateur de power-up actif : en BAS AU CENTRE
    this.pwText = this.add
      .text(W / 2, H - 26, '', { ...s, fontSize: '13px', color: CSS.cyan })
      .setOrigin(0.5)
      .setDepth(1000);

    // Bouton pause tactile (à gauche du bouton ♪) — en plus de la touche Échap
    const pbx = W - 88;
    const pby = 34;
    const pg = this.add.graphics().setDepth(1000);
    pg.fillStyle(COLORS.accent, 0.12);
    pg.fillRoundedRect(pbx - 20, pby - 20, 40, 40, 10);
    pg.lineStyle(1, COLORS.accent, 0.35);
    pg.strokeRoundedRect(pbx - 20, pby - 20, 40, 40, 10);
    this.add
      .text(pbx, pby, '⏸', { fontFamily: FONTS.body, fontSize: '18px', color: CSS.text })
      .setOrigin(0.5)
      .setDepth(1001);
    this.add
      .zone(pbx, pby, 40, 40)
      .setInteractive({ useHandCursor: true })
      .setDepth(1001)
      .on('pointerup', () => this.togglePause());

    // Indicateur MODE TEST (invincible) — visible tant que GOD_MODE est actif
    if (GOD_MODE) {
      this.add
        .text(W / 2, 12, '⚡ MODE TEST : INVINCIBLE', {
          fontFamily: FONTS.body,
          fontSize: '13px',
          fontStyle: '700',
          color: CSS.gold,
        })
        .setOrigin(0.5, 0)
        .setDepth(1000);
    }
  }

  refreshHUD() {
    this.scoreText.setText(`SCORE  ${this.score.toLocaleString('fr-FR')}`);
    this.lifeIcons.forEach((i) => i.destroy());
    this.lifeIcons = [];
    // Icones de vie a droite du libelle "VIES", en haut a gauche
    for (let i = 0; i < this.lives; i++) {
      const ic = this.add
        .image(66 + i * 30, 52, 'life_icon')
        .setScale(0.5)
        .setDepth(1000);
      this.lifeIcons.push(ic);
    }
  }

  // ============================================================ VAGUES
  startNextWave() {
    if (this.levelDone) return;
    if (this.waveIndex >= this.cfg.waves.length) {
      this.startBossSequence();
      return;
    }
    const wave = this.cfg.waves[this.waveIndex];
    this.waveIndex++;
    this.spawnWave(wave);
    this.time.delayedCall(wave.gap * 1000, () => this.startNextWave());
  }

  // Fin des vagues : temps mort, nettoyage des ennemis restants (pour un duel
  // propre, sans ennemis en plus du boss), petite alerte, puis apparition du boss.
  startBossSequence() {
    if (this.levelDone || this.bossActive || this.bossIncoming) return;
    this.bossIncoming = true;
    // 1) On laisse ~2,5 s pour finir/évacuer les ennemis déjà présents.
    this.time.delayedCall(2500, () => {
      if (this.levelDone) return;
      // 2) Nettoyage : plus aucun ennemi ni tir ennemi avant le boss.
      this.enemies.getChildren().slice().forEach((e) => e.destroy());
      this.meteors.getChildren().slice().forEach((m) => m.destroy());
      this.clearEnemyBullets();
      // 3) Petite alerte, puis le boss arrive.
      const warn = this.add
        .text(W / 2, H / 2, 'ALERTE — BOSS EN APPROCHE', {
          fontFamily: FONTS.title,
          fontSize: '30px',
          fontStyle: '800',
          color: CSS.red,
        })
        .setOrigin(0.5)
        .setDepth(1002)
        .setAlpha(0);
      this.tweens.add({ targets: warn, alpha: 1, duration: 300, yoyo: true, hold: 900, repeat: 1, onComplete: () => warn.destroy() });
      this.time.delayedCall(1600, () => this.spawnBoss());
    });
  }

  spawnWave(wave) {
    const tier = this.cfg.enemyTier;
    switch (wave.type) {
      case 'row': {
        const spacing = (W - 160) / (wave.n - 1 || 1);
        for (let i = 0; i < wave.n; i++) {
          this.spawnEnemy('straight', 80 + i * spacing, -40 - Phaser.Math.Between(0, 30), tier);
        }
        break;
      }
      case 'vform': {
        const cx = W / 2;
        for (let i = 0; i < wave.n; i++) {
          const off = i - (wave.n - 1) / 2;
          this.spawnEnemy('straight', cx + off * 70, -40 - Math.abs(off) * 34, tier);
        }
        break;
      }
      case 'stream': {
        const x = Phaser.Math.Between(150, W - 150);
        for (let i = 0; i < wave.n; i++) {
          this.time.delayedCall(i * 350, () => {
            if (!this.levelDone) this.spawnEnemy('straight', x, -40, tier);
          });
        }
        break;
      }
      case 'sine': {
        for (let i = 0; i < wave.n; i++) {
          this.time.delayedCall(i * 300, () => {
            if (!this.levelDone) this.spawnEnemy('sine', Phaser.Math.Between(120, W - 120), -40, tier);
          });
        }
        break;
      }
      case 'diveL':
      case 'diveR': {
        const fromLeft = wave.type === 'diveL';
        for (let i = 0; i < wave.n; i++) {
          this.time.delayedCall(i * 260, () => {
            if (!this.levelDone) {
              const x = fromLeft ? -40 : W + 40;
              const y = Phaser.Math.Between(40, 160);
              const e = this.spawnEnemy('dive', x, y, tier);
              e.setData('dir', fromLeft ? 1 : -1);
            }
          });
        }
        break;
      }
      case 'ufo': {
        for (let i = 0; i < wave.n; i++) {
          this.time.delayedCall(i * 700, () => {
            if (!this.levelDone) this.spawnEnemy('ufo', Phaser.Math.Between(150, W - 150), -50, tier);
          });
        }
        break;
      }
      case 'turret': {
        const spacing = (W - 200) / (wave.n - 1 || 1);
        for (let i = 0; i < wave.n; i++) {
          this.spawnEnemy('turret', 100 + i * spacing, -50 - i * 20, tier);
        }
        break;
      }
      case 'meteor': {
        for (let i = 0; i < wave.n; i++) {
          this.time.delayedCall(i * 260, () => {
            if (!this.levelDone) this.spawnMeteor(tier);
          });
        }
        break;
      }
      default:
        break;
    }
  }

  spawnEnemy(type, x, y, tier) {
    let key, hp, score, scale;
    const variant = Phaser.Math.Between(0, 2);
    if (type === 'ufo') {
      key = tier > 3 ? 'ufo_red' : 'ufo_yellow';
      hp = 28 + tier * 6;
      score = 250;
      scale = 0.7;
    } else if (type === 'turret') {
      key = enemySpriteFor(this.cfg, 2);
      hp = 55 + tier * 9;
      score = 350;
      scale = 0.9;
    } else {
      key = enemySpriteFor(this.cfg, variant);
      hp = 8 + tier * 3;
      score = 100;
      scale = 0.62;
    }
    const e = this.enemies.create(x, y, key).setScale(scale);
    e.setDepth(15);
    e.setAngle(180); // les sprites Kenney pointent vers le haut -> ennemis vers le bas
    e.body.setSize(e.width * 0.7, e.height * 0.7, true);
    e.setData({
      type,
      hp,
      maxHp: hp,
      score,
      t: 0,
      baseX: x,
      amp: Phaser.Math.Between(60, 130),
      freq: Phaser.Math.FloatBetween(1.6, 2.6),
      speed: this.enemySpeed(type, tier),
      fireGap: this.enemyFireGap(type, tier),
      fireAt: 900 + Phaser.Math.Between(0, 1200),
      tier,
    });
    // Une partie des ennemis de base ne tire pas : cela laisse des trouées
    // pour se faufiler (evite le "mur de tirs" sans esquive possible).
    const shooterProb = { straight: 0.5, sine: 0.5, ufo: 1, turret: 1, dive: 0 }[type];
    if (Phaser.Math.FloatBetween(0, 1) > (shooterProb == null ? 0.6 : shooterProb)) {
      e.setData('fireGap', Infinity);
      e.setData('fireAt', Infinity); // ne tire jamais (laisse une trouée d'esquive)
    }
    return e;
  }

  enemySpeed(type, tier) {
    const base = { straight: 85, sine: 78, dive: 240, ufo: 58, turret: 52 }[type] || 85;
    return base + tier * 10;
  }
  enemyFireGap(type, tier) {
    if (type === 'dive') return Infinity; // les plongeurs ne tirent pas
    // Cadence beaucoup plus douce qu'avant : on veut de la place pour esquiver.
    const base = { straight: 3400, sine: 3800, ufo: 2400, turret: 2100 }[type] || 3400;
    return Math.max(1100, base - tier * 110);
  }

  spawnMeteor(tier) {
    const kinds = [
      { key: 'meteor_big1', hp: 45, sc: 0.9, val: 60 },
      { key: 'meteor_big2', hp: 45, sc: 0.9, val: 60 },
      { key: 'meteor_grey_big1', hp: 55, sc: 0.9, val: 70 },
      { key: 'meteor_med1', hp: 22, sc: 0.8, val: 40 },
      { key: 'meteor_grey_med1', hp: 22, sc: 0.8, val: 40 },
      { key: 'meteor_small1', hp: 10, sc: 0.8, val: 25 },
    ];
    const m = Phaser.Utils.Array.GetRandom(kinds);
    const x = Phaser.Math.Between(60, W - 60);
    const met = this.meteors.create(x, -60, m.key).setScale(m.sc);
    met.setDepth(14);
    met.body.setCircle(met.width * 0.4);
    met.setData({ hp: m.hp, score: m.val });
    met.setVelocity(Phaser.Math.Between(-30, 30), 85 + tier * 13);
    met.setAngularVelocity(Phaser.Math.Between(-120, 120));
    return met;
  }

  // ============================================================ BOSS
  spawnBoss() {
    if (this.levelDone || this.bossActive) return;
    this.bossActive = true;
    const b = this.cfg.boss;
    const audioIntensity = (this.levelNum - 1) / (TOTAL_LEVELS - 1);
    audio.playTheme('boss', audioIntensity);

    const boss = this.physics.add.sprite(W / 2, -140, b.sprite).setScale(b.scale);
    boss.setDepth(16);
    boss.body.setSize(boss.width * 0.8, boss.height * 0.7, true);
    boss.setData({
      hp: b.hp,
      maxHp: b.hp,
      phases: b.phases,
      phaseIdx: -1,
      moveDir: 1,
      moveSpeed: b.phases[0].moveSpeed,
      fireTimer: 900, // pose ~0,9 s après son arrivée avant la 1re attaque
      patternIdx: 0,
      hoverY: 120,
      entering: true, // descente d'entree geree image par image (robuste, sans tween)
      attacking: false, // devient touchable seulement quand il commence à attaquer
    });
    this.boss = boss;
    this.physics.add.overlap(this.playerBullets, boss, this.hitBoss, null, this);
    this.physics.add.overlap(boss, this.player, this.playerHitByBody, null, this);

    // HUD boss
    this.bossName.setText(b.name).setVisible(true);
    this.bossBarBg.setVisible(true);
    this.bossBarFill.setVisible(true);
    this.updateBossBar();

    // Alerte
    const alert = this.add
      .text(W / 2, H / 2, '⚠ BOSS ⚠', {
        fontFamily: FONTS.title,
        fontSize: '54px',
        fontStyle: '800',
        color: CSS.red,
      })
      .setOrigin(0.5)
      .setDepth(1002)
      .setAlpha(0);
    this.tweens.add({ targets: alert, alpha: 1, duration: 300, yoyo: true, hold: 700, repeat: 1, onComplete: () => alert.destroy() });
  }

  updateBossBar() {
    if (!this.boss) return;
    const hp = Math.max(0, this.boss.getData('hp'));
    const ratio = hp / this.boss.getData('maxHp');
    const barW = 560;
    const x = W / 2 - barW / 2;
    const y = 44;
    this.bossBarBg.clear();
    this.bossBarBg.fillStyle(0x000000, 0.5);
    this.bossBarBg.fillRoundedRect(x - 3, y - 3, barW + 6, 16, 6);
    this.bossBarFill.clear();
    const col = ratio > 0.5 ? COLORS.green : ratio > 0.25 ? COLORS.gold : COLORS.red;
    this.bossBarFill.fillStyle(col, 1);
    this.bossBarFill.fillRoundedRect(x, y, Math.max(2, barW * ratio), 10, 5);
  }

  updateBoss(dt) {
    const boss = this.boss;
    if (!boss) return;
    if (boss.getData('dying')) return; // la mort du boss est geree ailleurs

    // Filet de securite : certains enchainements de scene desactivaient le boss
    // (active/visible=false, body=null) -> il devenait intouchable et le niveau
    // ne pouvait plus se terminer. On le maintient toujours pret au combat.
    if (!boss.active) boss.setActive(true);
    if (!boss.visible) boss.setVisible(true);
    if (!boss.body) this.physics.world.enable(boss);

    // Entree deterministe : le boss descend jusqu'a sa position de vol.
    // (Remplace l'ancien tween d'entree, qui pouvait etre interrompu et laisser
    //  le boss bloque hors de l'ecran -> niveau impossible a finir.)
    if (boss.getData('entering')) {
      boss.y += 300 * (dt / 1000);
      if (boss.y >= boss.getData('hoverY')) {
        boss.y = boss.getData('hoverY');
        boss.setData('entering', false);
      }
      this.updateBossBar();
      return; // pas d'attaque tant qu'il n'est pas en place
    }

    // Phase courante selon la vie. Les phases sont listees de la pleine vie
    // vers la fin (above decroissant) ; on prend la premiere dont le seuil
    // `above` est franchi par le ratio de vie courant.
    const ratio = boss.getData('hp') / boss.getData('maxHp');
    const phases = boss.getData('phases');
    if (!phases || !phases.length) return; // securite : donnees boss incompletes
    let idx = phases.length - 1;
    for (let i = 0; i < phases.length; i++) {
      if (ratio > phases[i].above) { idx = i; break; }
    }
    if (idx !== boss.getData('phaseIdx')) {
      boss.setData('phaseIdx', idx);
      boss.setData('moveSpeed', phases[idx].moveSpeed);
      // Flash de changement de phase + nettoyage des tirs ennemis
      this.flashBoss();
      if (idx > 0) this.clearEnemyBullets();
    }
    const phase = phases[idx];

    // Mouvement lateral (une fois arrive a hoverY)
    if (boss.y >= boss.getData('hoverY') - 2) {
      boss.x += boss.getData('moveDir') * boss.getData('moveSpeed') * (dt / 1000);
      if (boss.x < 120) { boss.x = 120; boss.setData('moveDir', 1); }
      if (boss.x > W - 120) { boss.x = W - 120; boss.setData('moveDir', -1); }

      // Tir
      let ft = boss.getData('fireTimer') - dt;
      if (ft <= 0) {
        const pats = phase.patterns;
        let pi = boss.getData('patternIdx') % pats.length;
        this.bossAttack(pats[pi]);
        boss.setData('patternIdx', pi + 1);
        ft = phase.fireGap * 1000;
      }
      boss.setData('fireTimer', ft);
    }
    this.updateBossBar();
  }

  bossAttack(pattern) {
    const boss = this.boss;
    boss.setData('attacking', true); // à partir d'ici, le boss devient touchable
    const bx = boss.x;
    const by = boss.y + 40;
    audio.playSfx('shootBoss');
    const toPlayer = Phaser.Math.Angle.Between(bx, by, this.player.x, this.player.y);
    const speed = 240;
    if (pattern === 'aimed') {
      this.fireEnemyBullet(bx, by, toPlayer, speed + 60, 'laser_boss');
    } else if (pattern.startsWith('spread')) {
      const n = parseInt(pattern.replace('spread', ''), 10) || 5;
      const spreadArc = Phaser.Math.DegToRad(14);
      for (let i = 0; i < n; i++) {
        const a = toPlayer + (i - (n - 1) / 2) * spreadArc;
        this.fireEnemyBullet(bx, by, a, speed, 'laser_boss');
      }
    } else if (pattern === 'ring') {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        this.fireEnemyBullet(bx, by, a, speed - 40, 'laser_enemy');
      }
    } else if (pattern === 'stream') {
      for (let i = 0; i < 3; i++) {
        this.time.delayedCall(i * 110, () => {
          if (boss.active) this.fireEnemyBullet(boss.x, boss.y + 40, Math.PI / 2, speed + 120, 'laser_boss');
        });
      }
    } else if (pattern === 'sweep') {
      for (let i = 0; i < 7; i++) {
        const x = 120 + i * ((W - 240) / 6);
        this.fireEnemyBullet(x, by, Math.PI / 2, speed - 20, 'laser_enemy');
      }
    }
  }

  flashBoss() {
    if (!this.boss) return;
    this.boss.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(90, () => this.boss && this.boss.clearTint());
    this.cameras.main.shake(200, 0.006);
  }

  clearEnemyBullets() {
    this.enemyBullets.getChildren().forEach((b) => {
      this.spawnHitSpark(b.x, b.y, 0xff5d6c);
      b.destroy();
    });
  }

  // ============================================================ TIR
  fire() {
    const now = this.time.now;
    const cd = now < this.rapidUntil ? BAL.fireCooldownRapid : BAL.fireCooldown;
    if (now - this.lastFire < cd) return;
    this.lastFire = now;
    const px = this.player.x;
    const py = this.player.y - 30;
    const lvl = this.weaponLevel;
    const mainKey = lvl >= 2 ? 'laser_player2' : 'laser_player';

    // Niveau 1 : un faisceau central, droit devant.
    this.spawnPlayerBullet(px, py, -90, mainKey);
    // Niveau 2 : + deux faisceaux droits parallèles (le central reste droit).
    if (lvl >= 2) {
      this.spawnPlayerBullet(px - 15, py + 8, -90, 'laser_player');
      this.spawnPlayerBullet(px + 15, py + 8, -90, 'laser_player');
    }
    // Niveau 3 : + deux tirs diagonaux (couverture élargie).
    if (lvl >= 3) {
      this.spawnPlayerBullet(px, py, -104, 'laser_player');
      this.spawnPlayerBullet(px, py, -76, 'laser_player');
    }
    // Niveau 4 : éventail encore plus large.
    if (lvl >= 4) {
      this.spawnPlayerBullet(px, py, -116, 'laser_player');
      this.spawnPlayerBullet(px, py, -64, 'laser_player');
    }
    audio.playSfx('shoot');
  }

  spawnPlayerBullet(x, y, deg, key) {
    const a = Phaser.Math.DegToRad(deg);
    const b = this.playerBullets.create(x, y, key).setScale(0.9);
    b.setDepth(18);
    b.body.setSize(b.width * 0.7, b.height * 0.9, true);
    b.setVelocity(Math.cos(a) * BAL.bulletSpeed, Math.sin(a) * BAL.bulletSpeed);
    b.setData('dmg', BAL.bulletDmg);
  }

  fireEnemyBullet(x, y, angle, speed, key = 'laser_enemy') {
    const b = this.enemyBullets.create(x, y, key).setScale(0.85);
    b.setDepth(17);
    b.setAngle(Phaser.Math.RadToDeg(angle) - 90);
    b.body.setSize(b.width * 0.7, b.height * 0.7, true);
    b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    return b;
  }

  // ============================================================ COLLISIONS
  hitEnemy(bullet, enemy) {
    // On ne touche un ennemi que lorsqu'il est entré dans l'écran (sinon les
    // tirs le tuaient avant qu'il soit visible). Sinon le projectile le traverse.
    if (enemy.y < 10) return;
    const dmg = bullet.getData('dmg') || BAL.bulletDmg;
    bullet.destroy();
    this.spawnHitSpark(enemy.x, enemy.y, 0xffffff);
    enemy.setData('hp', enemy.getData('hp') - dmg);
    enemy.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(60, () => enemy.active && enemy.clearTint());
    if (enemy.getData('hp') <= 0) this.destroyEnemy(enemy);
  }

  destroyEnemy(enemy) {
    this.addScore(enemy.getData('score') || 100);
    this.explode(enemy.x, enemy.y, 0.9);
    audio.playSfx('explosion');
    this.maybeDropPowerup(enemy.x, enemy.y);
    enemy.destroy();
  }

  hitMeteor(bullet, meteor) {
    if (meteor.y < 10) return; // idem : uniquement une fois à l'écran
    const dmg = bullet.getData('dmg') || BAL.bulletDmg;
    bullet.destroy();
    this.spawnHitSpark(meteor.x, meteor.y, 0xffcaa0);
    meteor.setData('hp', meteor.getData('hp') - dmg);
    if (meteor.getData('hp') <= 0) {
      this.addScore(meteor.getData('score') || 50);
      this.explode(meteor.x, meteor.y, 0.8, 0xffcaa0);
      audio.playSfx('explosion');
      meteor.destroy();
    }
  }

  hitBoss(a, b) {
    // IMPORTANT : pour un overlap groupe-vs-sprite (playerBullets vs boss),
    // Phaser passe les args dans l'ordre (sprite, membre) = (boss, bullet),
    // soit l'INVERSE de l'ordre attendu. On identifie donc le boss (=== this.boss)
    // et le projectile pour rester robuste. Sans ça, `bullet.destroy()` détruisait
    // le boss et `boss.getData('hp')` lisait le projectile (undefined).
    const boss = a === this.boss ? a : b;
    const bullet = a === this.boss ? b : a;
    // Capturer la position AVANT destroy (sinon bullet.x devient NaN -> émetteur
    // de particules à une position invalide, qui peut figer le rendu).
    const bx = bullet.x;
    const by = bullet.y;
    bullet.destroy();
    this.spawnHitSpark(bx, by, 0xffffff);
    // Boss INVULNÉRABLE pendant son entrée ET tant qu'il n'a pas commencé à
    // attaquer (il arrive, se met en place, puis lance sa 1re attaque -> à ce
    // moment seulement on peut le toucher). Évite aussi la mort instantanée.
    if (boss.getData('entering') || boss.getData('dying') || !boss.getData('attacking')) return;
    // Frames d'invulnérabilité : au plus 1 coup encaissé toutes les 40 ms.
    // Empêche qu'une rafale (plusieurs projectiles dans la même frame, ou tout
    // autre effet) vide la barre "en un seul coup".
    const now = this.time.now;
    if (now < (boss.getData('invulnUntil') || 0)) return;
    boss.setData('invulnUntil', now + 40);
    const dmg = bullet.getData('dmg') || BAL.bulletDmg;
    const hp = boss.getData('hp') - dmg;
    boss.setData('hp', hp);
    boss.setTint(0xffaaaa);
    this.time.delayedCall(50, () => boss.active && !boss.getData('dying') && boss.clearTint());
    this.updateBossBar();
    if (hp <= 0) this.defeatBoss(boss);
  }

  // NB : ces callbacks sont enregistres en overlap(source, this.player, ...),
  // donc Phaser passe (source, player). On identifie le joueur pour rester
  // robuste a l'ordre des arguments.
  playerHitByBullet(a, b) {
    const bullet = a === this.player ? b : a;
    bullet.destroy();
    this.loseLife();
  }

  playerHitByBody(a, b) {
    const other = a === this.player ? b : a; // ennemi, meteore ou boss
    if (other === this.boss) {
      this.loseLife();
      return;
    }
    // Detruit l'ennemi/meteore percute
    this.explode(other.x, other.y, 0.8);
    other.destroy();
    this.loseLife();
  }

  // ============================================================ POWER-UPS
  maybeDropPowerup(x, y) {
    if (Phaser.Math.FloatBetween(0, 1) > 0.09) return;
    this.dropPowerup(x, y);
  }

  dropPowerup(x, y, forceKind) {
    const roll = Phaser.Math.FloatBetween(0, 1);
    let kind = forceKind;
    if (!kind) {
      if (roll < 0.35) kind = 'spread';
      else if (roll < 0.65) kind = 'rapid';
      else if (roll < 0.9) kind = 'shield';
      else kind = 'life';
    }
    const map = { spread: 'pw_spread', rapid: 'pw_bolt', shield: 'pw_shield', life: 'pw_life' };
    const p = this.powerups.create(x, y, map[kind]).setScale(0.7);
    p.setDepth(16);
    p.setData('kind', kind);
    p.setVelocity(0, 90);
    this.tweens.add({ targets: p, scale: 0.82, duration: 500, yoyo: true, repeat: -1 });
  }

  collectPowerup(a, b) {
    // overlap(this.powerups, this.player, ...) -> args (powerup, player)
    const pw = a === this.player ? b : a;
    const player = a === this.player ? a : b;
    const kind = pw.getData('kind');
    pw.destroy();
    let label = '';
    if (kind === 'spread') {
      this.weaponLevel = Math.min(BAL.maxWeapon, this.weaponLevel + 1);
      label = `Tir  Niv.${this.weaponLevel}`;
      audio.playSfx('powerup');
    } else if (kind === 'rapid') {
      this.rapidUntil = this.time.now + BAL.rapidMs;
      label = 'Cadence accrue';
      audio.playSfx('powerup');
    } else if (kind === 'shield') {
      this.shieldUntil = this.time.now + BAL.shieldMs;
      this.shieldSprite.setVisible(true);
      label = 'Bouclier';
      audio.playSfx('shieldUp');
    } else if (kind === 'life') {
      this.lives = Math.min(5, this.lives + 1);
      this.refreshHUD();
      label = 'Vie +1';
      audio.playSfx('powerup');
    }
    this.floatText(player.x, player.y - 40, label, CSS.cyan);
  }

  // ============================================================ DEGATS JOUEUR
  loseLife() {
    if (GOD_MODE) return; // TEST : invincible, aucune vie perdue
    const now = this.time.now;
    if (now < this.invincUntil) return;
    // Bouclier actif : absorbe le coup
    if (now < this.shieldUntil) {
      this.shieldUntil = 0;
      this.shieldSprite.setVisible(false);
      this.invincUntil = now + 800;
      audio.playSfx('shieldDown');
      this.cameras.main.shake(150, 0.005);
      this.floatText(this.player.x, this.player.y - 40, 'Bouclier brisé', CSS.gold);
      this.blink(800);
      return;
    }
    this.lives--;
    this.refreshHUD();
    this.explode(this.player.x, this.player.y, 1.2);
    audio.playSfx('playerHit');
    this.cameras.main.shake(300, 0.01);
    this.cameras.main.flash(120, 120, 40, 60);
    // Perte d'un cran d'arme (moins punitif qu'une remise à zéro complète)
    this.weaponLevel = Math.max(1, this.weaponLevel - 1);
    this.rapidUntil = 0;
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    // Respawn invincible clignotant
    this.player.setPosition(W / 2, PLAYER_Y);
    this.invincUntil = now + BAL.invincMs;
    this.blink(BAL.invincMs);
  }

  blink(ms) {
    this.tweens.killTweensOf(this.player);
    this.player.setAlpha(1);
    const t = this.tweens.add({ targets: this.player, alpha: 0.25, duration: 120, yoyo: true, repeat: Math.floor(ms / 240) });
    t.on('complete', () => this.player.setAlpha(1));
  }

  // ============================================================ FIN DE NIVEAU
  defeatBoss(boss) {
    boss.setData('dying', true);
    this.bossActive = false;
    audio.stopMusic();
    // Serie d'explosions
    let n = 0;
    const timer = this.time.addEvent({
      delay: 180,
      repeat: 11,
      callback: () => {
        n++;
        this.explode(
          boss.x + Phaser.Math.Between(-70, 70),
          boss.y + Phaser.Math.Between(-70, 70),
          1.3,
          0xffd45d
        );
        audio.playSfx('bigExplosion');
        this.cameras.main.shake(160, 0.008);
      },
    });
    boss.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.tweens.add({ targets: boss, alpha: 0, scale: boss.scale * 1.3, duration: 2100, ease: 'Cubic.in' });
    this.time.delayedCall(2200, () => {
      boss.destroy();
      this.boss = null;
      this.bossBarBg.setVisible(false);
      this.bossBarFill.setVisible(false);
      this.bossName.setVisible(false);
      this.addScore(5000);
      this.levelClear();
    });
  }

  levelClear() {
    if (this.levelDone) return;
    this.levelDone = true;
    this.clearEnemyBullets();
    audio.playSfx('levelClear');

    if (this.levelNum >= TOTAL_LEVELS) {
      this.time.delayedCall(600, () => {
        this.cameras.main.fadeOut(600, 10, 10, 15);
        this.cameras.main.once('camerafadeoutcomplete', () =>
          this.scene.start('Victory', { score: this.score })
        );
      });
      return;
    }

    // Ecran "NIVEAU TERMINE"
    const panel = this.add.container(W / 2, H / 2).setDepth(1005);
    const bg = this.add.graphics();
    bg.fillStyle(0x0a0a0f, 0.86);
    bg.fillRoundedRect(-260, -140, 520, 280, 20);
    bg.lineStyle(1, COLORS.accent, 0.4);
    bg.strokeRoundedRect(-260, -140, 520, 280, 20);
    panel.add(bg);
    panel.add(
      this.add
        .text(0, -80, 'MONDE TERMINÉ', { fontFamily: FONTS.title, fontSize: '34px', fontStyle: '800', color: CSS.green })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(0, -34, `${this.cfg.name}`, { fontFamily: FONTS.body, fontSize: '16px', color: CSS.muted })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(0, 8, `Score : ${this.score.toLocaleString('fr-FR')}`, {
          fontFamily: FONTS.body,
          fontSize: '20px',
          fontStyle: '700',
          color: CSS.gold,
        })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(0, 44, `Vies restantes : ${this.lives}`, { fontFamily: FONTS.body, fontSize: '15px', color: CSS.text })
        .setOrigin(0.5)
    );
    panel.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 400, ease: 'Back.out' });

    // Bouton au-dessus du panneau (sinon il passait DERRIÈRE le fond semi-
    // transparent -> il paraissait grisé) et dans une teinte plus bleue.
    const nextBtn = makeButton(this, W / 2, H / 2 + 100, 'MONDE SUIVANT  ▶', () => this.nextLevel(), {
      width: 260,
      height: 54,
      color: 0x4f8bff,
      depth: 1010,
    });
    // Anti-clic accidentel : le joueur maintient souvent le clic pour tirer au
    // moment où le panneau s'ouvre. On n'active le bouton qu'après un court délai.
    nextBtn.zone.disableInteractive();
    this.time.delayedCall(650, () => {
      nextBtn.zone.setInteractive({ useHandCursor: true });
      this.input.keyboard.once('keydown-SPACE', () => this.nextLevel());
      this.input.keyboard.once('keydown-ENTER', () => this.nextLevel());
    });
  }

  nextLevel() {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(400, 10, 10, 15);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start('Transition', { level: this.levelNum + 1, score: this.score, lives: this.lives })
    );
  }

  gameOver() {
    if (this.levelDone) return;
    this.levelDone = true;
    audio.stopMusic();
    audio.playSfx('lose');
    this.player.setVisible(false);
    this.thruster.stop();
    this.explode(this.player.x, this.player.y, 1.6);
    this.time.delayedCall(1100, () => {
      this.cameras.main.fadeOut(500, 10, 10, 15);
      this.cameras.main.once('camerafadeoutcomplete', () =>
        this.scene.start('GameOver', { score: this.score, level: this.levelNum })
      );
    });
  }

  // ============================================================ EFFETS
  explode(x, y, scale = 1, tint = 0xffd45d) {
    const p = this.add.particles(x, y, 'spark', {
      speed: { min: 60, max: 260 * scale },
      lifespan: { min: 250, max: 600 },
      scale: { start: 1.4 * scale, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [tint, 0xffffff, 0xff7b4a],
      quantity: Math.round(18 * scale),
      emitting: false,
    });
    p.setDepth(25);
    p.explode(Math.round(18 * scale));
    this.time.delayedCall(650, () => p.destroy());
    // Onde de choc
    const ring = this.add.circle(x, y, 6, tint, 0).setStrokeStyle(2, tint, 0.8).setDepth(24);
    this.tweens.add({ targets: ring, radius: 40 * scale, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
  }

  spawnHitSpark(x, y, tint) {
    const p = this.add.particles(x, y, 'spark', {
      speed: { min: 30, max: 120 },
      lifespan: 200,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint,
      quantity: 5,
      emitting: false,
    });
    p.setDepth(25);
    p.explode(5);
    this.time.delayedCall(250, () => p.destroy());
  }

  floatText(x, y, txt, color) {
    const t = this.add
      .text(x, y, txt, { fontFamily: FONTS.body, fontSize: '15px', fontStyle: '700', color })
      .setOrigin(0.5)
      .setDepth(1003);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  addScore(v) {
    this.score += v;
    this.scoreText.setText(`SCORE  ${this.score.toLocaleString('fr-FR')}`);
  }

  // ============================================================ PAUSE
  togglePause() {
    if (this.levelDone) return;
    if (!this.paused) {
      this.paused = true;
      this.physics.pause();
      this.pauseOverlay = this.add.container(0, 0).setDepth(2000);
      const shade = this.add.graphics();
      shade.fillStyle(0x05050a, 0.75);
      shade.fillRect(0, 0, W, H);
      this.pauseOverlay.add(shade);
      this.pauseOverlay.add(
        this.add
          .text(W / 2, H / 2 - 90, 'PAUSE', {
            fontFamily: FONTS.title,
            fontSize: '52px',
            fontStyle: '800',
            color: '#ffffff',
          })
          .setOrigin(0.5)
      );
      const b1 = makeButton(this, W / 2, H / 2, 'REPRENDRE', () => this.togglePause(), { width: 240 });
      const b2 = makeButton(this, W / 2, H / 2 + 74, 'QUITTER', () => this.quitToMenu(), {
        width: 240,
        primary: false,
      });
      this.pauseOverlay.add([b1.g, b1.txt, b1.zone, b2.g, b2.txt, b2.zone]);
    } else {
      this.paused = false;
      this.physics.resume();
      if (this.pauseOverlay) this.pauseOverlay.destroy();
      this.pauseOverlay = null;
    }
  }

  quitToMenu() {
    this.paused = false;
    this.physics.resume();
    audio.stopMusic();
    this.scene.start('Menu');
  }

  cleanup() {
    // rien de special : les timers de scene sont nettoyes par Phaser
  }

  // ============================================================ UPDATE
  update(time, delta) {
    // Fonds
    this.bgFar.tilePositionY -= 0.35;
    this.bgNear.tilePositionY -= 0.9;
    this.decorPlanet.y += 0.18;
    this.decorPlanet.angle += 0.02;
    if (this.decorPlanet.y > H + 240) {
      this.decorPlanet.y = -240;
      this.decorPlanet.x = Phaser.Math.Between(120, W - 120);
    }

    if (this.paused || this.levelDone) return;

    // FILET DE SÉCURITÉ : une exception dans une frame ne doit JAMAIS figer tout
    // le jeu (écran gelé alors que la musique continue). On journalise et on
    // laisse la boucle d'animation continuer.
    try {
      this.updatePlayer(delta);
      this.updateEnemies(delta);
      if (this.bossActive) this.updateBoss(delta);
      this.cullBullets();

      // Bouclier visuel suit le joueur
      if (this.time.now < this.shieldUntil) {
        this.shieldSprite.setVisible(true).setPosition(this.player.x, this.player.y);
        this.shieldSprite.setAlpha(this.time.now > this.shieldUntil - 1500 ? 0.4 + 0.3 * Math.sin(time / 80) : 0.7);
      } else if (this.shieldSprite.visible) {
        this.shieldSprite.setVisible(false);
      }

      // Indicateur bonus
      const bits = [];
      if (this.weaponLevel > 1) bits.push(`Tir Niv.${this.weaponLevel}`);
      if (this.time.now < this.rapidUntil) bits.push('Cadence+');
      if (this.time.now < this.shieldUntil) bits.push('Bouclier');
      this.pwText.setText(bits.join('   '));
    } catch (e) {
      console.error('[Starfall] erreur ignorée dans update():', e);
    }
  }

  updatePlayer(delta) {
    const k = this.keys;
    // --- Deplacement clavier ---
    let vx = 0;
    let vy = 0;
    if (k.left.isDown || k.a.isDown || k.q.isDown) vx -= 1;
    if (k.right.isDown || k.d.isDown) vx += 1;
    if (k.up.isDown || k.w.isDown || k.z.isDown) vy -= 1;
    if (k.down.isDown || k.s.isDown) vy += 1;
    const usingKeys = vx !== 0 || vy !== 0;

    // --- Le pointeur pilote si : doigt appuye (tactile), OU souris ayant
    //     bougé récemment. Le clavier reste prioritaire des qu'on l'utilise. ---
    const p = this.pointer;
    const pointerDriving =
      !usingKeys && p.active && (p.down || (!p.isTouch && this.time.now - p.lastMove < 2000));

    if (usingKeys) {
      const len = Math.hypot(vx, vy) || 1;
      this.player.setVelocity((vx / len) * BAL.playerSpeed, (vy / len) * BAL.playerSpeed);
    } else if (pointerDriving) {
      // En tactile, on vise un peu au-dessus du doigt pour ne pas cacher le vaisseau.
      const targetY = p.isTouch ? p.y - 55 : p.y;
      const dx = p.x - this.player.x;
      const dy = targetY - this.player.y;
      if (Math.hypot(dx, dy) < 4) this.player.setVelocity(0, 0);
      else
        this.player.setVelocity(
          Phaser.Math.Clamp(dx * 12, -780, 780),
          Phaser.Math.Clamp(dy * 12, -780, 780)
        );
    } else {
      this.player.setVelocity(0, 0);
    }
    this.player.setAngle(Phaser.Math.Clamp(this.player.body.velocity.x * 0.02, -18, 18));

    // Tir UNIQUEMENT en maintenant : barre espace, clic gauche, ou doigt sur
    // l'écran (tactile). Plus de tir automatique permanent.
    if (this.keys.fire.isDown || this.pointer.down) this.fire();
  }

  updateEnemies(delta) {
    const dt = delta / 1000;
    this.enemies.getChildren().forEach((e) => {
      if (!e.active) return;
      const type = e.getData('type');
      let t = e.getData('t') + delta;
      e.setData('t', t);
      const speed = e.getData('speed');

      if (type === 'straight' || type === 'turret') {
        if (type === 'turret' && e.y >= 130) {
          // la tourelle se stabilise en haut
          e.y += 0 * dt;
        } else {
          e.y += speed * dt;
        }
      } else if (type === 'sine') {
        e.y += speed * dt;
        e.x = e.getData('baseX') + Math.sin((t / 1000) * e.getData('freq')) * e.getData('amp');
      } else if (type === 'ufo') {
        e.y += speed * dt;
        e.x = e.getData('baseX') + Math.sin((t / 1000) * 1.4) * 160;
        if (e.y > 130 && e.y < 320) {
          // reste un moment dans la zone haute
        }
      } else if (type === 'dive') {
        const dir = e.getData('dir') || 1;
        e.x += dir * speed * dt;
        e.y += Math.sin((t / 1000) * 2) * 60 * dt + 40 * dt;
      }

      // Tir ennemi
      let fireAt = e.getData('fireAt');
      if (t >= fireAt && e.y > 0 && e.y < H - 140) {
        e.setData('fireAt', t + e.getData('fireGap'));
        this.enemyFire(e);
      }

      // Sortie d'ecran
      if (e.y > H + 60 || e.x < -80 || e.x > W + 80) e.destroy();
    });

    // Meteores hors ecran
    this.meteors.getChildren().forEach((m) => {
      if (m.y > H + 80) m.destroy();
    });

    // Power-ups hors ecran
    this.powerups.getChildren().forEach((p) => {
      if (p.y > H + 40) p.destroy();
    });
  }

  enemyFire(e) {
    const type = e.getData('type');
    const bx = e.x;
    const by = e.y + 20;
    // Legere imprecision : les tirs ne sont pas parfaitement verrouilles sur
    // le joueur, ce qui laisse une chance de les esquiver.
    const jitter = () => Phaser.Math.FloatBetween(-0.11, 0.11);
    const aim = () => Phaser.Math.Angle.Between(bx, by, this.player.x, this.player.y) + jitter();
    audio.playSfx('enemyShoot');
    if (type === 'ufo') {
      const toP = aim();
      for (let i = -1; i <= 1; i++) this.fireEnemyBullet(bx, by, toP + i * 0.26, 190, 'laser_enemy');
    } else if (type === 'turret') {
      for (let i = 0; i < 2; i++)
        this.time.delayedCall(i * 160, () => e.active && this.fireEnemyBullet(e.x, e.y + 20, aim(), 210, 'laser_enemy'));
    } else {
      this.fireEnemyBullet(bx, by, aim(), 175, 'laser_enemy');
    }
  }

  cullBullets() {
    this.playerBullets.getChildren().forEach((b) => {
      if (b.y < -40 || b.y > H + 40 || b.x < -40 || b.x > W + 40) b.destroy();
    });
    this.enemyBullets.getChildren().forEach((b) => {
      if (b.y < -60 || b.y > H + 60 || b.x < -60 || b.x > W + 60) b.destroy();
    });
  }
}
