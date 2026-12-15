import Phaser from 'phaser';
import { PLATFORMER_LEVELS, LevelDefinition } from '../levels/PlatformerLevels';
import { TouchJoystick } from '../controls/TouchJoystick';
import { pianoAudio } from '../audio/PianoAudio';
import { gameState } from '../state/GameState';
import { registerGameTextures } from '../graphics/TextureFactory';

interface MovingPlatformState {
  sprite: Phaser.Physics.Arcade.Image;
  prevX: number;
  prevY: number;
}

export class PlatformerScene extends Phaser.Scene {
  private levelDef!: LevelDefinition;
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
  };
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private joystick!: TouchJoystick;

  private movingPlatforms: MovingPlatformState[] = [];
  private notesCollected = 0;
  private noteIndex = 0;
  private lives = 3;
  private jumpsLeft = 2;
  private wasOnGround = false;
  private isHurtCooldown = false;
  private portalUnlocked = false;
  private levelFinished = false;

  private noteHudText!: Phaser.GameObjects.Text;
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private goalPiano!: Phaser.Physics.Arcade.Image;
  private goalGlow!: Phaser.GameObjects.Arc;
  private runAnimTimer = 0;
  private runFrame = 0;
  private lastSafeX = 140;
  private lastSafeY = 395;
  private respawnFreezeUntil = 0;

  constructor() {
    super('PlatformerScene');
  }

  init(data: { level?: number }): void {
    const lvlNum = data?.level ?? 1;
    this.levelDef = PLATFORMER_LEVELS[lvlNum] ?? PLATFORMER_LEVELS[1];
  }

  create(): void {
    registerGameTextures(this);
    this.movingPlatforms = [];
    this.notesCollected = 0;
    this.noteIndex = 0;
    this.lives = 3;
    this.jumpsLeft = 2;
    this.wasOnGround = false;
    this.isHurtCooldown = false;
    this.portalUnlocked = false;
    this.levelFinished = false;
    this.heartIcons = [];
    this.lastSafeX = this.levelDef.spawn.x;
    this.lastSafeY = this.levelDef.spawn.y;
    this.respawnFreezeUntil = 0;

    const { width, height } = this.scale;
    const worldW = this.levelDef.worldWidth;

    this.physics.world.setBounds(0, 0, worldW, height + 180);
    this.cameras.main.setBounds(0, 0, worldW, height);

    // 1. Background & Girly Musical Decor
    this.drawBackground(worldW, height);

    // 2. Static Platforms
    const staticPlatforms = this.physics.add.staticGroup();
    for (const p of this.levelDef.platforms) {
      const plat = staticPlatforms.create(p.x, p.y, p.tex) as Phaser.Physics.Arcade.Image;
      plat.refreshBody();
    }

    // 3. Moving Platforms
    const movingGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });
    for (const mp of this.levelDef.movingPlatforms) {
      const sprite = movingGroup.create(mp.x, mp.y, mp.tex) as Phaser.Physics.Arcade.Image;
      sprite.setImmovable(true);
      (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      this.movingPlatforms.push({ sprite, prevX: mp.x, prevY: mp.y });

      this.tweens.add({
        targets: sprite,
        x: mp.x + mp.dx,
        y: mp.y + mp.dy,
        duration: mp.durationMs,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 4. Bounce Pads (Pink Silk Bows)
    const bounceGroup = this.physics.add.staticGroup();
    for (const b of this.levelDef.bounces) {
      const bow = bounceGroup.create(b.x, b.y, 'bounce_bow') as Phaser.Physics.Arcade.Image;
      bow.refreshBody();
    }

    // 5. Collectible Notes
    const notesGroup = this.physics.add.group({ allowGravity: false });
    for (const n of this.levelDef.notes) {
      const tex = n.treble ? 'note_treble' : 'note_eighth';
      const note = notesGroup.create(n.x, n.y, tex) as Phaser.Physics.Arcade.Image;
      note.setData('value', n.treble ? 3 : 1);
      note.setData('treble', Boolean(n.treble));
      this.tweens.add({
        targets: note,
        y: n.y - 8,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: (n.x % 5) * 150,
      });
    }

    // 6. Dissonance Hazards
    const hazardGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const h of this.levelDef.hazards) {
      const haz = hazardGroup.create(h.x, h.y, 'hazard_ink') as Phaser.Physics.Arcade.Image;
      haz.setCircle(14, 7, 7);
      if (h.patrolDx) {
        this.tweens.add({
          targets: haz,
          x: h.x + h.patrolDx,
          duration: 1700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // 7. Grand Piano Goal Portal
    this.goalGlow = this.add
      .circle(this.levelDef.goal.x, this.levelDef.goal.y - 10, 74, 0xffd56b, 0.14)
      .setDepth(2);
    this.goalPiano = this.physics.add
      .staticImage(this.levelDef.goal.x, this.levelDef.goal.y - 18, 'goal_piano')
      .setScale(0.75)
      .setAlpha(0.6)
      .setDepth(3);
    this.goalPiano.refreshBody();

    // 8. Tanya Player (using extracted high-res painted sprite)
    this.player = this.physics.add
      .sprite(this.levelDef.spawn.x, this.levelDef.spawn.y, 'tanya_idle')
      .setScale(0.65)
      .setDepth(10);
    this.player.setCollideWorldBounds(false);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(38, 122);
    body.setOffset((this.player.width - 38) / 2, 14);

    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);

    // Colliders & Overlaps
    this.physics.add.collider(this.player, staticPlatforms, (_playerObj, platObj) => {
      const pBody = this.player.body as Phaser.Physics.Arcade.Body;
      const plat = platObj as Phaser.Physics.Arcade.Image;
      if (pBody.blocked.down || pBody.touching.down) {
        this.lastSafeX = plat.x;
        this.lastSafeY = plat.y - 78;
      }
    });
    this.physics.add.collider(this.player, movingGroup);

    this.physics.add.overlap(this.player, bounceGroup, (_p, bowObj) => {
      const bow = bowObj as Phaser.Physics.Arcade.Image;
      const pBody = this.player.body as Phaser.Physics.Arcade.Body;
      if (pBody.velocity.y >= -60) {
        pBody.setVelocityY(-650);
        this.jumpsLeft = 1;
        pianoAudio.playBounce();
        this.tweens.add({
          targets: bow,
          scaleY: 0.65,
          duration: 90,
          yoyo: true,
        });
        this.spawnSparkles(bow.x, bow.y - 10, 5);
      }
    });

    this.physics.add.overlap(this.player, notesGroup, (_p, noteObj) => {
      const note = noteObj as Phaser.Physics.Arcade.Image;
      const val = (note.getData('value') as number) || 1;
      const isTreble = Boolean(note.getData('treble'));
      this.spawnSparkles(note.x, note.y, isTreble ? 8 : 4);
      note.destroy();

      this.notesCollected += val;
      this.noteIndex += 1;
      pianoAudio.playCollectNote(this.noteIndex, isTreble);
      this.updateNoteHud();
    });

    this.physics.add.overlap(this.player, hazardGroup, () => {
      this.handlePlayerHurt();
    });

    this.physics.add.overlap(this.player, this.goalPiano, () => {
      if (this.portalUnlocked && !this.levelFinished) {
        this.finishLevel();
      }
    });

    // 9. Controls (Keyboard + Semi-transparent Joystick)
    this.cursors = this.input.keyboard?.createCursorKeys();
    if (this.input.keyboard) {
      this.wasd = {
        left: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      };
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    }
    this.joystick = new TouchJoystick(this);

    // 10. HUD
    this.createHud(width);
  }

  update(_time: number, delta: number): void {
    if (this.levelFinished) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;

    // Carry player along with moving platform if standing on it
    for (const mp of this.movingPlatforms) {
      const dx = mp.sprite.x - mp.prevX;
      const dy = mp.sprite.y - mp.prevY;
      mp.prevX = mp.sprite.x;
      mp.prevY = mp.sprite.y;

      const mpBody = mp.sprite.body as Phaser.Physics.Arcade.Body;
      const onThisPlatform =
        body.blocked.down &&
        Math.abs(body.bottom - mpBody.top) <= 10 &&
        this.player.x >= mpBody.left - 18 &&
        this.player.x <= mpBody.right + 18;

      if (onThisPlatform) {
        this.player.x += dx;
        this.player.y += dy;
      }
    }

    const onGround = body.blocked.down || body.touching.down;
    if (onGround && !this.wasOnGround) {
      this.jumpsLeft = 2;
    }
    this.wasOnGround = onGround;

    // Horizontal movement (keyboard + virtual joystick)
    let moveX = this.joystick.axisX;
    if (this.cursors?.left.isDown || this.wasd?.left.isDown) moveX = -1;
    else if (this.cursors?.right.isDown || this.wasd?.right.isDown) moveX = 1;

    if (this.time.now < this.respawnFreezeUntil) {
      moveX = 0;
    }

    const speed = 265;
    body.setVelocityX(moveX * speed);

    if (moveX < -0.1) this.player.setFlipX(true);
    else if (moveX > 0.1) this.player.setFlipX(false);

    // Jump / Double Jump
    const keyJump =
      (this.cursors && Phaser.Input.Keyboard.JustDown(this.cursors.up)) ||
      (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.up)) ||
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey));
    const touchJump = this.joystick.consumeJump();

    if ((keyJump || touchJump) && this.jumpsLeft > 0) {
      const isDouble = !onGround && this.jumpsLeft === 1;
      body.setVelocityY(isDouble ? -460 : -500);
      this.jumpsLeft -= 1;
      pianoAudio.playJump(isDouble);
      if (isDouble) {
        this.spawnSparkles(this.player.x, this.player.y + 30, 6);
      }
    }

    // Sprite Pose Animation
    if (!onGround) {
      this.player.setTexture('tanya_jump');
    } else if (Math.abs(moveX) > 0.15) {
      this.runAnimTimer += delta;
      if (this.runAnimTimer > 150) {
        this.runAnimTimer = 0;
        this.runFrame = (this.runFrame + 1) % 2;
      }
      this.player.setTexture(this.runFrame === 0 ? 'tanya_run1' : 'tanya_run2');
    } else {
      this.player.setTexture('tanya_idle');
    }

    // Fall out of bounds
    if (this.player.y > this.scale.height + 120) {
      this.handlePlayerHurt(true);
    }
  }

  private drawBackground(worldW: number, height: number): void {
    const bgKey =
      this.levelDef.level === 2 || this.levelDef.level === 3 ? 'level2_bg' : 'level1_bg';
    const tint =
      this.levelDef.level === 3
        ? 0x9b88e8
        : this.levelDef.level === 4
        ? 0xe890a8
        : 0xffffff;

    // Parallax painted concept-art background
    const screenW = this.scale.width;
    for (let x = 0; x < worldW; x += screenW) {
      const img = this.add
        .image(x + screenW / 2, height / 2, bgKey)
        .setDisplaySize(screenW, height)
        .setScrollFactor(0.35)
        .setTint(tint)
        .setDepth(0);
      if ((x / screenW) % 2 === 1) {
        img.setFlipX(true);
      }
    }

    // Soft atmospheric overlay so foreground platforms, notes & Tanya pop cleanly
    const overlay = this.add.graphics().setScrollFactor(0).setDepth(1);
    overlay.fillStyle(this.levelDef.bgTop, 0.36);
    overlay.fillRect(0, 0, screenW, height);

    // Decorative sparkles along level
    for (let x = 140; x < worldW; x += 200) {
      this.add
        .image(x, Phaser.Math.Between(65, 220), 'sparkle')
        .setScrollFactor(0.6)
        .setAlpha(0.45)
        .setScale(Phaser.Math.FloatBetween(0.5, 1.05))
        .setDepth(2);
    }
  }

  private createHud(width: number): void {
    // Top bar pill
    const hudBg = this.add.graphics().setScrollFactor(0).setDepth(90);
    hudBg.fillStyle(0x1f0f1a, 0.65);
    hudBg.lineStyle(2, 0xffd56b, 0.6);
    hudBg.fillRoundedRect(14, 12, 155, 44, 14);
    hudBg.strokeRoundedRect(14, 12, 155, 44, 14);

    this.noteHudText = this.add
      .text(28, 34, `♪ ${this.notesCollected} / ${this.levelDef.targetNotes}`, {
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffe599',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(91);

    // Hearts
    for (let i = 0; i < 3; i++) {
      const heart = this.add
        .image(198 + i * 32, 34, 'heart_full')
        .setScrollFactor(0)
        .setDepth(91);
      this.heartIcons.push(heart);
    }

    // Level name
    this.add
      .text(width * 0.56, 34, this.levelDef.name, {
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff1d0',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(91);

    // Menu / Exit button
    const menuBtn = this.add
      .text(width - 24, 32, '☰ Меню', {
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#fbe7c6',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(92)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerup', () => {
      this.joystick.destroy();
      this.scene.start('LevelSelectScene');
    });
  }

  private updateNoteHud(): void {
    this.noteHudText.setText(`♪ ${this.notesCollected} / ${this.levelDef.targetNotes}`);
    if (!this.portalUnlocked && this.notesCollected >= this.levelDef.targetNotes) {
      this.portalUnlocked = true;
      pianoAudio.playPortalOpen();
      this.goalPiano.setAlpha(1);
      this.goalGlow.setFillStyle(0xffdf6b, 0.42);
      this.tweens.add({
        targets: this.goalGlow,
        scale: 1.25,
        alpha: 0.18,
        duration: 800,
        yoyo: true,
        repeat: -1,
      });

      const toast = this.add
        .text(this.scale.width / 2, 86, '✨ Рояль открыт! Бегите к финалу уровня! ✨', {
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffeaa7',
          backgroundColor: 'rgba(40,16,32,0.75)',
          padding: { x: 14, y: 6 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(95);
      this.time.delayedCall(2600, () => toast.destroy());
    }
  }

  private handlePlayerHurt(fellOff = false): void {
    if (this.isHurtCooldown || this.levelFinished) return;
    this.isHurtCooldown = true;
    this.lives -= 1;
    pianoAudio.playHurt();

    for (let i = 0; i < 3; i++) {
      this.heartIcons[i]?.setTexture(i < this.lives ? 'heart_full' : 'heart_empty');
    }

    if (this.lives <= 0) {
      this.showFailModal();
      return;
    }

    if (fellOff) {
      this.player.setPosition(this.lastSafeX, this.lastSafeY);
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.respawnFreezeUntil = this.time.now + 240;
      this.jumpsLeft = 2;
    } else {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocityY(-300);
    }

    this.tweens.add({
      targets: this.player,
      alpha: 0.35,
      duration: 120,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        this.player.setAlpha(1);
        this.isHurtCooldown = false;
      },
    });
  }

  private spawnSparkles(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const sp = this.add.image(x, y, 'sparkle').setScale(0.65).setDepth(20);
      const angle = (i / count) * Math.PI * 2;
      this.tweens.add({
        targets: sp,
        x: x + Math.cos(angle) * Phaser.Math.Between(22, 46),
        y: y + Math.sin(angle) * Phaser.Math.Between(22, 46),
        alpha: 0,
        scale: 0.1,
        duration: 420,
        onComplete: () => sp.destroy(),
      });
    }
  }

  private finishLevel(): void {
    this.levelFinished = true;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    pianoAudio.playLevelComplete();
    const stars = this.lives >= 3 ? 3 : this.lives === 2 ? 2 : 1;
    gameState.completeLevel(this.levelDef.level, stars);

    const { width, height } = this.scale;

    this.add
      .rectangle(width / 2, height / 2, width, height, 0x120812, 0.72)
      .setScrollFactor(0)
      .setDepth(150)
      .setInteractive();

    const box = this.add.graphics().setScrollFactor(0).setDepth(151);
    box.fillStyle(0xfff7e6, 1);
    box.lineStyle(4, 0xd89f3c, 1);
    box.fillRoundedRect(width / 2 - 220, height / 2 - 145, 440, 290, 24);
    box.strokeRoundedRect(width / 2 - 220, height / 2 - 145, 440, 290, 24);

    this.add
      .text(width / 2, height / 2 - 92, 'Уровень пройден!', {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#5a281d',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(152);

    const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.add
      .text(width / 2, height / 2 - 36, starsStr, {
        fontSize: '40px',
        color: '#d98218',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(152);

    this.add
      .text(width / 2, height / 2 + 14, `Собрано нот: ${this.notesCollected}`, {
        fontSize: '18px',
        color: '#6b3a2e',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(152);

    const nextBtn = this.add
      .text(width / 2, height / 2 + 80, 'Следующий уровень →', {
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#f6c95b',
        padding: { x: 22, y: 12 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(153)
      .setInteractive({ useHandCursor: true });

    nextBtn.on('pointerdown', () => nextBtn.setScale(0.96));
    nextBtn.on('pointerup', () => {
      this.joystick.destroy();
      const next = this.levelDef.level + 1;
      if (next === 5) {
        this.scene.start('PianoHeroScene');
      } else {
        this.scene.start('PlatformerScene', { level: next });
      }
    });
  }

  private showFailModal(): void {
    this.levelFinished = true;
    const { width, height } = this.scale;

    this.add
      .rectangle(width / 2, height / 2, width, height, 0x120812, 0.72)
      .setScrollFactor(0)
      .setDepth(150)
      .setInteractive();

    const box = this.add.graphics().setScrollFactor(0).setDepth(151);
    box.fillStyle(0xfff7e6, 1);
    box.lineStyle(4, 0xd89f3c, 1);
    box.fillRoundedRect(width / 2 - 200, height / 2 - 110, 400, 220, 22);
    box.strokeRoundedRect(width / 2 - 200, height / 2 - 110, 400, 220, 22);

    this.add
      .text(width / 2, height / 2 - 48, 'Попробуйте ещё раз!', {
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#5a281d',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(152);

    const retry = this.add
      .text(width / 2, height / 2 + 35, '↻ Начать заново', {
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#4e2518',
        backgroundColor: '#f6c95b',
        padding: { x: 22, y: 12 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(153)
      .setInteractive({ useHandCursor: true });

    retry.on('pointerdown', () => retry.setScale(0.96));
    retry.on('pointerup', () => {
      this.joystick.destroy();
      this.scene.restart({ level: this.levelDef.level });
    });
  }
}
