import Phaser from 'phaser';

function createCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx, w, h);
  tex.refresh();
}

/**
 * Flood-fills the outer cream background from the edges of each pose slice
 * so Tanya's white tulle dress remains 100% opaque while the background becomes transparent.
 */
function extractTanyaSprites(scene: Phaser.Scene): void {
  if (!scene.textures.exists('tanya_sheet')) return;
  if (scene.textures.exists('tanya_idle')) return;

  const source = scene.textures.get('tanya_sheet').getSourceImage() as HTMLImageElement;
  const sw = source.width;
  const sh = source.height;
  if (!sw || !sh) return;

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = sw;
  fullCanvas.height = sh;
  const fullCtx = fullCanvas.getContext('2d');
  if (!fullCtx) return;
  fullCtx.drawImage(source, 0, 0);

  const slices: Array<{ key: string; x0Frac: number; x1Frac: number }> = [
    { key: 'tanya_idle', x0Frac: 0.0, x1Frac: 0.23 },
    { key: 'tanya_run1', x0Frac: 0.23, x1Frac: 0.485 },
    { key: 'tanya_jump', x0Frac: 0.485, x1Frac: 0.725 },
    { key: 'tanya_piano', x0Frac: 0.725, x1Frac: 1.0 },
  ];

  for (const sl of slices) {
    const sx = Math.floor(sl.x0Frac * sw);
    const ex = Math.floor(sl.x1Frac * sw);
    const w = ex - sx;
    const h = sh;

    const imgData = fullCtx.getImageData(sx, 0, w, h);
    const data = imgData.data;

    // Sample corner cream color
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const isBgColor = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const dr = Math.abs(r - bgR);
      const dg = Math.abs(g - bgG);
      const db = Math.abs(b - bgB);
      return dr + dg + db < 52 && r > 205 && g > 195 && b > 175;
    };

    const pushIfBg = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx]) return;
      if (isBgColor(idx)) {
        visited[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    // Seed flood-fill from all 4 borders
    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      data[idx * 4 + 3] = 0; // transparent
      const x = idx % w;
      const y = (idx - x) / w;
      pushIfBg(x + 1, y);
      pushIfBg(x - 1, y);
      pushIfBg(x, y + 1);
      pushIfBg(x, y - 1);
    }

    // Soften 1px anti-aliased edge
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (!visited[idx]) {
          const hasBgNeighbor =
            visited[idx - 1] ||
            visited[idx + 1] ||
            visited[idx - w] ||
            visited[idx + w];
          if (hasBgNeighbor) {
            const p = idx * 4;
            if (data[p] > 210 && data[p + 1] > 200 && data[p + 2] > 180) {
              data[p + 3] = 95;
            }
          }
        }
      }
    }

    // Keep only the largest connected opaque component to eliminate any stray sliver from adjacent poses
    const compId = new Int32Array(w * h);
    let currentComp = 0;
    let bestComp = 0;
    let bestSize = 0;
    const bfsQ = new Int32Array(w * h);

    for (let i = 0; i < w * h; i++) {
      if (data[i * 4 + 3] > 20 && compId[i] === 0) {
        currentComp++;
        let head = 0;
        let tail = 0;
        compId[i] = currentComp;
        bfsQ[tail++] = i;
        while (head < tail) {
          const cur = bfsQ[head++];
          const cx = cur % w;
          const cy = (cur - cx) / w;
          const neighbors = [
            cx + 1 < w ? cur + 1 : -1,
            cx - 1 >= 0 ? cur - 1 : -1,
            cy + 1 < h ? cur + w : -1,
            cy - 1 >= 0 ? cur - w : -1,
          ];
          for (const nb of neighbors) {
            if (nb >= 0 && compId[nb] === 0 && data[nb * 4 + 3] > 20) {
              compId[nb] = currentComp;
              bfsQ[tail++] = nb;
            }
          }
        }
        if (tail > bestSize) {
          bestSize = tail;
          bestComp = currentComp;
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      if (compId[i] !== bestComp) {
        data[i * 4 + 3] = 0;
      }
    }

    // Find tight bounding box of non-transparent pixels
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const cropW = Math.max(1, maxX - minX + 1);
    const cropH = Math.max(1, maxY - minY + 1);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tCtx = tempCanvas.getContext('2d');
    if (!tCtx) continue;
    tCtx.putImageData(imgData, 0, 0);

    // Normalize output height to 140px for crisp gameplay scaling
    const targetH = 140;
    const targetW = Math.round((cropW / cropH) * targetH);

    createCanvas(scene, sl.key, targetW, targetH, (ctx) => {
      ctx.drawImage(tempCanvas, minX, minY, cropW, cropH, 0, 0, targetW, targetH);
    });
  }

  // Create run2 & waltz frames from the extracted painted sprites
  if (scene.textures.exists('tanya_idle') && !scene.textures.exists('tanya_run2')) {
    const idleImg = scene.textures.get('tanya_idle').getSourceImage() as HTMLCanvasElement;
    createCanvas(scene, 'tanya_run2', idleImg.width, idleImg.height, (ctx) => {
      ctx.translate(idleImg.width / 2, idleImg.height / 2);
      ctx.rotate(0.06);
      ctx.drawImage(idleImg, -idleImg.width / 2, -idleImg.height / 2);
    });
  }

  if (scene.textures.exists('tanya_jump') && !scene.textures.exists('tanya_waltz1')) {
    const jumpImg = scene.textures.get('tanya_jump').getSourceImage() as HTMLCanvasElement;
    createCanvas(scene, 'tanya_waltz1', jumpImg.width, jumpImg.height, (ctx) => {
      ctx.drawImage(jumpImg, 0, 0);
    });
  }
  if (scene.textures.exists('tanya_idle') && !scene.textures.exists('tanya_waltz2')) {
    const idleImg = scene.textures.get('tanya_idle').getSourceImage() as HTMLCanvasElement;
    createCanvas(scene, 'tanya_waltz2', idleImg.width, idleImg.height, (ctx) => {
      ctx.translate(idleImg.width / 2, idleImg.height / 2);
      ctx.rotate(-0.06);
      ctx.drawImage(idleImg, -idleImg.width / 2, -idleImg.height / 2);
    });
  }
}

