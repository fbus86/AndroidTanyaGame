import Phaser from 'phaser';
import { pianoAudio } from '../audio/PianoAudio';
import { registerGameTextures } from '../graphics/TextureFactory';

interface Orbit3DItem {
  obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  angle: number;
  radius: number;
  baseY: number;
  bobAmp: number;
  bobSpeed: number;
  orbitSpeed: number;
  baseScale: number;
  tumbleSpeed: number;
}

export class FinaleScene extends Phaser.Scene {
  private score = 0;
  private stars = 3;
  private spinPhase = 0;
  private orbitItems: Orbit3DItem[] = [];
  private floorRings: Array<{ ring: Phaser.GameObjects.Ellipse; phase: number }> = [];

  constructor() {
    super('FinaleScene');
  }

  init(data: { score?: number; stars?: number }): void {
    this.score = data?.score ?? 0;
    this.stars = data?.stars ?? 3;
  }

  create(): void {
    registerGameTextures(this);
    this.orbitItems = [];
    this.floorRings = [];
    this.spinPhase = 0;

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height * 0.54;

    // 1. Play the exact classical melody ("Für Elise") from Level 5
    pianoAudio.playFurEliseFinale();

    // 2. Concert hall backdrop + volumetric golden spotlight
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1f0c24, 0x2c1334, 0x100716, 0x180a1c, 1);
    bg.fillRect(0, 0, width, height);
    this.add
      .image(width / 2, height / 2, 'level1_bg')
      .setDisplaySize(width, height)
      .setAlpha(0.38);

    const spotlight = this.add.graphics().setDepth(2);
    spotlight.fillStyle(0xffdf7a, 0.16);
    spotlight.fillTriangle(cx, -20, cx - 220, height, cx + 220, height);
    spotlight.fillStyle(0xffeaa7, 0.12);
    spotlight.fillTriangle(cx, -20, cx - 120, height, cx + 120, height);

    // 3. Pseudo-3D Stage Floor with expanding golden rings
    const stageFloor = this.add.ellipse(cx, cy + 122, 420, 96, 0x3b182c, 0.72).setDepth(3);
    stageFloor.setStrokeStyle(3, 0xffd56b, 0.55);

    for (let i = 0; i < 3; i++) {
      const ring = this.add
        .ellipse(cx, cy + 122, 160, 40, 0xffd56b, 0)
        .setStrokeStyle(2.5, 0xffe49e, 0.6)
        .setDepth(4);
      this.floorRings.push({ ring, phase: i / 3 });
    }

    // 4. Pseudo-3D Helical Orbiting Notes, Treble Clefs, Piano Keys & Sparkles across the whole screen
    const total = 42;
    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2;
      let obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
      let baseScale = 1;
      let tumbleSpeed = 0;

      if (i % 5 === 0) {
        // Pseudo-3D extruded piano key tile
        const keyContainer = this.add.container(cx, cy);
        const side = this.add.rectangle(3, 4, 22, 52, 0xc89b4b).setStrokeStyle(1, 0x8f6622);
        const face = this.add
          .rectangle(0, 0, 22, 52, i % 10 === 0 ? 0xfff9eb : 0x261a28)
          .setStrokeStyle(2, 0xffd56b);
        keyContainer.add([side, face]);
        obj = keyContainer;
        baseScale = 0.95;
        tumbleSpeed = 1.2;
      } else {
        const tex =
          i % 4 === 0 ? 'note_treble' : i % 2 === 0 ? 'note_eighth' : 'sparkle';
        obj = this.add.image(cx, cy, tex);
        baseScale = tex === 'sparkle' ? 0.95 : 1.1;
      }

      this.orbitItems.push({
        obj,
        angle,
        radius: Phaser.Math.Between(90, 440),
        baseY: Phaser.Math.Between(-180, 165),
        bobAmp: Phaser.Math.Between(16, 36),
        bobSpeed: Phaser.Math.FloatBetween(1.1, 2.2),
        orbitSpeed: Phaser.Math.FloatBetween(0.7, 1.3),
        baseScale,
        tumbleSpeed,
      });
    }

    // 6. Celebration Header & Return Button
    this.add
      .text(cx, 50, '✨ Браво, Таня! Симфония исполнена! ✨', {
        fontFamily: 'Georgia, serif',
        fontSize: '33px',
        fontStyle: 'bold',
        color: '#ffe8b3',
        stroke: '#2e1018',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(400);

    const starStr = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);
    this.add
      .text(cx, 94, `${starStr}   •   Очки финала: ${this.score}`, {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffdf8e',
        stroke: '#2e1018',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(400);

    const menuBtn = this.add
      .text(cx, height - 42, 'В главное меню ♪', {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#f6c95b',
        padding: { x: 24, y: 11 },
      })
      .setOrigin(0.5)
      .setDepth(400)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerup', () => {
      pianoAudio.stopMelody();
      this.scene.start('MainMenuScene');
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.spinPhase += dt * 2.8;

    const cx = this.scale.width / 2;
    const cy = this.scale.height * 0.52;
    const fov = 520;

    // 1. Expanding 3D perspective stage rings
    for (const fr of this.floorRings) {
      fr.phase = (fr.phase + dt * 0.35) % 1;
      const s = 0.6 + fr.phase * 1.85;
      fr.ring.setScale(s, s);
      fr.ring.setAlpha((1 - fr.phase) * 0.65);
    }

    // 3. True 3D perspective projection for orbiting notes & piano keys
    for (const item of this.orbitItems) {
      item.angle += item.orbitSpeed * dt;
      const x3d = Math.cos(item.angle) * item.radius;
      const z3d = Math.sin(item.angle) * item.radius; // -radius (front) .. +radius (back)
      const y3d =
        item.baseY + Math.sin(this.spinPhase * item.bobSpeed + item.angle) * item.bobAmp;

      const persp = fov / (fov + z3d);
      const sx = cx + x3d * persp;
      const sy = cy + y3d * persp;

      item.obj.setPosition(sx, sy);
      item.obj.setScale(item.baseScale * persp);
      item.obj.setDepth(Math.round(50 - z3d * 0.15));
      item.obj.setAlpha(Phaser.Math.Clamp(0.35 + (persp - 0.65) * 1.15, 0.35, 1));

      if (item.tumbleSpeed > 0) {
        item.obj.angle += item.tumbleSpeed * 45 * dt;
      }
    }
  }
}
