export type CandyColor = 0 | 1 | 2 | 3 | 4 | 5;

export type SpecialType = 'none' | 'striped-h' | 'striped-v' | 'wrapped' | 'color-bomb';

export interface Tile {
  id: number;
  color: CandyColor;
  special: SpecialType;
  row: number;
  col: number;
  // Visual interpolated grid coordinates (in cell units)
  x: number;
  y: number;
  scale: number;
  alpha: number;
  rotation: number;
  vy: number;
  bouncePhase: number;
  pulsePhase: number;
  popping: boolean;
}

export interface CellState {
  active: boolean; // false = cutout hole
  ice: number; // 0 = none, 1 = thin ice, 2 = thick double ice
  frosting: number; // 0 = none, 1 = cream block, 2 = sugar stone block
}

export type GoalType = 'score' | 'ice' | 'frosting' | 'color';

export interface LevelGoal {
  type: GoalType;
  target: number;
  color?: CandyColor;
}

export interface WorldTheme {
  id: number;
  name: string;
  subtitle: string;
  levelStart: number;
  levelEnd: number;
  bgImage: string;
  accent: string;
  accentSoft: string;
  boardTint: string;
  scrim: string;
}

export interface LevelDef {
  id: number;
  worldId: number;
  rows: number;
  cols: number;
  colors: number; // 4, 5, or 6
  moves: number;
  goals: LevelGoal[];
  starThresholds: [number, number, number];
  layoutMask: number[][]; // 1 = playable, 0 = hole
  iceMap: number[][]; // 0, 1, 2
  frostingMap: number[][]; // 0, 1, 2
}

export interface HintMove {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  priority: number;
}

export interface ProgressEntry {
  stars: number;
  bestScore: number;
}

export type ProgressMap = Record<number, ProgressEntry>;

export interface AudioSettings {
  musicOn: boolean;
  sfxOn: boolean;
  musicVolume: number; // 0 to 100
  sfxVolume: number; // 0 to 100
}

export type GameScreen = 'home' | 'map' | 'playing';

export type RoundStatus = 'playing' | 'won' | 'lost';

export interface GoalProgress {
  type: GoalType;
  color?: CandyColor;
  target: number;
  current: number;
}

export interface GameSnapshot {
  levelId: number;
  score: number;
  movesLeft: number;
  starsEarned: number;
  starThresholds: [number, number, number];
  goals: GoalProgress[];
  combo: number;
  status: RoundStatus;
  hintActive: boolean;
  shuffling: boolean;
  isBusy: boolean;
  message: string | null;
}

export const CANDY_META: Record<
  CandyColor,
  { name: string; primary: string; light: string; dark: string; glow: string }
> = {
  0: {
    name: 'Dâu tây',
    primary: '#E83A5D',
    light: '#FF8CA0',
    dark: '#8C1532',
    glow: 'rgba(232, 58, 93, 0.55)',
  },
  1: {
    name: 'Cam mật',
    primary: '#F58A1F',
    light: '#FFD07A',
    dark: '#9E4306',
    glow: 'rgba(245, 138, 31, 0.55)',
  },
  2: {
    name: 'Bạc hà',
    primary: '#1DB87D',
    light: '#7CF2BE',
    dark: '#0A6A46',
    glow: 'rgba(29, 184, 125, 0.55)',
  },
  3: {
    name: 'Việt quất',
    primary: '#2A8AE8',
    light: '#8CD4FF',
    dark: '#0F438A',
    glow: 'rgba(42, 138, 232, 0.55)',
  },
  4: {
    name: 'Nho tím',
    primary: '#9B4DE8',
    light: '#D9AEFF',
    dark: '#4F1A8A',
    glow: 'rgba(155, 77, 232, 0.55)',
  },
  5: {
    name: 'Chanh vàng',
    primary: '#E9C11E',
    light: '#FFF194',
    dark: '#946C04',
    glow: 'rgba(233, 193, 30, 0.55)',
  },
};