export function registerGameTextures(scene: Phaser.Scene): void {
  extractTanyaSprites(scene);

  // Golden glowing eighth note
  createCanvas(scene, 'note_eighth', 46, 46, (ctx) => {
    const g = ctx.createRadialGradient(23, 23, 2, 23, 23, 22);
    g.addColorStop(0, 'rgba(255, 236, 140, 0.8)');
    g.addColorStop(0.55, 'rgba(255, 205, 80, 0.35)');
    g.addColorStop(1, 'rgba(255, 205, 80, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 46, 46);

    ctx.fillStyle = '#ffd95e';
    ctx.strokeStyle = '#9c6210';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(17, 31, 7, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22.5, 29);
    ctx.lineTo(22.5, 10);
    ctx.quadraticCurveTo(32, 13, 33, 20);
    ctx.stroke();
  });

  // Golden treble clef (+3 bonus)
  createCanvas(scene, 'note_treble', 50, 56, (ctx) => {
    const g = ctx.createRadialGradient(25, 28, 3, 25, 28, 25);
    g.addColorStop(0, 'rgba(255, 205, 235, 0.85)');
    g.addColorStop(0.55, 'rgba(255, 224, 110, 0.45)');
    g.addColorStop(1, 'rgba(255, 224, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 50, 56);

    ctx.strokeStyle = '#ffe173';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(25, 47);
    ctx.lineTo(25, 11);
    ctx.bezierCurveTo(25, 6, 33, 8, 31, 15);
    ctx.bezierCurveTo(29, 23, 15, 25, 16, 34);
    ctx.bezierCurveTo(17, 42, 34, 41, 33, 32);
    ctx.bezierCurveTo(32, 25, 23, 26, 23, 33);
    ctx.stroke();

    ctx.fillStyle = '#fff8c9';
    ctx.beginPath();
    ctx.arc(23, 48, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sparkle particle
  createCanvas(scene, 'sparkle', 26, 26, (ctx) => {
    const g = ctx.createRadialGradient(13, 13, 1, 13, 13, 12);
    g.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
    g.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 26, 26);

    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.moveTo(13, 2);
    ctx.quadraticCurveTo(14.5, 11.5, 24, 13);
    ctx.quadraticCurveTo(14.5, 14.5, 13, 24);
    ctx.quadraticCurveTo(11.5, 14.5, 2, 13);
    ctx.quadraticCurveTo(11.5, 11.5, 13, 2);
    ctx.fill();
  });

  // Hearts
  createCanvas(scene, 'heart_full', 28, 26, (ctx) => {
    ctx.fillStyle = '#ff6b93';
    ctx.strokeStyle = '#b83258';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, 23);
    ctx.bezierCurveTo(2, 15, 2, 5, 8.5, 4);
    ctx.bezierCurveTo(12, 3.5, 14, 7, 14, 8.5);
    ctx.bezierCurveTo(14, 7, 16, 3.5, 19.5, 4);
    ctx.bezierCurveTo(26, 5, 26, 15, 14, 23);
    ctx.fill();
    ctx.stroke();
  });

  createCanvas(scene, 'heart_empty', 28, 26, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, 23);
    ctx.bezierCurveTo(2, 15, 2, 5, 8.5, 4);
    ctx.bezierCurveTo(12, 3.5, 14, 7, 14, 8.5);
    ctx.bezierCurveTo(14, 7, 16, 3.5, 19.5, 4);
    ctx.bezierCurveTo(26, 5, 26, 15, 14, 23);
    ctx.fill();
    ctx.stroke();
  });

  // Piano platform with satin ribbon & bow (170x44)
  createCanvas(scene, 'plat_piano', 170, 44, (ctx) => {
    const wood = ctx.createLinearGradient(0, 8, 0, 44);
    wood.addColorStop(0, '#6a3528');
    wood.addColorStop(1, '#361812');
    ctx.fillStyle = wood;
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(1, 8, 168, 34, 7);
    ctx.fill();
    ctx.stroke();

    // Glossy white keys
    for (let i = 0; i < 8; i++) {
      const kGrad = ctx.createLinearGradient(0, 4, 0, 28);
      kGrad.addColorStop(0, '#ffffff');
      kGrad.addColorStop(1, '#ece2d0');
      ctx.fillStyle = kGrad;
      ctx.strokeStyle = '#b5a692';
      ctx.lineWidth = 1;
      ctx.fillRect(5 + i * 20, 4, 18, 24);
      ctx.strokeRect(5 + i * 20, 4, 18, 24);
    }
    // 3D black keys
    [0, 1, 3, 4, 5].forEach((idx) => {
      ctx.fillStyle = '#221a21';
      ctx.fillRect(17 + idx * 20, 4, 11, 14);
      ctx.fillStyle = '#4e414c';
      ctx.fillRect(18 + idx * 20, 5, 8, 3);
    });

    // Satin ribbon & bow
    ctx.fillStyle = '#f4d9c6';
    ctx.fillRect(5, 31, 160, 6);
    ctx.fillStyle = '#e06b88';
    ctx.beginPath();
    ctx.ellipse(79, 34, 6, 4, -0.2, 0, Math.PI * 2);
    ctx.ellipse(91, 34, 6, 4, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c24867';
    ctx.beginPath();
    ctx.arc(85, 34, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Moving sheet music scroll platform (138x30)
  createCanvas(scene, 'plat_sheet', 138, 30, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 30);
    g.addColorStop(0, '#fff9e6');
    g.addColorStop(1, '#e6cb99');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#a87d43';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(6, 4, 126, 22, 9);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 95, 50, 0.5)';
    ctx.lineWidth = 1;
    for (let y = 10; y <= 20; y += 3.2) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(122, y);
      ctx.stroke();
    }
  });

  // Ornate pink & gold music box platform (156x42)
  createCanvas(scene, 'plat_musicbox', 156, 42, (ctx) => {
    const g = ctx.createLinearGradient(0, 6, 0, 40);
    g.addColorStop(0, '#f7a4c0');
    g.addColorStop(1, '#cf6b90');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#e0ad53';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(2, 6, 152, 34, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe1ee';
    ctx.beginPath();
    ctx.roundRect(6, 2, 144, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#ffe28a';
    ctx.beginPath();
    ctx.arc(78, 25, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Starry staff platform (146x30)
  createCanvas(scene, 'plat_staff', 146, 30, (ctx) => {
    ctx.fillStyle = 'rgba(116, 86, 178, 0.9)';
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(4, 4, 138, 22, 10);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 130, 0.75)';
    ctx.lineWidth = 1.2;
    for (let y = 11; y <= 19; y += 4) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(132, y);
      ctx.stroke();
    }
  });

  // Concert stage platform (164x38)
  createCanvas(scene, 'plat_stage', 164, 38, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 38);
    g.addColorStop(0, '#a82b4f');
    g.addColorStop(1, '#581226');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#f6c85f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(2, 4, 160, 32, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f6c85f';
    ctx.fillRect(6, 6, 152, 4);
  });

  // Pink silk bow bounce pad (68x38)
  createCanvas(scene, 'bounce_bow', 68, 38, (ctx) => {
    ctx.fillStyle = '#ff7eb3';
    ctx.strokeStyle = '#b8386d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(34, 19);
    ctx.bezierCurveTo(8, 2, 4, 32, 34, 23);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(34, 19);
    ctx.bezierCurveTo(60, 2, 64, 32, 34, 23);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4f93';
    ctx.beginPath();
    ctx.arc(34, 20, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Dissonance ink-blot hazard (42x42)
  createCanvas(scene, 'hazard_ink', 42, 42, (ctx) => {
    ctx.fillStyle = '#2d193c';
    ctx.strokeStyle = '#9c4dcc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 18 : 11;
      const x = 21 + Math.cos(a) * r;
      const y = 21 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(16, 19, 2.5, 0, Math.PI * 2);
    ctx.arc(26, 19, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // High-detail Concert Grand Piano Goal Portal (200x176)
  createCanvas(scene, 'goal_piano', 200, 176, (ctx) => {
    ctx.save();

    // Soft golden floor aura
    const floorGlow = ctx.createRadialGradient(100, 162, 10, 100, 162, 76);
    floorGlow.addColorStop(0, 'rgba(255, 220, 120, 0.35)');
    floorGlow.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, 130, 200, 46);

    // Three sculpted legs with brass casters
    const drawLeg = (lx: number, ly: number, h: number) => {
      const legGrad = ctx.createLinearGradient(lx - 5, ly, lx + 5, ly);
      legGrad.addColorStop(0, '#0f0a0e');
      legGrad.addColorStop(0.45, '#3b2b36');
      legGrad.addColorStop(1, '#140d12');
      ctx.fillStyle = legGrad;
      ctx.beginPath();
      ctx.moveTo(lx - 6, ly);
      ctx.quadraticCurveTo(lx - 3, ly + h * 0.5, lx - 4, ly + h - 5);
      ctx.lineTo(lx + 4, ly + h - 5);
      ctx.quadraticCurveTo(lx + 3, ly + h * 0.5, lx + 6, ly);
      ctx.closePath();
      ctx.fill();
      // Brass ferrule & caster wheel
      ctx.fillStyle = '#e5b95c';
      ctx.fillRect(lx - 4, ly + h - 6, 8, 4);
      ctx.beginPath();
      ctx.arc(lx, ly + h, 3, 0, Math.PI * 2);
      ctx.fill();
    };
    drawLeg(146, 114, 48);
    drawLeg(46, 118, 48);
    drawLeg(108, 124, 44);

    // Pedal lyre & 3 brass pedals
    ctx.fillStyle = '#241820';
    ctx.fillRect(72, 118, 4, 42);
    ctx.fillRect(84, 118, 4, 42);
    ctx.fillStyle = '#191016';
    ctx.fillRect(68, 155, 24, 6);
    ctx.fillStyle = '#f2c864';
    ctx.fillRect(71, 158, 4, 4);
    ctx.fillRect(78, 158, 4, 4);
    ctx.fillRect(85, 158, 4, 4);

    // Golden interior soundboard & harp strings (visible under open lid)
    const goldBoard = ctx.createLinearGradient(55, 65, 165, 105);
    goldBoard.addColorStop(0, '#d89f3c');
    goldBoard.addColorStop(0.5, '#f5d27a');
    goldBoard.addColorStop(1, '#b87d24');
    ctx.fillStyle = goldBoard;
    ctx.beginPath();
    ctx.moveTo(46, 88);
    ctx.bezierCurveTo(90, 62, 145, 66, 166, 88);
    ctx.lineTo(156, 106);
    ctx.lineTo(54, 106);
    ctx.closePath();
    ctx.fill();

    // Harp strings
    ctx.strokeStyle = 'rgba(255, 248, 210, 0.55)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(60 + i * 10, 96);
      ctx.lineTo(75 + i * 9, 76);
      ctx.stroke();
    }

    // Curved glossy black piano rim & body
    const bodyGrad = ctx.createLinearGradient(28, 86, 172, 126);
    bodyGrad.addColorStop(0, '#120c10');
    bodyGrad.addColorStop(0.35, '#2f222c');
    bodyGrad.addColorStop(0.7, '#160f14');
    bodyGrad.addColorStop(1, '#261a22');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#e7c16b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(28, 96);
    ctx.lineTo(106, 106);
    ctx.bezierCurveTo(138, 108, 174, 102, 174, 88);
    ctx.lineTo(174, 112);
    ctx.bezierCurveTo(164, 124, 132, 128, 104, 126);
    ctx.lineTo(28, 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cheek blocks & keyboard tray
    ctx.fillStyle = '#1b1218';
    ctx.beginPath();
    ctx.roundRect(24, 96, 86, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Detailed white & black piano keys
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(30 + i * 5.2, 100, 4.4, 12);
    }
    [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].forEach((idx) => {
      ctx.fillStyle = '#1b141a';
      ctx.fillRect(33.2 + idx * 5.2, 100, 3, 7);
    });

    // Music desk with sheet music
    ctx.fillStyle = '#2d1e27';
    ctx.fillRect(58, 76, 36, 18);
    ctx.fillStyle = '#fff6df';
    ctx.fillRect(61, 77, 14, 15);
    ctx.fillRect(77, 77, 14, 15);
    ctx.strokeStyle = 'rgba(130, 95, 50, 0.5)';
    ctx.lineWidth = 0.8;
    for (let y = 81; y <= 89; y += 3) {
      ctx.beginPath();
      ctx.moveTo(63, y);
      ctx.lineTo(73, y);
      ctx.moveTo(79, y);
      ctx.lineTo(89, y);
      ctx.stroke();
    }

    // Propped Open Lid with lacquer highlight & gold prop stick
    ctx.strokeStyle = '#e7c16b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(148, 92);
    ctx.lineTo(132, 34);
    ctx.stroke();

    const lidGrad = ctx.createLinearGradient(34, 60, 158, 14);
    lidGrad.addColorStop(0, '#171015');
    lidGrad.addColorStop(0.5, '#3b2b36');
    lidGrad.addColorStop(1, '#1a1117');
    ctx.fillStyle = lidGrad;
    ctx.strokeStyle = '#e7c16b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(36, 86);
    ctx.lineTo(126, 20);
    ctx.bezierCurveTo(154, 18, 174, 34, 168, 52);
    ctx.lineTo(74, 88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glossy specular sheen on open lid
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(58, 76);
    ctx.lineTo(134, 30);
    ctx.stroke();

    ctx.restore();
  });

  // 12-frame volumetric pseudo-3D turnaround sprites for Finale waltz spin
  for (let f = 0; f < 12; f++) {
    const key = `tanya_3d_${f}`;
    const angle = (f / 12) * Math.PI * 2;
    createCanvas(scene, key, 140, 170, (ctx) => drawTanyaPseudo3D(ctx, angle));
  }
}

function drawTanyaPseudo3D(ctx: CanvasRenderingContext2D, angle: number): void {
  const cx = 70;
  const cy = 84;
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const facingFront = cosA >= -0.15;
  const facingBack = cosA < 0.05;

  ctx.save();

  const drawLeg3D = (side: -1 | 1) => {
    const legAngle = angle + (side === -1 ? 0 : Math.PI);
    const lx = cx + Math.sin(legAngle) * 10;
    const kneeLift = side === 1 ? 6 : 0;
    const footY = cy + 68 - kneeLift;

    const legGrad = ctx.createLinearGradient(lx - 5, cy + 28, lx + 5, footY);
    legGrad.addColorStop(0, '#f0baa0');
    legGrad.addColorStop(0.5, '#fbd2ba');
    legGrad.addColorStop(1, '#e6ad92');
    ctx.strokeStyle = legGrad;
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, cy + 26);
    ctx.quadraticCurveTo(lx + side * 3, cy + 48, lx + side * 4, footY);
    ctx.stroke();

    ctx.fillStyle = '#fff5e6';
    ctx.strokeStyle = '#c4ae98';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(lx + side * 5, footY + 2, 7, 3.6, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  if (!facingBack) {
    const hairGrad = ctx.createLinearGradient(cx - 24, cy - 58, cx + 24, cy + 4);
    hairGrad.addColorStop(0, '#7c4b2d');
    hairGrad.addColorStop(0.5, '#59331c');
    hairGrad.addColorStop(1, '#3f2212');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(cx - sinA * 6, cy - 26, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (Math.cos(angle) >= 0) {
    drawLeg3D(1);
    drawLeg3D(-1);
  } else {
    drawLeg3D(-1);
    drawLeg3D(1);
  }

  const drawArm3D = (side: -1 | 1) => {
    const armPhase = angle + (side === -1 ? -Math.PI * 0.5 : Math.PI * 0.5);
    const sx = cx + Math.sin(armPhase) * 15;
    const sy = cy - 12;
    const hx = cx + Math.sin(armPhase) * 36;
    const hy = cy - 26 + Math.cos(armPhase) * 4;

    ctx.strokeStyle = '#f7cbb0';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + hx) / 2, sy + 4, hx, hy);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d7cad8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy + 1, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  const leftArmZ = Math.cos(angle - Math.PI * 0.5);
  if (leftArmZ < 0) drawArm3D(-1);
  else drawArm3D(1);

  const skirtW = 36;
  const skirtGrad = ctx.createLinearGradient(cx - skirtW, cy, cx + skirtW, cy + 44);
  skirtGrad.addColorStop(0, '#e3d8e6');
  skirtGrad.addColorStop(0.35, '#ffffff');
  skirtGrad.addColorStop(0.7, '#f7eff8');
  skirtGrad.addColorStop(1, '#d8cadc');

  ctx.fillStyle = skirtGrad;
  ctx.strokeStyle = '#cbbad0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 4);
  ctx.quadraticCurveTo(cx - skirtW - 4, cy + 24, cx - skirtW + 3, cy + 40);
  ctx.quadraticCurveTo(cx, cy + 48, cx + skirtW - 3, cy + 40);
  ctx.quadraticCurveTo(cx + skirtW + 4, cy + 24, cx + 12, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(185, 165, 195, 0.6)';
  ctx.lineWidth = 1.3;
  for (let p = 0; p < 8; p++) {
    const pAngle = angle + (p / 8) * Math.PI * 2;
    if (Math.cos(pAngle) > -0.25) {
      const pxTop = cx + Math.sin(pAngle) * 11;
      const pxBot = cx + Math.sin(pAngle) * (skirtW - 4);
      ctx.beginPath();
      ctx.moveTo(pxTop, cy + 6);
      ctx.quadraticCurveTo((pxTop + pxBot) / 2, cy + 24, pxBot, cy + 41);
      ctx.stroke();
    }
  }

  const torsoGrad = ctx.createLinearGradient(cx - 14, cy - 18, cx + 14, cy + 6);
  torsoGrad.addColorStop(0, '#e8dde9');
  torsoGrad.addColorStop(0.45, '#ffffff');
  torsoGrad.addColorStop(1, '#ded0e0');
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#cfc0d2';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(cx - 13, cy - 19, 26, 25, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f3d9e6';
  ctx.fillRect(cx - 12, cy + 2, 24, 4.5);

  if (leftArmZ >= 0) drawArm3D(-1);
  else drawArm3D(1);

  const headY = cy - 38;
  const headGrad = ctx.createRadialGradient(
    cx + sinA * 5 - 4,
    headY - 5,
    3,
    cx,
    headY,
    20
  );
  headGrad.addColorStop(0, '#ffe3cf');
  headGrad.addColorStop(0.65, '#f9cbb0');
  headGrad.addColorStop(1, '#dfa488');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(cx, headY, 18.5, 0, Math.PI * 2);
  ctx.fill();

  if (facingFront) {
    const faceX = cx + sinA * 10.5;
    const eyeScale = Math.max(0.25, cosA);

    ctx.fillStyle = 'rgba(244, 130, 146, 0.42)';
    ctx.beginPath();
    ctx.ellipse(faceX - 7.5 * eyeScale, headY + 4.5, 4.2 * eyeScale, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(faceX + 7.5 * eyeScale, headY + 4.5, 4.2 * eyeScale, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawEye3D = (ex: number) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, headY, 3.8 * eyeScale, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3c6e47';
      ctx.beginPath();
      ctx.ellipse(ex + sinA * 0.8, headY + 0.2, 2.3 * eyeScale, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18241d';
      ctx.beginPath();
      ctx.ellipse(ex + sinA * 0.9, headY + 0.2, 1.2 * eyeScale, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawEye3D(faceX - 5.5 * eyeScale);
    drawEye3D(faceX + 5.5 * eyeScale);

    ctx.strokeStyle = '#3a2c2b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(faceX - 5.5 * eyeScale, headY + 0.3, 5.6 * eyeScale, 4.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(faceX + 5.5 * eyeScale, headY + 0.3, 5.6 * eyeScale, 4.8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#a84f5a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(faceX, headY + 6, 4.2 * eyeScale, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const hairTopGrad = ctx.createRadialGradient(cx - 5, headY - 8, 2, cx, headY, 22);
  hairTopGrad.addColorStop(0, '#965d3a');
  hairTopGrad.addColorStop(0.55, '#6e4126');
  hairTopGrad.addColorStop(1, '#472715');
  ctx.fillStyle = hairTopGrad;

  if (facingBack) {
    ctx.beginPath();
    ctx.arc(cx, headY - 1, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 19, headY + 2);
    ctx.quadraticCurveTo(cx - 24, cy - 10, cx - 16, cy + 4);
    ctx.quadraticCurveTo(cx, cy + 9, cx + 16, cy + 4);
    ctx.quadraticCurveTo(cx + 24, cy - 10, cx + 19, headY + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, headY - 2, 19.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(cx + 17, headY - 2, cx + 11, headY - 5);
    ctx.quadraticCurveTo(cx, headY - 9, cx - 11, headY - 5);
    ctx.quadraticCurveTo(cx - 17, headY - 2, cx - 19, headY - 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 224, 185, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, headY - 5, 14, Math.PI * 1.15, Math.PI * 1.75);
  ctx.stroke();

  ctx.restore();
}
