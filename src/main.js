import Phaser from 'phaser';
import audio from './audio/AudioManager.js';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import TransitionScene from './scenes/TransitionScene.js';
import GameScene from './scenes/GameScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import VictoryScene from './scenes/VictoryScene.js';

const config = {
  type: Phaser.AUTO,
  backgroundColor: '#0a0a0f',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    parent: 'game',
    width: 950,
    height: 750,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  render: { pixelArt: false, antialias: true },
  scene: [BootScene, MenuScene, CreditsScene, TransitionScene, GameScene, GameOverScene, VictoryScene],
};

const game = new Phaser.Game(config);

if (typeof window !== 'undefined') {
  window.SpaceFighter = game;
  window.SpaceFighterAudio = audio;
}

export default game;
