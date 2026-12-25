import type { CandyColor, LevelDef, LevelGoal, WorldTheme } from './types';

export const WORLDS: WorldTheme[] = [
  {
    id: 1,
    name: 'Vương Quốc Kem',
    subtitle: 'Màn 1–20',
    levelStart: 1,
    levelEnd: 20,
    bgImage: '/src/assets/images/world_cream_meadow_1798179644383.jpg',
    accent: '#E83A5D',
    accentSoft: 'rgba(232, 58, 93, 0.2)',
    boardTint: 'rgba(42, 24, 38, 0.68)',
    scrim: 'linear-gradient(180deg, rgba(42,20,34,0.48) 0%, rgba(30,14,28,0.68) 100%)',
  },
  {
    id: 2,
    name: 'Vườn Dâu Tươi',
    subtitle: 'Màn 21–40',
    levelStart: 21,
    levelEnd: 40,
    bgImage: '/src/assets/images/world_berry_garden_1798179645115.jpg',
    accent: '#1DB87D',
    accentSoft: 'rgba(29, 184, 125, 0.22)',
    boardTint: 'rgba(18, 36, 30, 0.68)',
    scrim: 'linear-gradient(180deg, rgba(16,32,26,0.46) 0%, rgba(12,26,22,0.72) 100%)',
  },
  {
    id: 3,
    name: 'Hồ Mật Ong',
    subtitle: 'Màn 41–60',
    levelStart: 41,
    levelEnd: 60,
    bgImage: '/src/assets/images/world_honey_lake_1798179644734.jpg',
    accent: '#F58A1F',
    accentSoft: 'rgba(245, 138, 31, 0.22)',
    boardTint: 'rgba(42, 28, 22, 0.70)',
    scrim: 'linear-gradient(180deg, rgba(40,24,18,0.46) 0%, rgba(28,16,14,0.74) 100%)',
  },
  {
    id: 4,
    name: 'Đảo Bạc Hà',
    subtitle: 'Màn 61–80',
    levelStart: 61,
    levelEnd: 80,
    bgImage: '/src/assets/images/world_mint_island_1798179645936.jpg',
    accent: '#2A8AE8',
    accentSoft: 'rgba(42, 138, 232, 0.22)',
    boardTint: 'rgba(16, 32, 42, 0.70)',
    scrim: 'linear-gradient(180deg, rgba(14,28,38,0.46) 0%, rgba(10,20,30,0.74) 100%)',
  },
  {
    id: 5,
    name: 'Đỉnh Tinh Thể',
    subtitle: 'Màn 81–100',
    levelStart: 81,
    levelEnd: 100,
    bgImage: '/src/assets/images/world_crystal_peak_1798179646362.jpg',
    accent: '#9B4DE8',
    accentSoft: 'rgba(155, 77, 232, 0.24)',
    boardTint: 'rgba(26, 18, 44, 0.72)',
    scrim: 'linear-gradient(180deg, rgba(20,12,38,0.42) 0%, rgba(14,8,28,0.72) 100%)',
  },
];

export const TOTAL_LEVELS = 100;

export function getWorldForLevel(levelId: number): WorldTheme {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelId));
  const idx = Math.floor((clamped - 1) / 20);
  return WORLDS[idx] ?? WORLDS[0];
}

// Curated symmetric 8x8 masks so all 100 maps feel distinct yet always playable
const MASK_TEMPLATES: number[][][] = [
  // 0: Full 8x8
  [
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
  ],
  // 1: Soft Rounded Corners
  [
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
  ],
  // 2: Royal Cross Cut
  [
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
  ],
  // 3: Waist / Hourglass
  [
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
  ],
  // 4: Center Garden Window
  [
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 0, 0, 1, 1, 1],
    [1, 1, 1, 0, 0, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
  ],
  // 5: Twin Arch
  [
    [0, 1, 1, 0, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 0, 0, 1, 1, 0],
  ],
  // 6: Terrace
  [
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
  ],
  // 7: Side Wings
  [
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
  ],
];

