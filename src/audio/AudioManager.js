// Audio 100 % Web Audio : musique procedurale (composee) + bruitages fournis (.ogg).
// Deux bus : musicBus (coupe par le bouton ♪) et sfxBus (toujours actif).
// Themes : 'menu' (calme), 'game' (energique, intensite croissante par monde),
// 'boss' (tendu et rapide). Les .ogg Kenney sont decodes et joues sur le sfxBus.

const SFX_FILES = {
  laser1: 'game/assets/sfx/sfx_laser1.ogg',
  laser2: 'game/assets/sfx/sfx_laser2.ogg',
  zap: 'game/assets/sfx/sfx_zap.ogg',
  twoTone: 'game/assets/sfx/sfx_twoTone.ogg',
  shieldUp: 'game/assets/sfx/sfx_shieldUp.ogg',
  shieldDown: 'game/assets/sfx/sfx_shieldDown.ogg',
  lose: 'game/assets/sfx/sfx_lose.ogg',
};

class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.musicEcho = null;
    this.buffers = {};
    this.noise = null;
    this.musicOn = true;
    this.requestedTheme = null;
    this.requestedIntensity = 0;
    this.currentTheme = null;
    this.timer = null;
    this.step = 0;
    this.nodes = [];
  }

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.78; // musique remontée (elle était masquée par les SFX)
    this.musicBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.7; // SFX baissés pour laisser respirer la musique
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;
    const makeup = this.ctx.createGain();
    makeup.gain.value = 1.15;
    this.sfxBus.connect(comp);
    comp.connect(makeup);
    makeup.connect(this.master);

    this.musicEcho = this.makeEcho(0.28, 0.34, 0.28, this.musicBus);
    this.loadSamples();
  }

  makeEcho(time, feedbackVol, wetVol, out) {
    const send = this.ctx.createGain();
    const delay = this.ctx.createDelay(1);
    delay.delayTime.value = time;
    const fb = this.ctx.createGain();
    fb.gain.value = feedbackVol;
    const wet = this.ctx.createGain();
    wet.gain.value = wetVol;
    send.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(out);
    return send;
  }

  async loadSamples() {
    for (const [name, url] of Object.entries(SFX_FILES)) {
      if (this.buffers[name]) continue;
      try {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(arr);
      } catch (e) {
        // .ogg indisponible : on retombera sur les SFX procedurales
      }
    }
  }

  unlock() {
    this.ensure();
    if (!this.ctx) return;
    const go = () => {
      if (this.musicOn && this.requestedTheme) this.startTheme(this.requestedTheme, this.requestedIntensity);
    };
    if (this.ctx.state === 'suspended') this.ctx.resume().then(go);
    else go();
  }

  setMusicOn(on) {
    this.musicOn = on;
    if (!on) {
      this.stopMusic();
      if (this.musicBus) this.musicBus.gain.setValueAtTime(0, this.ctx.currentTime);
    } else {
      this.ensure();
      if (!this.ctx) return;
      if (this.musicBus) this.musicBus.gain.setValueAtTime(0.55, this.ctx.currentTime);
      const go = () => {
        if (this.requestedTheme) this.startTheme(this.requestedTheme, this.requestedIntensity);
      };
      if (this.ctx.state === 'suspended') this.ctx.resume().then(go);
      else go();
    }
  }

  // theme: 'menu'|'game'|'boss' ; intensity 0..1 (progression des mondes)
  playTheme(name, intensity = 0) {
    this.requestedTheme = name;
    this.requestedIntensity = intensity;
    if (!this.musicOn) return;
    this.ensure();
    if (!this.ctx) return;
    if (this.ctx.state === 'running') this.startTheme(name, intensity);
  }

  startTheme(name, intensity = 0) {
    this.stopMusic();
    this.currentTheme = name;
    this.intensity = intensity;
    this.step = 0;
    let interval;
    if (name === 'menu') interval = 260;
    else if (name === 'boss') interval = 125;
    else interval = 150 - Math.round(intensity * 25); // 150 -> 125 ms selon monde
    this.tick();
    this.timer = setInterval(() => this.tick(), interval);
  }

  stopMusic() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const n of this.nodes) {
      try {
        n.stop();
      } catch (e) {
        /* deja stoppe */
      }
    }
    this.nodes = [];
    this.currentTheme = null;
  }

  tick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.currentTheme === 'menu') this.menuStep();
    else if (this.currentTheme === 'game') this.gameStep();
    else if (this.currentTheme === 'boss') this.bossStep();
    this.step++;
  }

  // ---- MENU : nappe synthwave douce + arpege lent -------------------------
  menuStep() {
    const s = this.step % 32;
    const t = this.ctx.currentTime + 0.03;
    if (s % 8 === 0) {
      const chords = [
        [110.0, 164.81, 220.0, 329.63],
        [98.0, 146.83, 196.0, 293.66],
        [130.81, 196.0, 261.63, 392.0],
        [87.31, 130.81, 174.61, 261.63],
      ];
      const ch = chords[(this.step / 8) % chords.length | 0];
      for (const f of ch) this.pad(f, t, 2.4, 0.035);
    }
    const arp = [440, 523.25, 659.25, 523.25, 587.33, 659.25, 880, 659.25];
    this.blip(arp[s % arp.length], t, 0.24, 0.03, 'triangle', { bus: 'music', echo: true });
  }

  // ---- GAME : groove de COMBAT — batterie qui pousse, basse gallopante,
  //      mélodie héroïque sur Am–F–C–G. S'intensifie avec le monde. ---------
  gameStep() {
    const t = this.ctx.currentTime + 0.02;
    const s = this.step % 16; // position dans la mesure
    const bar = ((this.step / 16) | 0) % 4; // mesure 0..3
    const I = this.intensity || 0;

    const roots = [110.0, 87.31, 130.81, 98.0]; // Am - F - C - G
    const root = roots[bar];

    // Basse gallopante + sous-octave sur les temps forts (du poids)
    const gallop = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1];
    if (gallop[s]) this.blip(root, t, 0.12, 0.15 + I * 0.05, 'sawtooth', { bus: 'music', filter: 750 + I * 550 });
    if (s % 4 === 0) this.blip(root / 2, t, 0.22, 0.11, 'triangle', { bus: 'music' });

    // Batterie : kick 4-on-the-floor, caisse claire en contretemps, hats
    if (s % 4 === 0) this.kick(t, 'music');
    if (s === 4 || s === 12) this.snare(t);
    this.hat(t, s % 2 ? 0.024 : 0.012);

    // Mélodie de combat (4 mesures, 0 = silence)
    const A4 = 440, B4 = 493.88, C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880;
    const leads = [
      [E5, 0, 0, C5, D5, 0, E5, 0, A4, 0, C5, 0, E5, 0, D5, 0],
      [F5, 0, 0, E5, C5, 0, A4, 0, C5, 0, F5, 0, E5, 0, C5, 0],
      [E5, 0, 0, G5, E5, 0, C5, 0, D5, 0, E5, 0, G5, 0, A5, 0],
      [D5, 0, 0, B4, G5, 0, D5, 0, B4, 0, D5, 0, G5, 0, D5, 0],
    ];
    const note = leads[bar][s];
    if (note) {
      this.blip(note, t, 0.16, 0.055 + I * 0.03, 'square', { bus: 'music', echo: true });
      if (I > 0.3) this.blip(note / 2, t, 0.14, 0.02, 'triangle', { bus: 'music' }); // corps
    }
  }

  // ---- BOSS : epique, mineur, martial et tendu ----------------------------
  bossStep() {
    const t = this.ctx.currentTime + 0.02;
    const s = this.step % 16;
    const bar = (this.step / 16) | 0;

    // Basse en doubles-croches martelantes (gallop metal) sur Mi mineur
    const roots = [82.41, 73.42, 87.31, 61.74]; // Em, D, F, B (progression sombre)
    const root = roots[bar % roots.length] / 2;
    const gallop = [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1];
    if (gallop[s]) {
      this.blip(root, t, 0.1, 0.24, 'sawtooth', { bus: 'music', filter: 1100 });
      this.blip(root * 2, t, 0.08, 0.08, 'square', { bus: 'music' });
    }

    // Batterie soutenue : kick sur chaque temps, caisse claire sur 4 et 12
    if (s % 4 === 0) this.kick(t, 'music');
    if (s === 4 || s === 12) this.snare(t);
    this.hat(t, s % 2 ? 0.028 : 0.014);

    // Accord de puissance tenu au debut de mesure (power chord = quinte)
    if (s === 0) {
      const rr = roots[bar % roots.length];
      this.powerChord(rr, t, 1.0, 0.07);
    }

    // Lead heroique/menacant : arpege rapide qui monte
    const lead = [
      659.25, 987.77, 659.25, 783.99, 987.77, 0, 880, 987.77,
      1174.66, 987.77, 880, 783.99, 659.25, 0, 622.25, 587.33,
    ];
    if (lead[s]) {
      this.blip(lead[s], t, 0.14, 0.07, 'square', { bus: 'music', echo: true, filter: 3500 });
      this.blip(lead[s] / 2, t, 0.12, 0.03, 'triangle', { bus: 'music' });
    }
  }

  // Accord de puissance (fondamentale + quinte + octave, filtre qui s'ouvre)
  powerChord(root, t, dur, vol) {
    for (const mult of [1, 1.5, 2]) {
      for (const det of [1, 1.007]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = root * mult * det;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(500, t);
        f.frequency.linearRampToValueAtTime(2600, t + 0.08);
        f.frequency.exponentialRampToValueAtTime(700, t + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.setValueAtTime(vol, t + dur - 0.15);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(f);
        f.connect(g);
        g.connect(this.musicBus);
        osc.start(t);
        osc.stop(t + dur + 0.05);
        this.track(osc);
      }
    }
  }

  // Caisse claire : bruit filtre + court transitoire tonal
  snare(t) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    src.start(t);
    src.stop(t + 0.16);
    this.track(src);
  }

  // ---- primitives synth ---------------------------------------------------
  pad(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    osc.type = freq < 120 ? 'triangle' : 'sine';
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.4);
    g.gain.setValueAtTime(vol, t + dur - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    g.connect(this.musicEcho);
    osc.start(t);
    osc.stop(t + dur + 0.1);
    this.track(osc);
  }

  blip(freq, t, dur, vol, type = 'square', opts = {}) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(opts.glideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (opts.filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.filter;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    const out = opts.bus === 'music' ? this.musicBus : this.sfxBus;
    g.connect(out);
    if (opts.echo) g.connect(this.musicEcho);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    this.track(osc);
  }

  kick(t, bus = 'sfx') {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(bus === 'music' ? this.musicBus : this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.13);
    this.track(osc);
  }

  hat(t, vol) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicBus);
    src.start(t);
    src.stop(t + 0.04);
    this.track(src);
  }

  track(node) {
    this.nodes.push(node);
    node.onended = () => {
      this.nodes = this.nodes.filter((n) => n !== node);
    };
  }

  getNoise() {
    if (!this.noise) {
      const len = Math.floor((this.ctx.sampleRate || 44100) * 1);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    return this.noise;
  }

  noiseBurst(t, dur, vol, type, f0, f1, q = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.1);
    this.track(src);
  }

  playSample(name, vol = 1) {
    if (!this.ctx || !this.buffers[name]) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.sfxBus);
    src.start();
    return true;
  }

  // ---- SFX de jeu (echantillons fournis + fallback procedural) ------------
  playSfx(kind) {
    this.ensure();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const t = this.ctx.currentTime + 0.005;
    switch (kind) {
      case 'shoot':
        if (!this.playSample('laser1', 0.2)) this.blip(880, t, 0.12, 0.09, 'square', { glideTo: 440 });
        break;
      case 'shootBoss':
        if (!this.playSample('laser2', 0.22)) this.blip(300, t, 0.16, 0.1, 'sawtooth', { glideTo: 160 });
        break;
      case 'enemyShoot':
        this.blip(320, t, 0.14, 0.06, 'sawtooth', { glideTo: 180 });
        break;
      case 'hit':
        if (!this.playSample('zap', 0.35)) this.blip(200, t, 0.1, 0.2, 'square', { glideTo: 90 });
        break;
      case 'explosion':
        this.explosion(t, 1);
        break;
      case 'bigExplosion':
        this.explosion(t, 1.6);
        break;
      case 'powerup':
        if (!this.playSample('twoTone', 0.5)) {
          this.blip(523, t, 0.1, 0.12, 'square');
          this.blip(784, t + 0.08, 0.16, 0.12, 'square');
        }
        break;
      case 'shieldUp':
        if (!this.playSample('shieldUp', 0.5)) this.blip(400, t, 0.3, 0.12, 'sine', { glideTo: 900 });
        break;
      case 'shieldDown':
        if (!this.playSample('shieldDown', 0.5)) this.blip(500, t, 0.3, 0.12, 'sine', { glideTo: 150 });
        break;
      case 'playerHit':
        this.explosion(t, 1.3);
        if (!this.playSample('shieldDown', 0.4)) {
          /* fallback deja couvert par explosion */
        }
        break;
      case 'lose':
        if (!this.playSample('lose', 0.7)) this.dirge(t);
        else this.dirge(t + 0.1);
        break;
      case 'levelClear':
        this.fanfare(t);
        break;
      case 'victory':
        this.fanfare(t);
        this.fanfare(t + 0.9);
        break;
      case 'click':
        this.blip(520, t, 0.08, 0.1, 'triangle');
        break;
      default:
        break;
    }
  }

  explosion(t, power = 1) {
    this.blip(160, t, 0.5 * power, 0.4, 'sine', { glideTo: 30 });
    this.noiseBurst(t, 0.55 * power, 0.4, 'lowpass', 3200, 80);
    this.blip(110, t + 0.02, 0.4 * power, 0.18, 'sawtooth', { glideTo: 32 });
    for (let i = 0; i < 4; i++) {
      const dt = 0.03 + i * 0.045 + Math.random() * 0.02;
      this.noiseBurst(t + dt, 0.05, 0.12, 'bandpass', 900 + Math.random() * 1600, 500, 2);
    }
  }

  fanfare(t) {
    const brass = (freqs, tt, dur, vol) => {
      for (const f of freqs) {
        for (const det of [1, 1.006]) {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = f * det;
          const filt = this.ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(700, tt);
          filt.frequency.linearRampToValueAtTime(2400, tt + 0.06);
          filt.frequency.exponentialRampToValueAtTime(900, tt + dur);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, tt);
          g.gain.linearRampToValueAtTime(vol / freqs.length, tt + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
          osc.connect(filt);
          filt.connect(g);
          g.connect(this.sfxBus);
          osc.start(tt);
          osc.stop(tt + dur + 0.05);
          this.track(osc);
        }
      }
    };
    brass([261.63, 329.63, 392], t, 0.2, 0.4);
    brass([293.66, 392, 440], t + 0.22, 0.2, 0.4);
    brass([349.23, 440, 523.25, 659.25], t + 0.46, 1.0, 0.45);
    [659.25, 783.99, 1046.5].forEach((f, i) =>
      this.blip(f, t + 0.7 + i * 0.09, 0.3, 0.06, 'triangle', { echo: false })
    );
  }

  dirge(t) {
    this.blip(90, t, 1.0, 0.4, 'sine', { glideTo: 26 });
    this.noiseBurst(t, 0.8, 0.25, 'lowpass', 500, 40);
    [196, 174.61, 146.83].forEach((f, i) => {
      this.blip(f, t + 0.25 + i * 0.35, 0.4, 0.14, 'sawtooth', { glideTo: f * 0.9 });
    });
  }
}

const audio = new AudioManager();
export default audio;
