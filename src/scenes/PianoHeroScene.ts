import Phaser from 'phaser';
import { FUR_ELISE_EXCERPT, pianoAudio } from '../audio/PianoAudio';
import { registerGameTextures } from '../graphics/TextureFactory';
import { gameState } from '../state/GameState';

interface PianoKeyDef {
  note: string;
  isBlack: boolean;
  centerX: number;
  width: number;
  kbHint: string;
  rect: Phaser.GameObjects.Rectangle;
}

interface FallingNote {
  note: string;
  targetTime: number;
  laneX: number;
  isBlack: boolean;
  tile: Phaser.GameObjects.Container;
  hit: boolean;
  missed: boolean;
}

const WHITE_KEYS = [
  { note: 'C4', kb: 'A' },
  { note: 'D4', kb: 'S' },
  { note: 'E4', kb: 'D' },
  { note: 'F4', kb: 'F' },
  { note: 'G4', kb: 'G' },
  { note: 'A4', kb: 'H' },
  { note: 'B4', kb: 'J' },
  { note: 'C5', kb: 'K' },
  { note: 'D5', kb: 'L' },
  { note: 'E5', kb: ';' },
];

const BLACK_KEYS: Array<{ note: string; afterWhiteIndex: number; kb: string }> = [
  { note: 'C#4', afterWhiteIndex: 0, kb: 'W' },
  { note: 'D#4', afterWhiteIndex: 1, kb: 'E' },
  { note: 'F#4', afterWhiteIndex: 3, kb: 'T' },
  { note: 'G#4', afterWhiteIndex: 4, kb: 'Y' },
  { note: 'A#4', afterWhiteIndex: 5, kb: 'U' },
  { note: 'C#5', afterWhiteIndex: 7, kb: 'O' },
  { note: 'D#5', afterWhiteIndex: 8, kb: 'P' },
];

// Comfortable tempo multiplier so players have time to read and tap each note
const TEMPO_SCALE = 1.85;

export class PianoHeroScene extends Phaser.Scene {
  private keysMap = new Map<string, PianoKeyDef>();
  private fallingNotes: FallingNote[] = [];
  private elapsedSec = 0;
  private hitLineY = 365;
  private spawnLeadSec = 3.5;
  private scrollSpeed = 88;
  private songEndTime = 35;

  private score = 0;
  private combo = 0;
  private hitsCount = 0;
  private totalNotes = FUR_ELISE_EXCERPT.length;
  private finished = false;

  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private refPortrait!: Phaser.GameObjects.Image;

  constructor() {
    super('PianoHeroScene');
  }

  create(): void {
    registerGameTextures(this);
    this.keysMap.clear();
    this.fallingNotes = [];
    this.elapsedSec = 0;
    this.score = 0;
    this.combo = 0;
    this.hitsCount = 0;
    this.finished = false;

    const { width, height } = this.scale;
    const kbTop = 365;
    this.hitLineY = kbTop;
    this.scrollSpeed = (this.hitLineY - 55) / this.spawnLeadSec;

    // 1. Concert Stage Background with User's Reference Image of Tanya at the Grand Piano
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x210d1b, 0x2e1226, 0x130812, 0x180a16, 1);
    bg.fillRect(0, 0, width, height);

    this.refPortrait = this.add
      .image(width / 2, 195, 'tanya_ref')
      .setDisplaySize(540, 375)
      .setAlpha(0.72)
      .setDepth(1);

    // Subtle dark vignette over the reference so falling notes are crystal clear
    const vignette = this.add.graphics().setDepth(2);
    vignette.fillStyle(0x160914, 0.36);
    vignette.fillRect(0, 0, width, kbTop);

    // 2. Build Real Piano Keyboard at bottom
    const kbWidth = 760;
    const startX = (width - kbWidth) / 2;
    const whiteW = kbWidth / WHITE_KEYS.length;
    const whiteH = height - kbTop - 12;
    const blackW = whiteW * 0.58;
    const blackH = whiteH * 0.6;

    const lanes = this.add.graphics().setDepth(3);

    // White keys
    WHITE_KEYS.forEach((wk, i) => {
      const cx = startX + i * whiteW + whiteW / 2;
      lanes.lineStyle(1, 0xffe8b3, 0.14);
      lanes.lineBetween(cx, 55, cx, kbTop);

      const rect = this.add
        .rectangle(cx, kbTop + whiteH / 2, whiteW - 4, whiteH, 0xfffcf2, 1)
        .setStrokeStyle(2, 0x8e7c6e)
        .setDepth(10)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(cx, kbTop + whiteH - 18, wk.note, {
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#6b5344',
        })
        .setOrigin(0.5)
        .setDepth(11);

      this.keysMap.set(wk.note, {
        note: wk.note,
        isBlack: false,
        centerX: cx,
        width: whiteW - 6,
        kbHint: wk.kb,
        rect,
      });

      rect.on('pointerdown', () => this.triggerKey(wk.note));
    });

