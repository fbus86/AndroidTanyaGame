import Phaser from 'phaser';
import { registerGameTextures } from '../graphics/TextureFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, 'Загрузка «Мелодии Тани»...', {
        fontFamily: 'Georgia, serif',
        fontSize: '26px',
        color: '#ffe8b3',
      })
      .setOrigin(0.5);

    this.load.image('menu_ref', 'assets/menu_ref.jpg');
    this.load.image('tanya_ref', 'assets/tanya_ref.jpg');
    this.load.image('tanya_sheet', 'assets/tanya_sheet.jpg');
    this.load.image('level1_bg', 'assets/level1_bg.jpg');
    this.load.image('level2_bg', 'assets/level2_bg.jpg');
  }

  create(): void {
    registerGameTextures(this);
    this.scene.start('MainMenuScene');
  }
}
