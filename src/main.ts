import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { PlatformerScene } from './scenes/PlatformerScene';
import { PianoHeroScene } from './scenes/PianoHeroScene';
import { FinaleScene } from './scenes/FinaleScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 960,
  height: 540,
  backgroundColor: '#1a1018',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 980 },
      debug: false,
    },
  },
  scene: [
    BootScene,
    MainMenuScene,
    LevelSelectScene,
    PlatformerScene,
    PianoHeroScene,
    FinaleScene,
  ],
};

new Phaser.Game(config);
