import Phaser from 'phaser';
import { gameState } from '../state/GameState';
import { pianoAudio } from '../audio/PianoAudio';

interface LevelCardInfo {
  level: number;
  title: string;
  subtitle: string;
  color: number;
}

const LEVELS: LevelCardInfo[] = [
  { level: 1, title: '1. Клавишный Вальс', subtitle: 'Цель: 15 нот ♪', color: 0xf4d48e },
  { level: 2, title: '2. Музыкальная Шкатулка', subtitle: 'Цель: 20 нот ♪', color: 0xf6b8d0 },
  { level: 3, title: '3. Звёздный Сад', subtitle: 'Цель: 25 нот ♪', color: 0xcab8f6 },
  { level: 4, title: '4. Большой Концерт', subtitle: 'Цель: 30 нот ♪', color: 0xf0939b },
  { level: 5, title: '5. Волшебный Бис', subtitle: 'Финал • Piano Hero 🎹', color: 0xffd56b },
];

export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super('LevelSelectScene');
  }

  create(): void {
    const { width, height } = this.scale;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2a1824, 0x3a1f34, 0x1b0f18, 0x241422, 1);
    bg.fillRect(0, 0, width, height);

    this.add
      .text(width / 2, 54, 'Выбор уровня', {
        fontFamily: 'Georgia, serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffe8b3',
      })
      .setOrigin(0.5);

    const cardW = 280;
    const cardH = 128;
    const positions = [
      { x: width / 2 - 310, y: 185 },
      { x: width / 2, y: 185 },
      { x: width / 2 + 310, y: 185 },
      { x: width / 2 - 160, y: 345 },
      { x: width / 2 + 160, y: 345 },
    ];

    LEVELS.forEach((info, idx) => {
      const pos = positions[idx];
      const unlocked = gameState.isLevelUnlocked(info.level);
      const stars = gameState.getStars(info.level);

      const card = this.add.container(pos.x, pos.y);
      const box = this.add.graphics();
      box.fillStyle(unlocked ? info.color : 0x4b3c46, unlocked ? 0.96 : 0.75);
      box.lineStyle(3, unlocked ? 0xd89f3c : 0x735c6b, 1);
      box.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);
      box.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);

      const titleTxt = this.add
        .text(0, -28, info.title, {
          fontSize: '19px',
          fontStyle: 'bold',
          color: unlocked ? '#3d1e17' : '#bfa8b6',
        })
        .setOrigin(0.5);

      const subTxt = this.add
        .text(
          0,
          2,
          unlocked
            ? info.subtitle
            : info.level === 5
            ? '🔒 Пройдите уровни 1–4'
            : '🔒 Пройдите предыдущий',
          {
            fontSize: '15px',
            color: unlocked ? '#5e3226' : '#9c8694',
          }
        )
        .setOrigin(0.5);

      const starStr =
        '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
      const starsTxt = this.add
        .text(0, 34, unlocked ? starStr : '', {
          fontSize: '22px',
          color: '#b86814',
        })
        .setOrigin(0.5);

      card.add([box, titleTxt, subTxt, starsTxt]);
      if (unlocked) {
        card.setSize(cardW, cardH);
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => card.setScale(0.96));
        card.on('pointerup', () => {
          card.setScale(1);
          pianoAudio.unlock();
          pianoAudio.playPianoNote('E5', 0.35, 0.22);
          if (info.level === 5) {
            this.scene.start('PianoHeroScene');
          } else {
            this.scene.start('PlatformerScene', { level: info.level });
          }
        });
        card.on('pointerout', () => card.setScale(1));
      }
    });

    // Back button
    const back = this.add.container(115, height - 48);
    const backBg = this.add.graphics();
    backBg.fillStyle(0xfbe7c6, 1);
    backBg.lineStyle(2.5, 0xb87e30, 1);
    backBg.fillRoundedRect(-75, -22, 150, 44, 14);
    backBg.strokeRoundedRect(-75, -22, 150, 44, 14);
    const backTxt = this.add
      .text(0, 0, '← Меню', {
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#4e2518',
      })
      .setOrigin(0.5);
    back.add([backBg, backTxt]);
    back.setSize(150, 44);
    back.setInteractive({ useHandCursor: true });
    back.on('pointerup', () => this.scene.start('MainMenuScene'));
  }
}
