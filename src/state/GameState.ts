const STORAGE_KEY = 'tanya_melody_save_v1';

export interface SaveData {
  soundEnabled: boolean;
  showTouchControls: boolean;
  unlockedLevel: number;
  levelStars: Record<number, number>;
}

const DEFAULT_SAVE: SaveData = {
  soundEnabled: true,
  showTouchControls: true,
  unlockedLevel: 1,
  levelStars: {},
};

class GameStateManager {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE, levelStars: {} };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        soundEnabled: parsed.soundEnabled ?? true,
        showTouchControls: parsed.showTouchControls ?? true,
        unlockedLevel: Math.max(1, Math.min(5, parsed.unlockedLevel ?? 1)),
        levelStars: parsed.levelStars ?? {},
      };
    } catch {
      return { ...DEFAULT_SAVE, levelStars: {} };
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
  }

  public get soundEnabled(): boolean {
    return this.data.soundEnabled;
  }

  public set soundEnabled(val: boolean) {
    this.data.soundEnabled = val;
    this.save();
  }

  public get showTouchControls(): boolean {
    return this.data.showTouchControls;
  }

  public set showTouchControls(val: boolean) {
    this.data.showTouchControls = val;
    this.save();
  }

  public get unlockedLevel(): number {
    return this.data.unlockedLevel;
  }

  public getStars(level: number): number {
    return this.data.levelStars[level] ?? 0;
  }

  public isLevelUnlocked(level: number): boolean {
    if (level <= 1) return true;
    if (level === 5) {
      return [1, 2, 3, 4].every((l) => (this.data.levelStars[l] ?? 0) > 0);
    }
    return level <= this.data.unlockedLevel;
  }

  public completeLevel(level: number, stars: number): void {
    const prev = this.data.levelStars[level] ?? 0;
    this.data.levelStars[level] = Math.max(prev, Math.min(3, stars));
    if (level >= this.data.unlockedLevel && level < 5) {
      this.data.unlockedLevel = level + 1;
    }
    this.save();
  }
}

export const gameState = new GameStateManager();