    // Black keys (positioned accurately between white keys)
    BLACK_KEYS.forEach((bk) => {
      const cx = startX + (bk.afterWhiteIndex + 1) * whiteW;
      lanes.lineStyle(1, 0xff8fc7, 0.16);
      lanes.lineBetween(cx, 55, cx, kbTop);

      const rect = this.add
        .rectangle(cx, kbTop + blackH / 2, blackW, blackH, 0x241926, 1)
        .setStrokeStyle(2, 0x6b5070)
        .setDepth(15)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(cx, kbTop + blackH - 16, bk.note, {
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f7d6e6',
        })
        .setOrigin(0.5)
        .setDepth(16);

      this.keysMap.set(bk.note, {
        note: bk.note,
        isBlack: true,
        centerX: cx,
        width: blackW,
        kbHint: bk.kb,
        rect,
      });

      rect.on('pointerdown', () => this.triggerKey(bk.note));
    });

    // Hit target line across top of piano
    const hitLine = this.add.graphics().setDepth(9);
    hitLine.lineStyle(4, 0xffd56b, 0.9);
    hitLine.lineBetween(startX, kbTop, startX + kbWidth, kbTop);

    // 3. Create Falling Note Tiles from "Für Elise" (with relaxed tempo)
    let maxTarget = 0;
    for (const ev of FUR_ELISE_EXCERPT) {
      const keyDef = this.keysMap.get(ev.note);
      if (!keyDef) continue;

      const targetTime = ev.timeSec * TEMPO_SCALE + 1.4;
      if (targetTime > maxTarget) maxTarget = targetTime;

      const tile = this.add.container(keyDef.centerX, -100).setDepth(12);
      const tileW = keyDef.isBlack ? keyDef.width - 2 : keyDef.width - 10;
      const tileH = 38;
      const bgTile = this.add.graphics();
      bgTile.fillStyle(keyDef.isBlack ? 0xff6ea8 : 0xffd55a, 0.96);
      bgTile.lineStyle(2.5, 0xffffff, 0.95);
      bgTile.fillRoundedRect(-tileW / 2, -tileH / 2, tileW, tileH, 10);
      bgTile.strokeRoundedRect(-tileW / 2, -tileH / 2, tileW, tileH, 10);

      const lbl = this.add
        .text(0, 0, ev.note, {
          fontSize: '14px',
          fontStyle: 'bold',
          color: keyDef.isBlack ? '#ffffff' : '#4a2314',
        })
        .setOrigin(0.5);

      tile.add([bgTile, lbl]);
      tile.setVisible(false);

      this.fallingNotes.push({
        note: ev.note,
        targetTime,
        laneX: keyDef.centerX,
        isBlack: keyDef.isBlack,
        tile,
        hit: false,
        missed: false,
      });
    }
    this.songEndTime = maxTarget + 1.4;

