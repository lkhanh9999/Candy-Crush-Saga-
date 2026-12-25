import { gameAudio } from './audio';
import {
  drawBoardCellCached,
  drawCandyCached,
  drawFrostingBlockCached,
} from './candyArt';
import {
  CANDY_META,
  type CandyColor,
  type CellState,
  type GameSnapshot,
  type GoalProgress,
  type HintMove,
  type LevelDef,
  type RoundStatus,
  type SpecialType,
  type Tile,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'diamond';
}

interface RingEffect {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface SwapAnim {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  t: number;
  duration: number;
  reverting: boolean;
  tileA: Tile;
  tileB: Tile;
}

interface MatchGroup {
  cells: Array<{ r: number; c: number }>;
  color: CandyColor;
  orientation: 'h' | 'v' | 'both';
  specialToSpawn: SpecialType;
  spawnR: number;
  spawnC: number;
}

const COMBO_LABELS = [
  '',
  '',
  'Ngọt ngào!',
  'Tuyệt vời!',
  'Xuất sắc!',
  'Siêu phẩm!',
  'Huyền thoại!',
];

export class Match3Engine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onSnapshot: (snap: GameSnapshot) => void;

  private level!: LevelDef;
  private cells: CellState[][] = [];
  private grid: (Tile | null)[][] = [];
  private nextTileId = 1;

  // Game metrics
  private score = 0;
  private movesLeft = 20;
  private iceRemaining = 0;
  private iceInitial = 0;
  private frostingRemaining = 0;
  private frostingInitial = 0;
  private colorCollected: Record<number, number> = {};
  private combo = 0;
  private status: RoundStatus = 'playing';
  private shuffling = false;
  private message: string | null = null;
  private messageTimer = 0;

  // Board geometry in CSS pixels
  private viewW = 0;
  private viewH = 0;
  private cellSize = 48;
  private boardX = 0;
  private boardY = 0;

  // Interaction
  private selected: { r: number; c: number } | null = null;
  private dragStartCell: { r: number; c: number } | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragging = false;

  // Hints
  private idleTime = 0;
  private currentHint: HintMove | null = null;
  private hintActive = false;
  private manualHint = false;

  // State machine / animations
  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private swapAnim: SwapAnim | null = null;
  private busy = false;
  private pendingResolveTimer = 0;
  private resolvePhase: 'none' | 'pop' | 'fall' | 'bonus' = 'none';
  private shakeTime = 0;
  private shakeIntensity = 0;
  private bonusTimer = 0;

  // FX pools
  private particles: Particle[] = [];
  private rings: RingEffect[] = [];
  private beams: BeamEffect[] = [];
  private floats: FloatingText[] = [];