function createEmptyGrid(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => Array(cols).fill(0));
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildLevel(id: number): LevelDef {
  const rows = 8;
  const cols = 8;
  const world = getWorldForLevel(id);
  const rand = seededRand(id * 9187 + 421);
  const tier = Math.floor((id - 1) / 20); // 0..4
  const localIdx = (id - 1) % 20; // 0..19

  // First 3 levels are classic welcoming full 8x8 boards
  const maskIdx = id <= 3 ? 0 : (id === 4 ? 1 : Math.floor((id * 3 + tier) % MASK_TEMPLATES.length));
  const layoutMask = MASK_TEMPLATES[maskIdx].map((r) => [...r]);

  const iceMap = createEmptyGrid(rows, cols);
  const frostingMap = createEmptyGrid(rows, cols);

  // Number of colors gently scales up for strategic depth
  const colors = id <= 6 ? 5 : id <= 38 ? 5 : localIdx % 3 === 0 ? 6 : 5;

  // Choose objective archetype deterministically with variety
  let iceCount = 0;
  let frostingCount = 0;

  const pattern = id <= 2 ? 'score' : id <= 4 ? 'color' : id % 4 === 0 ? 'frosting' : id % 3 === 0 ? 'ice+color' : id % 2 === 1 ? 'ice' : 'color';

  if (pattern === 'ice' || pattern === 'ice+color') {
    const targetIceCells = Math.min(28, 6 + Math.floor(id * 0.24));
    const doubleChance = id < 18 ? 0 : Math.min(0.65, (id - 15) / 90);
    // Symmetric ice seeding around center for aesthetic balance
    for (let r = 1; r <= 6; r++) {
      for (let c = 0; c <= 3; c++) {
        if (iceCount >= targetIceCells) break;
        if (!layoutMask[r][c]) continue;
        const distCenter = Math.abs(r - 3.5) + Math.abs(c - 3.5);
        const prob = Math.max(0.18, 0.72 - distCenter * 0.1 + tier * 0.08);
        if (rand() < prob) {
          const strength = rand() < doubleChance ? 2 : 1;
          iceMap[r][c] = strength;
          iceCount += 1;
          const mc = cols - 1 - c;
          if (layoutMask[r][mc] && mc !== c) {
            iceMap[r][mc] = strength;
            iceCount += 1;
          }
        }
      }
    }
    // Guarantee minimum ice if pattern wants ice
    if (iceCount < 4) {
      for (let r = 2; r <= 5 && iceCount < 6; r++) {
        for (let c = 2; c <= 5 && iceCount < 6; c++) {
          if (layoutMask[r][c] && iceMap[r][c] === 0) {
            iceMap[r][c] = 1;
            iceCount += 1;
          }
        }
      }
    }
  }

  if (pattern === 'frosting' || (id >= 26 && id % 5 === 0)) {
    const targetBlocks = Math.min(14, 4 + Math.floor(tier * 2 + (localIdx % 5)));
    const rowsOrder = id % 2 === 0 ? [5, 6, 4] : [3, 4, 2, 5];
    for (const r of rowsOrder) {
      if (frostingCount >= targetBlocks) break;
      for (let c = 1; c <= 3; c++) {
        if (frostingCount >= targetBlocks) break;
        if (!layoutMask[r][c] || iceMap[r][c] > 0) continue;
        if (rand() < 0.65 || frostingCount < 4) {
          const str = id >= 48 && rand() < 0.4 ? 2 : 1;
          frostingMap[r][c] = str;
          frostingCount += 1;
          const mc = cols - 1 - c;
          if (layoutMask[r][mc] && iceMap[r][mc] === 0 && mc !== c) {
            frostingMap[r][mc] = str;
            frostingCount += 1;
          }
        }
      }
    }
  }

  // Ensure frosting cells don't also carry ice
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (frostingMap[r][c] > 0) iceMap[r][c] = 0;
    }
  }

  // Recount exact active obstacle totals
  iceCount = 0;
  frostingCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (layoutMask[r][c] && iceMap[r][c] > 0) iceCount += 1;
      if (layoutMask[r][c] && frostingMap[r][c] > 0) frostingCount += 1;
    }
  }

  const goals: LevelGoal[] = [];
  if (iceCount > 0) {
    goals.push({ type: 'ice', target: iceCount });
  }
  if (frostingCount > 0) {
    goals.push({ type: 'frosting', target: frostingCount });
  }

  if (pattern === 'color' || pattern === 'ice+color' || goals.length === 0) {
    if (pattern === 'score') {
      const targetScore = 1600 + id * 450;
      goals.push({ type: 'score', target: targetScore });
    } else {
      const primaryColor = Math.floor(rand() * colors) as CandyColor;
      const amount = Math.min(42, 14 + Math.floor(id * 0.24));
      goals.push({ type: 'color', color: primaryColor, target: amount });
      if (goals.length === 1 && id >= 12) {
        const secondColor = ((primaryColor + 1 + Math.floor(rand() * (colors - 1))) % colors) as CandyColor;
        goals.push({
          type: 'color',
          color: secondColor,
          target: Math.min(34, 12 + Math.floor(id * 0.16)),
        });
      }
    }
  }

  // Fair, satisfying move budget
  const baseMoves = 20 + Math.floor(tier * 2) + (iceCount > 16 ? 4 : 0) + (frostingCount > 8 ? 3 : 0);
  const moves = Math.max(18, Math.min(34, baseMoves + (localIdx % 5 === 0 ? 3 : 0) - (id > 70 ? 1 : 0)));

  const star1 = 1500 + id * 140;
  const star2 = Math.round(star1 * 1.65);
  const star3 = Math.round(star1 * 2.45);

  return {
    id,
    worldId: world.id,
    rows,
    cols,
    colors,
    moves,
    goals,
    starThresholds: [star1, star2, star3],
    layoutMask,
    iceMap,
    frostingMap,
  };
}

export const ALL_LEVELS: LevelDef[] = Array.from({ length: TOTAL_LEVELS }, (_, i) => buildLevel(i + 1));

export function getLevel(id: number): LevelDef {
  const idx = Math.max(0, Math.min(TOTAL_LEVELS - 1, id - 1));
  return ALL_LEVELS[idx];
}