    // 4. Keyboard support for PC testing
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const k = event.key.toUpperCase();
      for (const def of this.keysMap.values()) {
        if (def.kbHint === k || (def.kbHint === ';' && event.key === ';')) {
          this.triggerKey(def.note);
          break;
        }
      }
    });

    // 5. HUD
    this.add
      .text(width / 2, 26, 'Уровень 5 (Финал): «Волшебный Бис» — К Элизе ♪', {
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffe8b3',
        stroke: '#210d1b',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.scoreText = this.add
      .text(24, 26, `Ноты: 0 / ${this.totalNotes}  •  Очки: 0`, {
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd56b',
        stroke: '#210d1b',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(20);

    this.comboText = this.add
      .text(24, 54, 'Комбо: 0', {
        fontSize: '16px',
        color: '#ff9ec7',
        stroke: '#210d1b',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(20);

    this.feedbackText = this.add
      .text(width / 2, 58, 'Нажимайте на клавиши, когда нота дойдёт до линии!', {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff1d0',
        stroke: '#210d1b',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(20);

    const menuBtn = this.add
      .text(width - 20, 26, '☰ Меню', {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#fbe7c6',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(1, 0.5)
      .setDepth(25)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerup', () => this.scene.start('LevelSelectScene'));
  }

  update(_time: number, delta: number): void {
    if (this.finished) return;
    this.elapsedSec += delta / 1000;

    let allDone = true;
    for (const fn of this.fallingNotes) {
      if (fn.hit || fn.missed) continue;
      allDone = false;

      const dtToHit = fn.targetTime - this.elapsedSec;
      const y = this.hitLineY - dtToHit * this.scrollSpeed;

      if (y > -40 && y < this.hitLineY + 55) {
        fn.tile.setVisible(true);
        fn.tile.y = y;
      }

      if (dtToHit < -0.45) {
        fn.missed = true;
        fn.tile.setVisible(false);
        this.combo = 0;
        this.comboText.setText('Комбо: 0');
      }
    }

    if (allDone && this.elapsedSec >= this.songEndTime) {
      this.evaluateFinaleResult();
    }
  }

  private triggerKey(noteName: string): void {
    if (this.finished) return;
    pianoAudio.unlock();
    pianoAudio.playPianoNote(noteName, 0.65, 0.28);

    const keyDef = this.keysMap.get(noteName);
    if (keyDef) {
      keyDef.rect.setFillStyle(keyDef.isBlack ? 0xff7eb3 : 0xffe484);
      this.time.delayedCall(160, () => {
        keyDef.rect.setFillStyle(keyDef.isBlack ? 0x241926 : 0xfffcf2);
      });
    }

    // Subtle pulse on Tanya's reference portrait
    this.tweens.add({
      targets: this.refPortrait,
      alpha: 0.86,
      duration: 110,
      yoyo: true,
    });

    // Check matching falling note within forgiving hit window
    let best: FallingNote | null = null;
    let bestDist = 999;
    for (const fn of this.fallingNotes) {
      if (fn.hit || fn.missed || fn.note !== noteName) continue;
      const dist = Math.abs(fn.targetTime - this.elapsedSec);
      if (dist <= 0.45 && dist < bestDist) {
        best = fn;
        bestDist = dist;
      }
    }

    if (best) {
      best.hit = true;
      best.tile.setVisible(false);
      this.hitsCount += 1;
      this.combo += 1;
      const pts = bestDist < 0.18 ? 100 : 60;
      this.score += pts + Math.min(this.combo * 5, 50);

      this.scoreText.setText(`Ноты: ${this.hitsCount} / ${this.totalNotes}  •  Очки: ${this.score}`);
      this.comboText.setText(`Комбо: ${this.combo}`);
      this.feedbackText.setText(bestDist < 0.18 ? '✨ Идеально!' : '♪ Хорошо!');

      for (let i = 0; i < 5; i++) {
        const sp = this.add
          .image(best.laneX, this.hitLineY, 'sparkle')
          .setScale(0.7)
          .setDepth(25);
        this.tweens.add({
          targets: sp,
          x: best.laneX + Phaser.Math.Between(-35, 35),
          y: this.hitLineY - Phaser.Math.Between(30, 75),
          alpha: 0,
          duration: 380,
          onComplete: () => sp.destroy(),
        });
      }
    }
  }

  private evaluateFinaleResult(): void {
    this.finished = true;
    const minRequired = Math.ceil(this.totalNotes * 0.5);

    if (this.hitsCount < minRequired) {
      this.showRetryModal(minRequired);
      return;
    }

    const ratio = this.hitsCount / Math.max(1, this.totalNotes);
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.65 ? 2 : 1;
    gameState.completeLevel(5, stars);

    this.time.delayedCall(600, () => {
      this.scene.start('FinaleScene', { score: this.score, stars });
    });
  }

  private showRetryModal(minRequired: number): void {
    const { width, height } = this.scale;
    this.add
      .rectangle(width / 2, height / 2, width, height, 0x120812, 0.78)
      .setDepth(40)
      .setInteractive();

    const box = this.add.graphics().setDepth(41);
    box.fillStyle(0xfff7e6, 1);
    box.lineStyle(4, 0xd89f3c, 1);
    box.fillRoundedRect(width / 2 - 230, height / 2 - 135, 460, 270, 24);
    box.strokeRoundedRect(width / 2 - 230, height / 2 - 135, 460, 270, 24);

    this.add
      .text(width / 2, height / 2 - 82, 'Симфония не сыграна!', {
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#5a281d',
      })
      .setOrigin(0.5)
      .setDepth(42);

    this.add
      .text(
        width / 2,
        height / 2 - 24,
        `Сыграно нот: ${this.hitsCount} из ${this.totalNotes}\nДля победы нужно минимум ${minRequired} нот.`,
        {
          fontSize: '18px',
          align: 'center',
          color: '#6b3a2e',
        }
      )
      .setOrigin(0.5)
      .setDepth(42);

    const retryBtn = this.add
      .text(width / 2, height / 2 + 56, '↻ Сыграть снова', {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#f6c95b',
        padding: { x: 22, y: 11 },
      })
      .setOrigin(0.5)
      .setDepth(43)
      .setInteractive({ useHandCursor: true });

    retryBtn.on('pointerup', () => this.scene.restart());

    const menuBtn = this.add
      .text(width / 2, height / 2 + 106, 'В меню уровней', {
        fontSize: '16px',
        color: '#7a4b3e',
      })
      .setOrigin(0.5)
      .setDepth(43)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerup', () => this.scene.start('LevelSelectScene'));
  }
}
