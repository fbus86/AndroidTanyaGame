import Phaser from 'phaser';
import { registerGameTextures } from '../graphics/TextureFactory';
import { pianoAudio } from '../audio/PianoAudio';
import { gameState } from '../state/GameState';

export class MainMenuScene extends Phaser.Scene {
  private settingsOverlay?: Phaser.GameObjects.Container;
  private muteBadge?: Phaser.GameObjects.Text;
  private floatingNotes: Array<{
    sprite: Phaser.GameObjects.Image;
    vx: number;
    vy: number;
    phase: number;
  }> = [];

  constructor() {
    super('MainMenuScene');
  }

  create(): void {
    registerGameTextures(this);
    pianoAudio.stopMelody();
    this.floatingNotes = [];

    const { width, height } = this.scale;

    // 1. Approved Main Menu Reference Artwork as full-screen base
    const bgImg = this.add.image(width / 2, height / 2, 'menu_ref');
    bgImg.setDisplaySize(width, height);

    // Subtle living breathing motion on the menu scene (gentle zoom pulse)
    this.tweens.add({
      targets: bgImg,
      scaleX: bgImg.scaleX * 1.012,
      scaleY: bgImg.scaleY * 1.012,
      duration: 3800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 2. Animated glowing overlay of Tanya playing / swaying gently
    const tanyaGlow = this.add
      .ellipse(260, height * 0.45, 220, 290, 0xffe49e, 0.08)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: tanyaGlow,
      alpha: 0.18,
      scaleX: 1.08,
      scaleY: 1.05,
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 3. Animated satin shimmer wave flowing across the parlor
    const ribbon = this.add.graphics().setDepth(3);
    let ribbonT = 0;
    this.time.addEvent({
      delay: 30,
      loop: true,
      callback: () => {
        ribbonT += 0.045;
        ribbon.clear();
        ribbon.lineStyle(8, 0xffd1dc, 0.22);
        ribbon.beginPath();
        for (let x = 30; x <= 560; x += 20) {
          const y = 265 + Math.sin(x * 0.015 + ribbonT) * 26;
          if (x === 30) ribbon.moveTo(x, y);
          else ribbon.lineTo(x, y);
        }
        ribbon.strokePath();
      },
    });

    // 4. Twinkling sparkles across the scene
    for (let i = 0; i < 20; i++) {
      const sp = this.add
        .image(
          Phaser.Math.Between(30, width - 30),
          Phaser.Math.Between(25, height - 25),
          'sparkle'
        )
        .setScale(Phaser.Math.FloatBetween(0.35, 0.9))
        .setAlpha(Phaser.Math.FloatBetween(0.15, 0.7))
        .setDepth(4);

      this.tweens.add({
        targets: sp,
        y: sp.y - Phaser.Math.Between(20, 50),
        alpha: { from: 0.1, to: 0.85 },
        scale: sp.scale * 1.25,
        duration: Phaser.Math.Between(1800, 3600),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: Phaser.Math.Between(0, 1400),
      });
    }

    // 5. Rising musical notes from Tanya's piano keys
    this.time.addEvent({
      delay: 650,
      loop: true,
      callback: () => {
        const key = Math.random() < 0.28 ? 'note_treble' : 'note_eighth';
        const note = this.add
          .image(Phaser.Math.Between(320, 480), height * 0.56, key)
          .setScale(Phaser.Math.FloatBetween(0.5, 0.88))
          .setAlpha(0.9)
          .setDepth(5);

        this.tweens.add({
          targets: note,
          x: note.x + Phaser.Math.Between(-55, 65),
          y: note.y - Phaser.Math.Between(140, 240),
          angle: Phaser.Math.Between(-22, 22),
          alpha: 0,
          duration: 2400,
          ease: 'Sine.easeOut',
          onComplete: () => note.destroy(),
        });
      },
    });

    // 6. Drifting ambient notes across the whole screen
    for (let i = 0; i < 10; i++) {
      const sprite = this.add
        .image(
          Phaser.Math.Between(20, width - 20),
          Phaser.Math.Between(20, height - 20),
          i % 3 === 0 ? 'note_treble' : 'note_eighth'
        )
        .setScale(Phaser.Math.FloatBetween(0.45, 0.8))
        .setAlpha(Phaser.Math.FloatBetween(0.28, 0.65))
        .setDepth(5);

      this.floatingNotes.push({
        sprite,
        vx: Phaser.Math.FloatBetween(14, 28),
        vy: Phaser.Math.FloatBetween(-12, -24),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    // 7. Interactive Hitboxes aligned directly over the painted buttons in menu_ref.jpg
    // "ИГРАТЬ" button — starts from Level 1 (use "УРОВНИ" to jump to any unlocked level)
    this.createOverlayButton(width * 0.805, height * 0.555, 276, 86, () => {
      pianoAudio.unlock();
      pianoAudio.playPianoNote('C5', 0.45, 0.24);
      this.scene.start('PlatformerScene', { level: 1 });
    });

    // "УРОВНИ" button
    this.createOverlayButton(width * 0.805, height * 0.73, 210, 60, () => {
      pianoAudio.unlock();
      pianoAudio.playPianoNote('E5', 0.4, 0.22);
      this.scene.start('LevelSelectScene');
    });

    // Sound circle button
    this.createOverlayButton(width * 0.768, height * 0.875, 62, 62, () => {
      gameState.soundEnabled = !gameState.soundEnabled;
      this.updateMuteBadge();
      if (gameState.soundEnabled) {
        pianoAudio.unlock();
        pianoAudio.playPianoNote('G4', 0.4, 0.22);
      }
    });

    this.muteBadge = this.add
      .text(width * 0.785, height * 0.85, '✕', {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ff4757',
        stroke: '#ffffff',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(12);
    this.updateMuteBadge();

    // Settings gear circle button
    this.createOverlayButton(width * 0.848, height * 0.875, 62, 62, () => {
      pianoAudio.unlock();
      pianoAudio.playPianoNote('A4', 0.35, 0.2);
      this.openSettingsModal();
    });
  }

  private updateMuteBadge(): void {
    if (this.muteBadge) {
      this.muteBadge.setVisible(!gameState.soundEnabled);
    }
  }

  private createOverlayButton(
    x: number,
    y: number,
    w: number,
    h: number,
    onClick: () => void
  ): void {
    const zone = this.add
      .rectangle(x, y, w, h, 0xffeaa7, 0)
      .setDepth(10)
      .setInteractive({ useHandCursor: true });

    zone.on('pointerover', () => {
      zone.setFillStyle(0xffeaa7, 0.16);
    });
    zone.on('pointerout', () => {
      zone.setFillStyle(0xffeaa7, 0);
    });
    zone.on('pointerdown', () => {
      zone.setFillStyle(0xffd56b, 0.28);
    });
    zone.on('pointerup', () => {
      zone.setFillStyle(0xffeaa7, 0);
      onClick();
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const { width, height } = this.scale;
    for (const item of this.floatingNotes) {
      item.phase += dt * 2;
      item.sprite.x += item.vx * dt;
      item.sprite.y += item.vy * dt + Math.sin(item.phase) * 0.25;
      if (item.sprite.x > width + 30) item.sprite.x = -30;
      if (item.sprite.y < -30) item.sprite.y = height + 30;
    }
  }

  private openSettingsModal(): void {
    if (this.settingsOverlay) {
      this.settingsOverlay.destroy();
    }
    const { width, height } = this.scale;
    const container = this.add.container(0, 0).setDepth(50);

    const dim = this.add
      .rectangle(width / 2, height / 2, width, height, 0x0e070e, 0.72)
      .setInteractive();

    const panel = this.add.graphics();
    panel.fillStyle(0xfff7e6, 1);
    panel.lineStyle(4, 0xd89f3c, 1);
    panel.fillRoundedRect(width / 2 - 260, height / 2 - 175, 520, 350, 24);
    panel.strokeRoundedRect(width / 2 - 260, height / 2 - 175, 520, 350, 24);

    const title = this.add
      .text(width / 2, height / 2 - 130, 'Настройки', {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#5a281d',
      })
      .setOrigin(0.5);

    const joyLabel = this.add.text(
      width / 2 - 220,
      height / 2 - 60,
      'Отображать кнопки джойстика',
      {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#4a251c',
      }
    );

    const joyHint = this.add.text(
      width / 2 - 220,
      height / 2 - 32,
      'Если скрыть, касания всё равно работают!',
      {
        fontSize: '14px',
        color: '#8a5a4e',
      }
    );

    const joyBtn = this.createTogglePill(
      width / 2 + 165,
      height / 2 - 42,
      gameState.showTouchControls,
      (newVal) => {
        gameState.showTouchControls = newVal;
        pianoAudio.playPianoNote(newVal ? 'E5' : 'C4', 0.3, 0.2);
      }
    );

    const sndLabel = this.add.text(
      width / 2 - 220,
      height / 2 + 30,
      'Звук пианино и эффекты',
      {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#4a251c',
      }
    );

    const sndBtn = this.createTogglePill(
      width / 2 + 165,
      height / 2 + 40,
      gameState.soundEnabled,
      (newVal) => {
        gameState.soundEnabled = newVal;
        this.updateMuteBadge();
        if (newVal) {
          pianoAudio.unlock();
          pianoAudio.playPianoNote('G4', 0.35, 0.22);
        }
      }
    );

    const closeBg = this.add.graphics();
    closeBg.fillStyle(0xf6c95b, 1);
    closeBg.lineStyle(3, 0xa86b24, 1);
    closeBg.fillRoundedRect(width / 2 - 95, height / 2 + 97, 190, 50, 16);
    closeBg.strokeRoundedRect(width / 2 - 95, height / 2 + 97, 190, 50, 16);
    const closeTxt = this.add
      .text(width / 2, height / 2 + 122, 'ГОТОВО', {
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#4e2518',
      })
      .setOrigin(0.5);

    const closeZone = this.add
      .rectangle(width / 2, height / 2 + 122, 190, 50, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    closeZone.on('pointerup', () => {
      container.destroy();
      this.settingsOverlay = undefined;
    });

    container.add([
      dim,
      panel,
      title,
      joyLabel,
      joyHint,
      joyBtn,
      sndLabel,
      sndBtn,
      closeBg,
      closeTxt,
      closeZone,
    ]);
    this.settingsOverlay = container;
  }

  private createTogglePill(
    x: number,
    y: number,
    initial: boolean,
    onChange: (val: boolean) => void
  ): Phaser.GameObjects.Container {
    let value = initial;
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const txt = this.add
      .text(0, 0, value ? 'ВКЛ' : 'ВЫКЛ', {
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const redraw = () => {
      bg.clear();
      bg.fillStyle(value ? 0x4ca66d : 0x9e7d7b, 1);
      bg.fillRoundedRect(-52, -20, 104, 40, 20);
      txt.setText(value ? 'ВКЛ' : 'ВЫКЛ');
    };
    redraw();

    c.add([bg, txt]);
    c.setSize(104, 40);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      value = !value;
      redraw();
      onChange(value);
    });
    return c;
  }
}
