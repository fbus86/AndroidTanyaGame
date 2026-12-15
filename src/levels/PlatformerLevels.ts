export interface PlatformDef {
  x: number;
  y: number;
  tex: 'plat_piano' | 'plat_musicbox' | 'plat_staff' | 'plat_stage';
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  tex: 'plat_sheet' | 'plat_musicbox' | 'plat_staff';
  dx: number;
  dy: number;
  durationMs: number;
}

export interface NoteDef {
  x: number;
  y: number;
  treble?: boolean;
}

export interface BounceDef {
  x: number;
  y: number;
}

export interface HazardDef {
  x: number;
  y: number;
  patrolDx?: number;
}

export interface LevelDefinition {
  level: number;
  name: string;
  targetNotes: number;
  worldWidth: number;
  bgTop: number;
  bgBottom: number;
  accentColor: number;
  spawn: { x: number; y: number };
  goal: { x: number; y: number };
  platforms: PlatformDef[];
  movingPlatforms: MovingPlatformDef[];
  notes: NoteDef[];
  bounces: BounceDef[];
  hazards: HazardDef[];
}

export const PLATFORMER_LEVELS: Record<number, LevelDefinition> = {
  1: {
    level: 1,
    name: 'Уровень 1: Клавишный Вальс',
    targetNotes: 15,
    worldWidth: 2500,
    bgTop: 0x2d1a28,
    bgBottom: 0x4d2c36,
    accentColor: 0xffd56b,
    spawn: { x: 140, y: 395 },
    goal: { x: 2350, y: 365 },
    platforms: [
      { x: 140, y: 470, tex: 'plat_piano' },
      { x: 340, y: 430, tex: 'plat_piano' },
      { x: 560, y: 375, tex: 'plat_piano' },
      { x: 960, y: 360, tex: 'plat_piano' },
      { x: 1170, y: 420, tex: 'plat_piano' },
      { x: 1560, y: 345, tex: 'plat_piano' },
      { x: 1780, y: 295, tex: 'plat_piano' },
      { x: 2010, y: 370, tex: 'plat_piano' },
      { x: 2330, y: 425, tex: 'plat_piano' },
    ],
    movingPlatforms: [
      { x: 750, y: 355, tex: 'plat_sheet', dx: 110, dy: 0, durationMs: 2200 },
      { x: 1365, y: 385, tex: 'plat_sheet', dx: 0, dy: -85, durationMs: 2000 },
      { x: 2165, y: 390, tex: 'plat_sheet', dx: 85, dy: -25, durationMs: 1900 },
    ],
    notes: [
      { x: 230, y: 405 },
      { x: 340, y: 370 },
      { x: 450, y: 340 },
      { x: 560, y: 315 },
      { x: 750, y: 280 },
      { x: 820, y: 280 },
      { x: 960, y: 300, treble: true },
      { x: 1170, y: 360 },
      { x: 1365, y: 280 },
      { x: 1560, y: 285 },
      { x: 1740, y: 235 },
      { x: 1810, y: 235 },
      { x: 2010, y: 310, treble: true },
      { x: 2170, y: 310 },
      { x: 2250, y: 320 },
    ],
    bounces: [{ x: 1170, y: 395 }],
    hazards: [],
  },

  2: {
    level: 2,
    name: 'Уровень 2: Музыкальная Шкатулка',
    targetNotes: 20,
    worldWidth: 2800,
    bgTop: 0x3b1f3c,
    bgBottom: 0x6b3a66,
    accentColor: 0xffa6c9,
    spawn: { x: 140, y: 395 },
    goal: { x: 2660, y: 355 },
    platforms: [
      { x: 140, y: 470, tex: 'plat_musicbox' },
      { x: 350, y: 425, tex: 'plat_musicbox' },
      { x: 740, y: 365, tex: 'plat_musicbox' },
      { x: 960, y: 430, tex: 'plat_musicbox' },
      { x: 1370, y: 330, tex: 'plat_musicbox' },
      { x: 1620, y: 410, tex: 'plat_musicbox' },
      { x: 2050, y: 350, tex: 'plat_musicbox' },
      { x: 2280, y: 300, tex: 'plat_musicbox' },
      { x: 2630, y: 415, tex: 'plat_musicbox' },
    ],
    movingPlatforms: [
      { x: 540, y: 395, tex: 'plat_sheet', dx: 95, dy: -30, durationMs: 2100 },
      { x: 1165, y: 390, tex: 'plat_musicbox', dx: 0, dy: -100, durationMs: 1900 },
      { x: 1835, y: 380, tex: 'plat_sheet', dx: 120, dy: 0, durationMs: 2200 },
      { x: 2455, y: 355, tex: 'plat_musicbox', dx: 85, dy: 0, durationMs: 1800 },
    ],
    notes: [
      { x: 240, y: 400 },
      { x: 320, y: 365 },
      { x: 385, y: 365 },
      { x: 540, y: 320 },
      { x: 610, y: 300 },
      { x: 705, y: 305 },
      { x: 775, y: 305 },
      { x: 960, y: 365, treble: true },
      { x: 1165, y: 270 },
      { x: 1340, y: 270 },
      { x: 1410, y: 270 },
      { x: 1585, y: 350 },
      { x: 1655, y: 350 },
      { x: 1800, y: 310 },
      { x: 1880, y: 310 },
      { x: 2050, y: 290, treble: true },
      { x: 2250, y: 240 },
      { x: 2320, y: 240 },
      { x: 2460, y: 280 },
      { x: 2530, y: 280 },
      { x: 2595, y: 345 },
    ],
    bounces: [
      { x: 960, y: 403 },
      { x: 1620, y: 383 },
    ],
    hazards: [
      { x: 740, y: 332, patrolDx: 45 },
      { x: 2050, y: 317, patrolDx: 45 },
    ],
  },

  3: {
    level: 3,
    name: 'Уровень 3: Симфония Звёздного Сада',
    targetNotes: 25,
    worldWidth: 3100,
    bgTop: 0x1b1940,
    bgBottom: 0x452d6b,
    accentColor: 0xc5a8ff,
    spawn: { x: 140, y: 395 },
    goal: { x: 2950, y: 345 },
    platforms: [
      { x: 140, y: 470, tex: 'plat_staff' },
      { x: 360, y: 410, tex: 'plat_staff' },
      { x: 780, y: 355, tex: 'plat_staff' },
      { x: 1020, y: 430, tex: 'plat_staff' },
      { x: 1460, y: 320, tex: 'plat_staff' },
      { x: 1710, y: 390, tex: 'plat_staff' },
      { x: 2140, y: 325, tex: 'plat_staff' },
      { x: 2390, y: 415, tex: 'plat_staff' },
      { x: 2920, y: 405, tex: 'plat_staff' },
    ],
    movingPlatforms: [
      { x: 565, y: 380, tex: 'plat_staff', dx: 110, dy: -35, durationMs: 2000 },
      { x: 1240, y: 375, tex: 'plat_sheet', dx: 0, dy: -105, durationMs: 1800 },
      { x: 1925, y: 355, tex: 'plat_staff', dx: 125, dy: 0, durationMs: 2100 },
      { x: 2655, y: 395, tex: 'plat_sheet', dx: 120, dy: -45, durationMs: 1900 },
    ],
    notes: [
      { x: 250, y: 400 },
      { x: 325, y: 350 },
      { x: 395, y: 350 },
      { x: 565, y: 300 },
      { x: 640, y: 280 },
      { x: 780, y: 295, treble: true },
      { x: 985, y: 365 },
      { x: 1055, y: 365 },
      { x: 1240, y: 245, treble: true },
      { x: 1430, y: 260 },
      { x: 1500, y: 260 },
      { x: 1710, y: 330, treble: true },
      { x: 1900, y: 285 },
      { x: 1980, y: 285 },
      { x: 2105, y: 265 },
      { x: 2175, y: 265 },
      { x: 2390, y: 350, treble: true },
      { x: 2600, y: 310 },
      { x: 2690, y: 290 },
      { x: 2780, y: 290 },
      { x: 2860, y: 335 },
    ],
    bounces: [
      { x: 1020, y: 405 },
      { x: 2390, y: 390 },
    ],
    hazards: [
      { x: 780, y: 326, patrolDx: 45 },
      { x: 1460, y: 291, patrolDx: 45 },
      { x: 2140, y: 296, patrolDx: 45 },
    ],
  },

  4: {
    level: 4,
    name: 'Уровень 4: Большой Концерт',
    targetNotes: 30,
    worldWidth: 3350,
    bgTop: 0x3a0f1f,
    bgBottom: 0x6b1b32,
    accentColor: 0xffd56b,
    spawn: { x: 140, y: 395 },
    goal: { x: 3200, y: 345 },
    platforms: [
      { x: 140, y: 470, tex: 'plat_stage' },
      { x: 370, y: 415, tex: 'plat_piano' },
      { x: 800, y: 350, tex: 'plat_stage' },
      { x: 1040, y: 430, tex: 'plat_piano' },
      { x: 1480, y: 315, tex: 'plat_stage' },
      { x: 1750, y: 405, tex: 'plat_piano' },
      { x: 2210, y: 335, tex: 'plat_stage' },
      { x: 2470, y: 420, tex: 'plat_piano' },
      { x: 2890, y: 330, tex: 'plat_stage' },
      { x: 3170, y: 405, tex: 'plat_stage' },
    ],
    movingPlatforms: [
      { x: 585, y: 380, tex: 'plat_sheet', dx: 115, dy: -35, durationMs: 1950 },
      { x: 1260, y: 370, tex: 'plat_staff', dx: 0, dy: -105, durationMs: 1750 },
      { x: 1980, y: 365, tex: 'plat_sheet', dx: 130, dy: 0, durationMs: 2000 },
      { x: 2680, y: 375, tex: 'plat_staff', dx: 115, dy: -45, durationMs: 1850 },
    ],
    notes: [
      { x: 255, y: 405 },
      { x: 335, y: 355 },
      { x: 405, y: 355 },
      { x: 560, y: 305 },
      { x: 640, y: 285 },
      { x: 800, y: 290, treble: true },
      { x: 1005, y: 365 },
      { x: 1075, y: 365 },
      { x: 1260, y: 235, treble: true },
      { x: 1450, y: 255 },
      { x: 1520, y: 255 },
      { x: 1715, y: 345 },
      { x: 1785, y: 345 },
      { x: 1930, y: 295 },
      { x: 2020, y: 295, treble: true },
      { x: 2175, y: 275 },
      { x: 2245, y: 275 },
      { x: 2470, y: 355, treble: true },
      { x: 2660, y: 295, treble: true },
      { x: 2860, y: 270 },
      { x: 2940, y: 270 },
      { x: 3030, y: 295 },
      { x: 3105, y: 330 },
    ],
    bounces: [
      { x: 1040, y: 405 },
      { x: 1750, y: 380 },
      { x: 2470, y: 395 },
    ],
    hazards: [
      { x: 800, y: 318, patrolDx: 50 },
      { x: 1480, y: 283, patrolDx: 50 },
      { x: 2210, y: 303, patrolDx: 50 },
      { x: 2890, y: 298, patrolDx: 45 },
    ],
  },
};
