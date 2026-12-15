import Phaser from 'phaser';
import { gameState } from '../state/GameState';

export class TouchJoystick {
  private scene: Phaser.Scene;
  private baseCircle: Phaser.GameObjects.Arc;
  private knobCircle: Phaser.GameObjects.Arc;
  private jumpCircle: Phaser.GameObjects.Arc;
  private jumpLabel: Phaser.GameObjects.Text;

  private joyPointerId: number | null = null;
  private joyOriginX = 120;
  private joyOriginY = 430;
  private maxRadius = 52;

  public axisX = 0; // -1 .. 1
  private jumpQueued = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const { width, height } = scene.scale;
    this.joyOriginX = 125;
    this.joyOriginY = height - 105;

    const visible = gameState.showTouchControls;
    const baseAlpha = visible ? 0.28 : 0;
    const knobAlpha = visible ? 0.45 : 0;

    // Semi-transparent joystick visuals (still functional even when alpha = 0!)
    this.baseCircle = scene.add
      .circle(this.joyOriginX, this.joyOriginY, this.maxRadius, 0xffffff, baseAlpha)
      .setStrokeStyle(3, 0xffdf8e, visible ? 0.55 : 0)
      .setScrollFactor(0)
      .setDepth(100);

    this.knobCircle = scene.add
      .circle(this.joyOriginX, this.joyOriginY, 24, 0xffdf8e, knobAlpha)
      .setStrokeStyle(2, 0xffffff, visible ? 0.7 : 0)
      .setScrollFactor(0)
      .setDepth(101);

    // Semi-transparent Jump button on right
    const jumpX = width - 110;
    const jumpY = height - 105;
    this.jumpCircle = scene.add
      .circle(jumpX, jumpY, 46, 0xffffff, baseAlpha)
      .setStrokeStyle(3, 0xffdf8e, visible ? 0.6 : 0)
      .setScrollFactor(0)
      .setDepth(100);

    this.jumpLabel = scene.add
      .text(jumpX, jumpY, '▲', {
        fontSize: '28px',
        color: '#fff3c4',
      })
      .setOrigin(0.5)
      .setAlpha(visible ? 0.75 : 0)
      .setScrollFactor(0)
      .setDepth(101);

    scene.input.addPointer(2);

    scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Ignore top HUD area
      if (pointer.y < 75) return;

      if (pointer.x < width * 0.5 && this.joyPointerId === null) {
        this.joyPointerId = pointer.id;
        this.updateJoystick(pointer.x, pointer.y);
      } else if (pointer.x >= width * 0.5) {
        this.jumpQueued = true;
        if (gameState.showTouchControls) {
          this.jumpCircle.setScale(0.92);
        }
      }
    });

    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.joyPointerId && pointer.isDown) {
        this.updateJoystick(pointer.x, pointer.y);
      }
    });

    const releasePointer = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.joyPointerId) {
        this.joyPointerId = null;
        this.axisX = 0;
        this.knobCircle.setPosition(this.joyOriginX, this.joyOriginY);
      } else if (pointer.x >= width * 0.5) {
        this.jumpCircle.setScale(1);
      }
    };

    scene.input.on('pointerup', releasePointer);
    scene.input.on('pointercancel', releasePointer);
  }

  private updateJoystick(px: number, py: number): void {
    const dx = px - this.joyOriginX;
    const dy = py - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);

    const kx = this.joyOriginX + Math.cos(angle) * clamped;
    const ky = this.joyOriginY + Math.sin(angle) * clamped;
    this.knobCircle.setPosition(kx, ky);

    const rawX = (kx - this.joyOriginX) / this.maxRadius;
    this.axisX = Math.abs(rawX) < 0.14 ? 0 : rawX;
  }

  public consumeJump(): boolean {
    if (this.jumpQueued) {
      this.jumpQueued = false;
      return true;
    }
    return false;
  }

  public refreshVisibility(): void {
    const visible = gameState.showTouchControls;
    this.baseCircle.setFillStyle(0xffffff, visible ? 0.28 : 0);
    this.baseCircle.setStrokeStyle(3, 0xffdf8e, visible ? 0.55 : 0);
    this.knobCircle.setFillStyle(0xffdf8e, visible ? 0.45 : 0);
    this.knobCircle.setStrokeStyle(2, 0xffffff, visible ? 0.7 : 0);
    this.jumpCircle.setFillStyle(0xffffff, visible ? 0.28 : 0);
    this.jumpCircle.setStrokeStyle(3, 0xffdf8e, visible ? 0.6 : 0);
    this.jumpLabel.setAlpha(visible ? 0.75 : 0);
  }

  public destroy(): void {
    this.baseCircle.destroy();
    this.knobCircle.destroy();
    this.jumpCircle.destroy();
    this.jumpLabel.destroy();
    this.scene.input.off('pointerdown');
    this.scene.input.off('pointermove');
    this.scene.input.off('pointerup');
    this.scene.input.off('pointercancel');
  }
}