  private resizeObserver: ResizeObserver | null = null;
  private lastSnapshotTime = 0;
  private lastRenderTime = 0;
  private needsRender = true;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.onSnapshot = onSnapshot;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.tick = this.tick.bind(this);

    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }
    this.resize();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.resizeObserver?.disconnect();
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(120, Math.floor(rect.width));
    const h = Math.max(120, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.needsRender = true;

    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.level) {
      const pad = 10;
      const availW = w - pad * 2;
      const availH = h - pad * 2;
      this.cellSize = Math.floor(Math.min(availW / this.level.cols, availH / this.level.rows));
      const bw = this.cellSize * this.level.cols;
      const bh = this.cellSize * this.level.rows;
      this.boardX = Math.floor((w - bw) / 2);
      this.boardY = Math.floor((h - bh) / 2);
    }
  }

  public loadLevel(level: LevelDef): void {
    this.level = level;
    this.score = 0;
    this.movesLeft = level.moves;
    this.combo = 0;
    this.status = 'playing';
    this.shuffling = false;
    this.message = null;
    this.messageTimer = 0;
    this.selected = null;
    this.dragging = false;
    this.swapAnim = null;
    this.busy = false;
    this.resolvePhase = 'none';
    this.pendingResolveTimer = 0;
    this.bonusTimer = 0;
    this.idleTime = 0;
    this.hintActive = false;
    this.manualHint = false;
    this.currentHint = null;
    this.colorCollected = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.floats = [];

    this.iceInitial = 0;
    this.frostingInitial = 0;
    this.cells = Array.from({ length: level.rows }, (_, r) =>
      Array.from({ length: level.cols }, (_, c) => {
        const active = level.layoutMask[r][c] === 1;
        const frosting = active ? level.frostingMap[r][c] : 0;
        const ice = active && frosting === 0 ? level.iceMap[r][c] : 0;
        if (ice > 0) this.iceInitial += 1;
        if (frosting > 0) this.frostingInitial += 1;
        return { active, ice, frosting };
      })
    );
    this.iceRemaining = this.iceInitial;
    this.frostingRemaining = this.frostingInitial;

    this.generateInitialBoard();
    this.resize();
    this.emitSnapshot(true);
  }

  private randomColor(): CandyColor {
    return Math.floor(Math.random() * this.level.colors) as CandyColor;
  }

  private createTile(r: number, c: number, color: CandyColor, special: SpecialType = 'none', spawnYOffset = 0): Tile {
    return {
      id: this.nextTileId++,
      color,
      special,
      row: r,
      col: c,
      x: c,
      y: r + spawnYOffset,
      scale: spawnYOffset < 0 ? 0.85 : 1,
      alpha: 1,
      rotation: 0,
      vy: 0,
      bouncePhase: 0,
      pulsePhase: Math.random() * Math.PI * 2,
      popping: false,
    };
  }

  private generateInitialBoard(): void {
    const { rows, cols } = this.level;
    this.grid = Array.from({ length: rows }, () => Array<Tile | null>(cols).fill(null));

    for (let attempt = 0; attempt < 15; attempt++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = this.cells[r][c];
          if (!cell.active || cell.frosting > 0) {
            this.grid[r][c] = null;
            continue;
          }
          // Pick a color that avoids immediate 3-in-a-row
          const forbidden = new Set<number>();
          if (
            c >= 2 &&
            this.grid[r][c - 1]?.color !== undefined &&
            this.grid[r][c - 1]?.color === this.grid[r][c - 2]?.color
          ) {
            forbidden.add(this.grid[r][c - 1]!.color);
          }
          if (
            r >= 2 &&
            this.grid[r - 1][c]?.color !== undefined &&
            this.grid[r - 1][c]?.color === this.grid[r - 2][c]?.color
          ) {
            forbidden.add(this.grid[r - 1][c]!.color);
          }
          const choices: CandyColor[] = [];
          for (let k = 0; k < this.level.colors; k++) {
            if (!forbidden.has(k)) choices.push(k as CandyColor);
          }
          const color =
            choices.length > 0
              ? choices[Math.floor(Math.random() * choices.length)]
              : this.randomColor();
          this.grid[r][c] = this.createTile(r, c, color, 'none', -1.8 - (rows - r) * 0.14);
        }
      }
      const hint = this.findBestHint();
      if (hint) {
        this.currentHint = hint;
        return;
      }
    }
    this.currentHint = null;
  }

  public triggerHint(): void {
    gameAudio.unlock();
    if (this.status !== 'playing' || this.busy) return;
    const hint = this.findBestHint();
    if (hint) {
      this.currentHint = hint;
      this.hintActive = true;
      this.manualHint = true;
      this.idleTime = 5;
      gameAudio.sfxHint();
      // Gently sparkle both hinted tiles
      const p1 = this.cellCenter(hint.r1, hint.c1);
      const p2 = this.cellCenter(hint.r2, hint.c2);
      this.spawnRing(p1.x, p1.y, this.cellSize * 0.65, '#FFF6C4', 0.45, 3);
      this.spawnRing(p2.x, p2.y, this.cellSize * 0.65, '#FFF6C4', 0.45, 3);
      this.emitSnapshot(true);
    } else {
      this.shuffleBoard();
    }
  }

  public shuffleBoard(): void {
    if (this.status !== 'playing' || this.busy) return;
    const movableCoords: Array<{ r: number; c: number }> = [];
    const tiles: Tile[] = [];
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const t = this.grid[r][c];
        if (t && this.cells[r][c].active && this.cells[r][c].frosting === 0) {
          movableCoords.push({ r, c });
          tiles.push(t);
        }
      }
    }
    if (tiles.length < 3) return;

    this.shuffling = true;
    this.message = 'Xáo trộn bàn kẹo!';
    this.messageTimer = 1.4;
    gameAudio.sfxShuffle();

    let foundValid = false;
    for (let attempt = 0; attempt < 25; attempt++) {
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = tiles[i];
        tiles[i] = tiles[j];
        tiles[j] = tmp;
      }
      movableCoords.forEach((coord, idx) => {
        const t = tiles[idx];
        t.row = coord.r;
        t.col = coord.c;
        this.grid[coord.r][coord.c] = t;
      });
      if (this.findMatchGroups().length === 0 && this.findBestHint() !== null) {
        foundValid = true;
        break;
      }
    }

    // Fallback: recolor a trio if board is extremely constrained
    if (!foundValid) {
      for (let r = 0; r < this.level.rows; r++) {
        for (let c = 0; c < this.level.cols; c++) {
          const t = this.grid[r][c];
          if (t && t.special === 'none') {
            t.color = this.randomColor();
          }
        }
      }
      // Guarantee one clear horizontal match possibility
      for (let r = 0; r < this.level.rows; r++) {
        for (let c = 0; c < this.level.cols - 3; c++) {
          const a = this.grid[r][c];
          const b = this.grid[r][c + 1];
          const d = this.grid[r][c + 3];
          if (a && b && d && a.special === 'none' && b.special === 'none' && d.special === 'none') {
            b.color = a.color;
            d.color = a.color;
            foundValid = true;
            break;
          }
        }
        if (foundValid) break;
      }
    }

    this.currentHint = this.findBestHint();
    this.hintActive = false;
    this.manualHint = false;
    this.idleTime = 0;
    window.setTimeout(() => {
      if (!this.destroyed) {
        this.shuffling = false;
        this.emitSnapshot(true);
      }
    }, 550);
    this.emitSnapshot(true);
  }

  private getGoalsProgress(): GoalProgress[] {
    return this.level.goals.map((g) => {
      let current = 0;
      if (g.type === 'score') current = this.score;
      else if (g.type === 'ice') current = this.iceInitial - this.iceRemaining;
      else if (g.type === 'frosting') current = this.frostingInitial - this.frostingRemaining;
      else if (g.type === 'color' && g.color !== undefined) current = this.colorCollected[g.color] ?? 0;
      return {
        type: g.type,
        color: g.color,
        target: g.target,
        current: Math.min(g.target, current),
      };
    });
  }

  private areGoalsComplete(): boolean {
    return this.getGoalsProgress().every((g) => g.current >= g.target);
  }

  private computeStars(): number {
    const [s1, s2, s3] = this.level.starThresholds;
    if (this.score >= s3) return 3;
    if (this.score >= s2) return 2;
    if (this.score >= s1) return 1;
    return this.status === 'won' ? 1 : 0;
  }

  private emitSnapshot(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotTime < 65) return;
    this.lastSnapshotTime = now;
    this.onSnapshot({
      levelId: this.level.id,
      score: this.score,
      movesLeft: this.movesLeft,
      starsEarned: this.computeStars(),
      starThresholds: this.level.starThresholds,
      goals: this.getGoalsProgress(),
      combo: this.combo,
      status: this.status,
      hintActive: this.hintActive,
      shuffling: this.shuffling,
      isBusy: this.busy,
      message: this.message,
    });
  }

  private cellCenter(r: number, c: number): { x: number; y: number } {
    return {
      x: this.boardX + (c + 0.5) * this.cellSize,
      y: this.boardY + (r + 0.5) * this.cellSize,
    };
  }

  private pointToCell(clientX: number, clientY: number): { r: number; c: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const c = Math.floor((x - this.boardX) / this.cellSize);
    const r = Math.floor((y - this.boardY) / this.cellSize);
    if (r < 0 || c < 0 || r >= this.level.rows || c >= this.level.cols) return null;
    if (!this.cells[r][c].active || this.cells[r][c].frosting > 0) return null;
    if (!this.grid[r][c]) return null;
    return { r, c };
  }

  private handlePointerDown(e: PointerEvent): void {
    gameAudio.unlock();
    if (this.status !== 'playing' || this.busy || this.swapAnim) return;
    const cell = this.pointToCell(e.clientX, e.clientY);
    if (!cell) {
      this.selected = null;
      return;
    }

    this.dragStartCell = cell;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragging = true;

    if (this.selected) {
      const dr = Math.abs(this.selected.r - cell.r);
      const dc = Math.abs(this.selected.c - cell.c);
      if (dr + dc === 1) {
        this.attemptSwap(this.selected.r, this.selected.c, cell.r, cell.c);
        this.selected = null;
        this.dragging = false;
        return;
      } else if (dr === 0 && dc === 0) {
        this.selected = null;
        return;
      }
    }

    this.selected = cell;
    gameAudio.sfxSelect();
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragging || !this.dragStartCell || this.busy || this.swapAnim || this.status !== 'playing') return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    const threshold = Math.max(14, this.cellSize * 0.28);
    if (Math.hypot(dx, dy) < threshold) return;

    let tr = this.dragStartCell.r;
    let tc = this.dragStartCell.c;
    if (Math.abs(dx) > Math.abs(dy)) {
      tc += dx > 0 ? 1 : -1;
    } else {
      tr += dy > 0 ? 1 : -1;
    }

    this.dragging = false;
    this.selected = null;
    if (
      tr >= 0 &&
      tc >= 0 &&
      tr < this.level.rows &&
      tc < this.level.cols &&
      this.cells[tr][tc].active &&
      this.cells[tr][tc].frosting === 0 &&
      this.grid[tr][tc]
    ) {
      this.attemptSwap(this.dragStartCell.r, this.dragStartCell.c, tr, tc);
    }
  }

  private handlePointerUp(): void {
    this.dragging = false;
    this.dragStartCell = null;
  }

  private attemptSwap(r1: number, c1: number, r2: number, c2: number): void {
    const a = this.grid[r1][c1];
    const b = this.grid[r2][c2];
    if (!a || !b) return;
    this.hintActive = false;
    this.manualHint = false;
    this.idleTime = 0;
    this.busy = true;
    gameAudio.sfxSwap();

    // Swap in model temporarily
    this.grid[r1][c1] = b;
    this.grid[r2][c2] = a;
    a.row = r2;
    a.col = c2;
    b.row = r1;
    b.col = c1;

    this.swapAnim = {
      r1,
      c1,
      r2,
      c2,
      t: 0,
      duration: 0.14,
      reverting: false,
      tileA: a,
      tileB: b,
    };
  }

  private completeSwap(): void {
    const anim = this.swapAnim;
    this.swapAnim = null;
    if (!anim) {
      this.busy = false;
      return;
    }
    if (anim.reverting) {
      this.busy = false;
      return;
    }

    const { r1, c1, r2, c2, tileA, tileB } = anim;
    const isSpecialCombo =
      (tileA.special === 'color-bomb' && tileB.special !== undefined) ||
      (tileB.special === 'color-bomb' && tileA.special !== undefined) ||
      (tileA.special !== 'none' && tileB.special !== 'none');

    if (isSpecialCombo) {
      this.movesLeft = Math.max(0, this.movesLeft - 1);
      this.combo = 1;
      this.triggerSpecialCombo(r1, c1, r2, c2, tileA, tileB);
      this.resolvePhase = 'fall';
      this.pendingResolveTimer = 0.24;
      this.emitSnapshot(true);
      return;
    }

    const groups = this.findMatchGroups({ r: r2, c: c2 }, { r: r1, c: c1 });
    if (groups.length === 0) {
      // Revert invalid swap smoothly
      this.grid[r1][c1] = tileA;
      this.grid[r2][c2] = tileB;
      tileA.row = r1;
      tileA.col = c1;
      tileB.row = r2;
      tileB.col = c2;
      gameAudio.sfxInvalid();
      this.swapAnim = {
        r1: r2,
        c1: c2,
        r2: r1,
        c2: c1,
        t: 0,
        duration: 0.14,
        reverting: true,
        tileA: tileB,
        tileB: tileA,
      };
      return;
    }

    this.movesLeft = Math.max(0, this.movesLeft - 1);
    this.combo = 1;
    this.clearMatchGroups(groups);
    this.resolvePhase = 'fall';
    this.pendingResolveTimer = 0.18;
    this.emitSnapshot(true);
  }

  private findMatchGroups(
    preferA?: { r: number; c: number },
    preferB?: { r: number; c: number }
  ): MatchGroup[] {
    const { rows, cols } = this.level;
    interface Run {
      cells: Array<{ r: number; c: number }>;
      color: CandyColor;
      orientation: 'h' | 'v';
    }
    const runs: Run[] = [];

    // Horizontal runs
    for (let r = 0; r < rows; r++) {
      let c = 0;
      while (c < cols) {
        const t = this.grid[r][c];
        if (!t || t.special === 'color-bomb') {
          c++;
          continue;
        }
        let end = c + 1;
        while (
          end < cols &&
          this.grid[r][end] &&
          this.grid[r][end]!.special !== 'color-bomb' &&
          this.grid[r][end]!.color === t.color
        ) {
          end++;
        }
        const len = end - c;
        if (len >= 3) {
          const cells = [];
          for (let k = c; k < end; k++) cells.push({ r, c: k });
          runs.push({ cells, color: t.color, orientation: 'h' });
        }
        c = end;
      }
    }

    // Vertical runs
    for (let c = 0; c < cols; c++) {
      let r = 0;
      while (r < rows) {
        const t = this.grid[r][c];
        if (!t || t.special === 'color-bomb') {
          r++;
          continue;
        }
        let end = r + 1;
        while (
          end < rows &&
          this.grid[end][c] &&
          this.grid[end][c]!.special !== 'color-bomb' &&
          this.grid[end][c]!.color === t.color
        ) {
          end++;
        }
        const len = end - r;
        if (len >= 3) {
          const cells = [];
          for (let k = r; k < end; k++) cells.push({ r: k, c });
          runs.push({ cells, color: t.color, orientation: 'v' });
        }
        r = end;
      }
    }

    if (runs.length === 0) return [];

    // Merge intersecting runs of same color (detects L/T wrapped candies!)
    const used = Array(runs.length).fill(false);
    const groups: MatchGroup[] = [];

    for (let i = 0; i < runs.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      const cluster: Run[] = [runs[i]];
      let changed = true;
      while (changed) {
        changed = false;
        for (let j = 0; j < runs.length; j++) {
          if (used[j] || runs[j].color !== runs[i].color) continue;
          const overlaps = cluster.some((cr) =>
            cr.cells.some((a) => runs[j].cells.some((b) => a.r === b.r && a.c === b.c))
          );
          if (overlaps) {
            used[j] = true;
            cluster.push(runs[j]);
            changed = true;
          }
        }
      }

      const cellMap = new Map<string, { r: number; c: number }>();
      let hasH = false;
      let hasV = false;
      let maxRunLen = 0;
      for (const rItem of cluster) {
        if (rItem.orientation === 'h') hasH = true;
        else hasV = true;
        if (rItem.cells.length > maxRunLen) maxRunLen = rItem.cells.length;
        for (const p of rItem.cells) {
          cellMap.set(`${p.r},${p.c}`, p);
        }
      }

      const mergedCells = Array.from(cellMap.values());
      let specialToSpawn: SpecialType = 'none';
      if (maxRunLen >= 5) {
        specialToSpawn = 'color-bomb';
      } else if (hasH && hasV && mergedCells.length >= 5) {
        specialToSpawn = 'wrapped';
      } else if (maxRunLen === 4) {
        specialToSpawn = hasH ? 'striped-v' : 'striped-h';
      }

      // Prefer spawning special candy at swapped tile position
      let spawnCell = mergedCells[Math.floor(mergedCells.length / 2)];
      if (preferA && cellMap.has(`${preferA.r},${preferA.c}`)) {
        spawnCell = preferA;
      } else if (preferB && cellMap.has(`${preferB.r},${preferB.c}`)) {
        spawnCell = preferB;
      }

      groups.push({
        cells: mergedCells,
        color: runs[i].color,
        orientation: hasH && hasV ? 'both' : hasH ? 'h' : 'v',
        specialToSpawn,
        spawnR: spawnCell.r,
        spawnC: spawnCell.c,
      });
    }

    return groups;
  }

  private triggerSpecialCombo(
    r1: number,
    c1: number,
    r2: number,
    c2: number,
    a: Tile,
    b: Tile
  ): void {
    const clearSet = new Set<string>();
    const addCell = (r: number, c: number) => {
      if (r >= 0 && c >= 0 && r < this.level.rows && c < this.level.cols && this.cells[r][c].active) {
        clearSet.add(`${r},${c}`);
      }
    };

    const center = this.cellCenter(r2, c2);
    const isBombA = a.special === 'color-bomb';
    const isBombB = b.special === 'color-bomb';
    const isWrapA = a.special === 'wrapped';
    const isWrapB = b.special === 'wrapped';
    const isStripeA = a.special === 'striped-h' || a.special === 'striped-v';
    const isStripeB = b.special === 'striped-h' || b.special === 'striped-v';

    if (isBombA && isBombB) {
      // Clear entire board!
      for (let r = 0; r < this.level.rows; r++) {
        for (let c = 0; c < this.level.cols; c++) addCell(r, c);
      }
      this.spawnRing(center.x, center.y, this.cellSize * 5.2, '#FFF3B0', 0.65, 8);
      this.addShake(10, 0.35);
      this.spawnFloat(center.x, center.y, 'Siêu nổ cầu vồng!', '#FFE066', 1.35);
      gameAudio.sfxColorBomb();
      gameAudio.sfxBomb();
    } else if (isBombA || isBombB) {
      const other = isBombA ? b : a;
      const bombPos = isBombA ? this.cellCenter(r2, c2) : this.cellCenter(r1, c1);
      addCell(r1, c1);
      addCell(r2, c2);
      const targetColor = other.color;
      const transformTo = other.special;
      gameAudio.sfxColorBomb();
      this.addShake(7, 0.25);

      for (let r = 0; r < this.level.rows; r++) {
        for (let c = 0; c < this.level.cols; c++) {
          const t = this.grid[r][c];
          if (t && t.color === targetColor) {
            const pt = this.cellCenter(r, c);
            this.beams.push({
              x1: bombPos.x,
              y1: bombPos.y,
              x2: pt.x,
              y2: pt.y,
              color: CANDY_META[targetColor].light,
              width: 5,
              life: 0.32,
              maxLife: 0.32,
            });
            if (transformTo === 'striped-h' || transformTo === 'striped-v') {
              t.special = Math.random() < 0.5 ? 'striped-h' : 'striped-v';
            } else if (transformTo === 'wrapped') {
              t.special = 'wrapped';
            }
            addCell(r, c);
          }
        }
      }
      this.spawnFloat(center.x, center.y, 'Bão cầu vồng!', CANDY_META[targetColor].light, 1.25);
    } else if (isWrapA && isWrapB) {
      // Mega 5x5 explosion
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) addCell(r2 + dr, c2 + dc);
      }
      this.spawnRing(center.x, center.y, this.cellSize * 3.1, '#FFE08A', 0.5, 7);
      this.addShake(9, 0.28);
      this.spawnFloat(center.x, center.y, 'Đại nổ 5×5!', '#FFD166', 1.25);
      gameAudio.sfxBomb();
    } else if ((isStripeA && isWrapB) || (isWrapA && isStripeB)) {
      // Giant 3-row + 3-col laser cross!
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r2 + dr;
        if (rr >= 0 && rr < this.level.rows) {
          for (let c = 0; c < this.level.cols; c++) addCell(rr, c);
          this.spawnBeamRow(rr, '#FFFFFF', 14);
        }
      }
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c2 + dc;
        if (cc >= 0 && cc < this.level.cols) {
          for (let r = 0; r < this.level.rows; r++) addCell(r, cc);
          this.spawnBeamCol(cc, '#FFFFFF', 14);
        }
      }
      this.addShake(9, 0.3);
      this.spawnFloat(center.x, center.y, 'Chữ thập ánh sáng!', '#FFFFFF', 1.22);
      gameAudio.sfxStriped();
      gameAudio.sfxBomb();
    } else if (isStripeA && isStripeB) {
      // Cross laser blast (1 row + 1 col)
      for (let c = 0; c < this.level.cols; c++) addCell(r2, c);
      for (let r = 0; r < this.level.rows; r++) addCell(r, c2);
      this.spawnBeamRow(r2, CANDY_META[a.color].light, 12);
      this.spawnBeamCol(c2, CANDY_META[b.color].light, 12);
      this.addShake(6, 0.2);
      this.spawnFloat(center.x, center.y, 'Tia chữ thập!', '#FFFFFF', 1.15);
      gameAudio.sfxStriped();
    }

    this.executeClearSet(clearSet, []);
  }

  private clearMatchGroups(groups: MatchGroup[]): void {
    const clearSet = new Set<string>();
    const spawns: Array<{ r: number; c: number; color: CandyColor; special: SpecialType }> = [];

    for (const g of groups) {
      for (const p of g.cells) {
        clearSet.add(`${p.r},${p.c}`);
      }
      if (g.specialToSpawn !== 'none') {
        spawns.push({
          r: g.spawnR,
          c: g.spawnC,
          color: g.color,
          special: g.specialToSpawn,
        });
      }
    }

    const total = clearSet.size;
    gameAudio.sfxMatch(this.combo, total);

    // Show celebratory Vietnamese combo callout
    if (this.combo >= 2 || total >= 5) {
      const label =
        this.combo >= COMBO_LABELS.length
          ? 'Thần kỳ!'
          : COMBO_LABELS[Math.max(2, Math.min(this.combo, COMBO_LABELS.length - 1))];
      const first = groups[0].cells[0];
      const pt = this.cellCenter(first.r, first.c);
      this.spawnFloat(pt.x, pt.y - this.cellSize * 0.4, label, '#FFF3B0', 1.18 + Math.min(0.3, this.combo * 0.05));
    }

    this.executeClearSet(clearSet, spawns);
  }

  private executeClearSet(
    initialSet: Set<string>,
    spawns: Array<{ r: number; c: number; color: CandyColor; special: SpecialType }>
  ): void {
    const spawnKeys = new Set(spawns.map((s) => `${s.r},${s.c}`));
    const queue = Array.from(initialSet);
    const processed = new Set<string>(initialSet);
    const frostingHitSet = new Set<string>();

    // BFS chain reaction for hitting special candies inside the blast
    let i = 0;
    while (i < queue.length) {
      const key = queue[i++];
      const [rs, cs] = key.split(',');
      const r = Number(rs);
      const c = Number(cs);
      const tile = this.grid[r]?.[c];

      // Mark adjacent frosting blocks for damage
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < this.level.rows && nc < this.level.cols) {
          if (this.cells[nr][nc].frosting > 0) {
            frostingHitSet.add(`${nr},${nc}`);
          }
        }
      }

      if (!tile || spawnKeys.has(key)) continue;

      if (tile.special === 'striped-h') {
        this.spawnBeamRow(r, CANDY_META[tile.color].light, 11);
        gameAudio.sfxStriped();
        this.addShake(4.5, 0.16);
        for (let cc = 0; cc < this.level.cols; cc++) {
          const nk = `${r},${cc}`;
          if (!processed.has(nk) && this.cells[r][cc].active) {
            processed.add(nk);
            queue.push(nk);
          }
        }
      } else if (tile.special === 'striped-v') {
        this.spawnBeamCol(c, CANDY_META[tile.color].light, 11);
        gameAudio.sfxStriped();
        this.addShake(4.5, 0.16);
        for (let rr = 0; rr < this.level.rows; rr++) {
          const nk = `${rr},${c}`;
          if (!processed.has(nk) && this.cells[rr][c].active) {
            processed.add(nk);
            queue.push(nk);
          }
        }
      } else if (tile.special === 'wrapped') {
        const center = this.cellCenter(r, c);
        this.spawnRing(center.x, center.y, this.cellSize * 1.9, CANDY_META[tile.color].light, 0.4, 5);
        gameAudio.sfxBomb();
        this.addShake(6, 0.2);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nc >= 0 && nr < this.level.rows && nc < this.level.cols) {
              if (this.cells[nr][nc].frosting > 0) frostingHitSet.add(`${nr},${nc}`);
              const nk = `${nr},${nc}`;
              if (!processed.has(nk) && this.cells[nr][nc].active) {
                processed.add(nk);
                queue.push(nk);
              }
            }
          }
        }
      } else if (tile.special === 'color-bomb') {
        // Randomly pick the most abundant color to clear
        const counts = Array(this.level.colors).fill(0);
        for (let rr = 0; rr < this.level.rows; rr++) {
          for (let cc = 0; cc < this.level.cols; cc++) {
            const tt = this.grid[rr][cc];
            if (tt && tt.special !== 'color-bomb') counts[tt.color]++;
          }
        }
        let bestColor = 0 as CandyColor;
        for (let k = 1; k < counts.length; k++) {
          if (counts[k] > counts[bestColor]) bestColor = k as CandyColor;
        }
        const bombPt = this.cellCenter(r, c);
        gameAudio.sfxColorBomb();
        for (let rr = 0; rr < this.level.rows; rr++) {
          for (let cc = 0; cc < this.level.cols; cc++) {
            const tt = this.grid[rr][cc];
            if (tt && tt.color === bestColor) {
              const pt = this.cellCenter(rr, cc);
              this.beams.push({
                x1: bombPt.x,
                y1: bombPt.y,
                x2: pt.x,
                y2: pt.y,
                color: CANDY_META[bestColor].light,
                width: 4,
                life: 0.28,
                maxLife: 0.28,
              });
              const nk = `${rr},${cc}`;
              if (!processed.has(nk)) {
                processed.add(nk);
                queue.push(nk);
              }
            }
          }
        }
      }
    }

    // Also include frosting directly targeted by beams/blasts
    for (const key of processed) {
      const [rs, cs] = key.split(',');
      const r = Number(rs);
      const c = Number(cs);
      if (this.cells[r][c].frosting > 0) frostingHitSet.add(key);
    }

    // Apply clears, scores, ice & frosting damage
    let gainedScore = 0;
    const comboMult = 1 + (this.combo - 1) * 0.35;
    let avgX = 0;
    let avgY = 0;
    let clearedCount = 0;

    for (const key of processed) {
      const [rs, cs] = key.split(',');
      const r = Number(rs);
      const c = Number(cs);
      const cell = this.cells[r][c];
      const pt = this.cellCenter(r, c);

      if (cell.ice > 0) {
        cell.ice -= 1;
        this.spawnBurst(pt.x, pt.y, '#BAE6FD', 7);
        gameAudio.sfxIce();
        if (cell.ice === 0) {
          this.iceRemaining = Math.max(0, this.iceRemaining - 1);
          gainedScore += 180;
        } else {
          gainedScore += 90;
        }
      }

      if (spawnKeys.has(key)) continue;

      const tile = this.grid[r][c];
      if (tile) {
        this.grid[r][c] = null;
        this.colorCollected[tile.color] = (this.colorCollected[tile.color] ?? 0) + 1;
        this.spawnBurst(pt.x, pt.y, CANDY_META[tile.color].primary, 8);
        this.spawnBurst(pt.x, pt.y, CANDY_META[tile.color].light, 4);
        this.spawnRing(pt.x, pt.y, this.cellSize * 0.62, CANDY_META[tile.color].light, 0.28, 2.5);
        gainedScore += 60;
        avgX += pt.x;
        avgY += pt.y;
        clearedCount += 1;
      }
    }

    // Damage frosting blocks
    for (const fKey of frostingHitSet) {
      const [rs, cs] = fKey.split(',');
      const r = Number(rs);
      const c = Number(cs);
      const cell = this.cells[r][c];
      if (cell.frosting > 0) {
        const pt = this.cellCenter(r, c);
        cell.frosting -= 1;
        this.spawnBurst(pt.x, pt.y, '#F3E5D0', 10);
        gameAudio.sfxIce();
        if (cell.frosting === 0) {
          this.frostingRemaining = Math.max(0, this.frostingRemaining - 1);
          gainedScore += 220;
        } else {
          gainedScore += 100;
        }
      }
    }

    // Spawn newly forged special candies
    for (const s of spawns) {
      const tile = this.createTile(s.r, s.c, s.color, s.special, 0);
      tile.scale = 1.45;
      this.grid[s.r][s.c] = tile;
      const pt = this.cellCenter(s.r, s.c);
      this.spawnRing(pt.x, pt.y, this.cellSize * 0.9, '#FFFFFF', 0.36, 3.5);
    }

    const finalGain = Math.round(gainedScore * comboMult);
    this.score += finalGain;

    if (clearedCount > 0 && finalGain > 0) {
      this.spawnFloat(avgX / clearedCount, avgY / clearedCount, `+${finalGain}`, '#FFFFFF', 1);
    }
  }

  private applyGravityAndRefill(): void {
    const { rows, cols } = this.level;
    for (let c = 0; c < cols; c++) {
      let writeR = rows - 1;
      for (let r = rows - 1; r >= 0; r--) {
        if (!this.cells[r][c].active || this.cells[r][c].frosting > 0) {
          // Frosting acts as a blocker; restart column fill above it
          writeR = r - 1;
          continue;
        }
        while (writeR > r && (!this.cells[writeR][c].active || this.cells[writeR][c].frosting > 0)) {
          writeR--;
        }
        const tile = this.grid[r][c];
        if (tile) {
          if (writeR !== r && !this.grid[writeR][c]) {
            this.grid[writeR][c] = tile;
            this.grid[r][c] = null;
            tile.row = writeR;
            tile.col = c;
          }
          writeR--;
        }
      }

      // Fill empty active non-frosting cells from above
      let spawnCount = 0;
      for (let r = rows - 1; r >= 0; r--) {
        if (this.cells[r][c].active && this.cells[r][c].frosting === 0 && !this.grid[r][c]) {
          spawnCount++;
          const tile = this.createTile(r, c, this.randomColor(), 'none', -spawnCount - 0.8);
          tile.y = -spawnCount * 1.15;
          this.grid[r][c] = tile;
        }
      }
    }
  }

  private checkAfterSettle(): void {
    const groups = this.findMatchGroups();
    if (groups.length > 0) {
      this.combo += 1;
      this.clearMatchGroups(groups);
      this.resolvePhase = 'fall';
      this.pendingResolveTimer = 0.2;
      this.emitSnapshot(true);
      return;
    }

    // Board settled completely
    this.combo = 0;

    if (this.areGoalsComplete()) {
      if (this.movesLeft > 0) {
        this.resolvePhase = 'bonus';
        this.bonusTimer = 0.14;
        this.message = 'Hoàn thành! Thưởng lượt dư!';
        this.messageTimer = 2.0;
        this.emitSnapshot(true);
        return;
      }
      this.finishRound('won');
      return;
    }

    if (this.movesLeft <= 0) {
      this.finishRound('lost');
      return;
    }

    // Compute hint & auto-shuffle if zero valid moves exist
    const nextHint = this.findBestHint();
    this.currentHint = nextHint;
    this.busy = false;
    this.resolvePhase = 'none';
    if (!nextHint) {
      this.shuffleBoard();
    }
    this.emitSnapshot(true);
  }

  private finishRound(status: RoundStatus): void {
    this.status = status;
    this.busy = false;
    this.resolvePhase = 'none';
    this.hintActive = false;
    this.manualHint = false;
    this.message = null;
    if (status === 'won') {
      gameAudio.sfxWin();
      // Celebratory confetti bursts
      for (let i = 0; i < 6; i++) {
        const px = this.boardX + (i + 0.5) * (this.cellSize * this.level.cols) / 6;
        const py = this.boardY + this.cellSize * (1.5 + (i % 3));
        this.spawnBurst(px, py, CANDY_META[(i % 6) as CandyColor].light, 16);
      }
    } else {
      gameAudio.sfxLose();
    }
    this.emitSnapshot(true);
  }

  private findBestHint(): HintMove | null {
    const { rows, cols } = this.level;
    let best: HintMove | null = null;

    const neededColors = new Set<number>();
    this.getGoalsProgress().forEach((g) => {
      if (g.type === 'color' && g.color !== undefined && g.current < g.target) {
        neededColors.add(g.color);
      }
    });

    const evalSwap = (r1: number, c1: number, r2: number, c2: number) => {
      const a = this.grid[r1][c1];
      const b = this.grid[r2][c2];
      if (!a || !b) return;
      if (!this.cells[r1][c1].active || !this.cells[r2][c2].active) return;
      if (this.cells[r1][c1].frosting > 0 || this.cells[r2][c2].frosting > 0) return;

      // Special + Special or Color Bomb swap is always high-value
      if (
        a.special === 'color-bomb' ||
        b.special === 'color-bomb' ||
        (a.special !== 'none' && b.special !== 'none')
      ) {
        const priority = 200 + (a.special === 'color-bomb' || b.special === 'color-bomb' ? 100 : 40);
        if (!best || priority > best.priority) {
          best = { r1, c1, r2, c2, priority };
        }
        return;
      }

      // Swap temporarily
      this.grid[r1][c1] = b;
      this.grid[r2][c2] = a;
      const groups = this.findMatchGroups();
      // Swap back
      this.grid[r1][c1] = a;
      this.grid[r2][c2] = b;

      if (groups.length === 0) return;
      let score = 0;
      for (const g of groups) {
        score += g.cells.length * 10;
        if (g.specialToSpawn === 'color-bomb') score += 140;
        else if (g.specialToSpawn === 'wrapped') score += 90;
        else if (g.specialToSpawn === 'striped-h' || g.specialToSpawn === 'striped-v') score += 55;
        if (neededColors.has(g.color)) score += 35;
        for (const cell of g.cells) {
          if (this.cells[cell.r][cell.c].ice > 0) score += 28;
          // Reward clearing near frosting
          if (
            this.cells[cell.r - 1]?.[cell.c]?.frosting > 0 ||
            this.cells[cell.r + 1]?.[cell.c]?.frosting > 0 ||
            this.cells[cell.r]?.[cell.c - 1]?.frosting > 0 ||
            this.cells[cell.r]?.[cell.c + 1]?.frosting > 0
          ) {
            score += 22;
          }
        }
      }
      if (!best || score > best.priority) {
        best = { r1, c1, r2, c2, priority: score };
      }
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c + 1 < cols) evalSwap(r, c, r, c + 1);
        if (r + 1 < rows) evalSwap(r, c, r + 1, c);
      }
    }
    return best;
  }

  private addShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 190;
      const maxLife = 0.34 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: maxLife,
        maxLife,
        gravity: 340,
        shape: i % 2 === 0 ? 'diamond' : 'circle',
      });
    }
  }

  private spawnRing(
    x: number,
    y: number,
    maxR: number,
    color: string,
    maxLife: number,
    lineWidth: number
  ): void {
    this.rings.push({ x, y, r: 6, maxR, color, life: maxLife, maxLife, lineWidth });
  }

  private spawnBeamRow(r: number, color: string, width: number): void {
    const y = this.boardY + (r + 0.5) * this.cellSize;
    this.beams.push({
      x1: this.boardX,
      y1: y,
      x2: this.boardX + this.level.cols * this.cellSize,
      y2: y,
      color,
      width,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  private spawnBeamCol(c: number, color: string, width: number): void {
    const x = this.boardX + (c + 0.5) * this.cellSize;
    this.beams.push({
      x1: x,
      y1: this.boardY,
      x2: x,
      y2: this.boardY + this.level.rows * this.cellSize,
      color,
      width,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  private spawnFloat(x: number, y: number, text: string, color: string, scale: number): void {
    this.floats.push({
      x,
      y,
      vy: -56,
      text,
      color,
      scale,
      life: 0.92,
      maxLife: 0.92,
    });
  }

  private hasActiveVisualMotion(): boolean {
    if (
      this.needsRender ||
      this.swapAnim !== null ||
      this.busy ||
      this.hintActive ||
      this.shakeTime > 0 ||
      this.particles.length > 0 ||
      this.rings.length > 0 ||
      this.beams.length > 0 ||
      this.floats.length > 0
    ) {
      return true;
    }
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const t = this.grid[r]?.[c];
        if (!t) continue;
        if (
          Math.abs(t.col - t.x) > 0.01 ||
          Math.abs(t.row - t.y) > 0.01 ||
          t.bouncePhase > 0 ||
          Math.abs(t.scale - 1) > 0.01
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private tick(ts: number): void {
    if (this.destroyed) return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    this.update(dt);

    const active = this.hasActiveVisualMotion();
    if (active || ts - this.lastRenderTime >= 160) {
      this.render();
      this.lastRenderTime = ts;
      this.needsRender = false;
    }
    this.rafId = requestAnimationFrame(this.tick);
  }

  private update(dt: number): void {
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) {
        this.message = null;
        this.emitSnapshot(true);
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // Swap interpolation
    if (this.swapAnim) {
      this.swapAnim.t += dt;
      const p = Math.min(1, this.swapAnim.t / this.swapAnim.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const { r1, c1, r2, c2, tileA, tileB } = this.swapAnim;
      tileA.x = c1 + (c2 - c1) * ease;
      tileA.y = r1 + (r2 - r1) * ease;
      tileB.x = c2 + (c1 - c2) * ease;
      tileB.y = r2 + (r1 - r2) * ease;
      if (p >= 1) {
        tileA.x = tileA.col;
        tileA.y = tileA.row;
        tileB.x = tileB.col;
        tileB.y = tileB.row;
        this.completeSwap();
      }
    }

    // Board tile spring/gravity interpolation
    let anyMoving = false;
    const lerpRate = Math.min(1, dt * 15);
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const t = this.grid[r][c];
        if (!t) continue;
        if (this.swapAnim && (t === this.swapAnim.tileA || t === this.swapAnim.tileB)) continue;
        const dx = t.col - t.x;
        const dy = t.row - t.y;
        if (Math.abs(dx) > 0.01) {
          t.x += dx * lerpRate;
          anyMoving = true;
        } else {
          t.x = t.col;
        }
        if (Math.abs(dy) > 0.01) {
          t.y += dy * Math.min(1, dt * 13.5);
          if (Math.abs(t.row - t.y) <= 0.035 && Math.abs(dy) > 0.08) {
            t.bouncePhase = 1;
          }
          anyMoving = true;
        } else {
          t.y = t.row;
        }

        if (t.bouncePhase > 0) {
          t.bouncePhase = Math.max(0, t.bouncePhase - dt * 6);
        }
        if (Math.abs(t.scale - 1) > 0.01) {
          t.scale += (1 - t.scale) * Math.min(1, dt * 12);
        } else {
          t.scale = 1;
        }
      }
    }

    // Cascade state timers
    if (this.resolvePhase === 'fall') {
      this.pendingResolveTimer -= dt;
      if (this.pendingResolveTimer <= 0) {
        this.applyGravityAndRefill();
        this.resolvePhase = 'pop';
        this.pendingResolveTimer = 0.24;
      }
    } else if (this.resolvePhase === 'pop') {
      this.pendingResolveTimer -= dt;
      if (this.pendingResolveTimer <= 0 && !anyMoving) {
        this.checkAfterSettle();
      }
    } else if (this.resolvePhase === 'bonus') {
      this.bonusTimer -= dt;
      if (this.bonusTimer <= 0) {
        if (this.movesLeft > 0) {
          this.movesLeft -= 1;
          this.score += 320;
          const rr = Math.floor(Math.random() * this.level.rows);
          const cc = Math.floor(Math.random() * this.level.cols);
          const pt = this.cellCenter(rr, cc);
          this.spawnBurst(pt.x, pt.y, '#FFE066', 10);
          this.spawnRing(pt.x, pt.y, this.cellSize * 0.9, '#FFF3B0', 0.35, 3);
          this.spawnFloat(pt.x, pt.y, '+320', '#FFE066', 1.1);
          gameAudio.sfxMatch(Math.min(7, (this.level.moves - this.movesLeft) % 7 + 1), 4);
          this.bonusTimer = 0.14;
          this.emitSnapshot(true);
        } else {
          this.finishRound('won');
        }
      }
    }

    // Idle auto-hint countdown
    if (this.status === 'playing' && !this.busy && !this.swapAnim) {
      this.idleTime += dt;
      if (this.idleTime >= 4.2 && !this.hintActive) {
        if (!this.currentHint) this.currentHint = this.findBestHint();
        if (this.currentHint) {
          this.hintActive = true;
          this.emitSnapshot(true);
        }
      }
    }

    // Update FX pools
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = p.life / p.maxLife;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life -= dt;
      if (rg.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - rg.life / rg.maxLife;
      rg.r = 6 + (rg.maxR - 6) * (1 - Math.pow(1 - prog, 2));
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floats.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.94;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    if (!this.level) return;

    ctx.save();
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Draw board cells and ice layers
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const cell = this.cells[r][c];
        if (!cell.active) continue;
        const x = this.boardX + c * this.cellSize;
        const y = this.boardY + r * this.cellSize;
        drawBoardCellCached(ctx, x, y, this.cellSize, (r + c) % 2 === 0, cell.ice);
      }
    }

    // 2. Highlight hinted tiles underneath candies
    if (this.hintActive && this.currentHint) {
      const pulse = 0.55 + Math.sin(this.elapsed * 7) * 0.45;
      const cells = [
        { r: this.currentHint.r1, c: this.currentHint.c1 },
        { r: this.currentHint.r2, c: this.currentHint.c2 },
      ];
      for (const h of cells) {
        const pt = this.cellCenter(h.r, h.c);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, this.cellSize * (0.45 + pulse * 0.06), 0, Math.PI * 2);
        ctx.fillStyle = this.manualHint
          ? `rgba(255, 232, 128, ${0.28 + pulse * 0.28})`
          : `rgba(255, 244, 196, ${0.18 + pulse * 0.2})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 244, 168, ${0.6 + pulse * 0.4})`;
        ctx.lineWidth = Math.max(2.2, this.cellSize * 0.055);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Draw candies & frosting blocks (clip gracefully to board vertical top margin)
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      this.boardX - 8,
      this.boardY - this.cellSize * 0.4,
      this.level.cols * this.cellSize + 16,
      this.level.rows * this.cellSize + this.cellSize * 0.5
    );
    ctx.clip();

    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const cell = this.cells[r][c];
        if (!cell.active) continue;
        if (cell.frosting > 0) {
          drawFrostingBlockCached(
            ctx,
            this.boardX + c * this.cellSize,
            this.boardY + r * this.cellSize,
            this.cellSize,
            cell.frosting
          );
          continue;
        }
        const tile = this.grid[r][c];
        if (!tile) continue;
        const cx = this.boardX + (tile.x + 0.5) * this.cellSize;
        const cy = this.boardY + (tile.y + 0.5) * this.cellSize;
        const isHinted =
          this.hintActive &&
          this.currentHint !== null &&
          ((tile.row === this.currentHint.r1 && tile.col === this.currentHint.c1) ||
            (tile.row === this.currentHint.r2 && tile.col === this.currentHint.c2));
        const isSelected =
          this.selected !== null && this.selected.r === tile.row && this.selected.c === tile.col;

        let scale = tile.scale;
        if (isHinted) scale *= 1.04 + Math.sin(this.elapsed * 8) * 0.08;
        if (isSelected) scale *= 1.08;
        const squash = tile.bouncePhase > 0 ? Math.sin(tile.bouncePhase * Math.PI) * 0.1 : 0;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale + squash, scale - squash * 0.85);
        drawCandyCached(ctx, 0, 0, this.cellSize, tile.color, tile.special, isSelected);
        ctx.restore();
      }
    }
    ctx.restore();

    // 4. Directional animated chevron between hinted pair
    if (this.hintActive && this.currentHint) {
      const p1 = this.cellCenter(this.currentHint.r1, this.currentHint.c1);
      const p2 = this.cellCenter(this.currentHint.r2, this.currentHint.c2);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const bob = Math.sin(this.elapsed * 8) * 4;
      ctx.save();
      ctx.translate(mx + Math.cos(ang) * bob, my + Math.sin(ang) * bob);
      ctx.rotate(ang);
      ctx.fillStyle = '#FFF5B8';
      ctx.strokeStyle = 'rgba(40, 18, 48, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -7);
      ctx.lineTo(-5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Laser beams & lightning arcs (fast layered glow without expensive shadowBlur)
    for (const b of this.beams) {
      const a = b.life / b.maxLife;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.38;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * a * 2.1;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = a;
      ctx.lineWidth = b.width * a;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, b.width * a * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Shockwave rings
    for (const rg of this.rings) {
      const a = rg.life / rg.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.lineWidth * a;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === 'diamond') {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Floating score & combo callouts
    for (const f of this.floats) {
      const a = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = a;
      const fontSize = Math.round(Math.max(16, this.cellSize * 0.36) * f.scale);
      ctx.font = `700 ${fontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(24, 10, 32, 0.88)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
