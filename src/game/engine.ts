/**
 * LANDMINE FINDER - pure game engine.
 *
 * Faithful Minesweeper rules:
 *  - mines are laid randomly, never duplicating a tile
 *  - the first tile the player opens is guaranteed mine-free
 *  - a safe tile reveals the count of mines among its 8 neighbours (diagonals included)
 *  - a 0 tile auto-expands to neighbouring safe ground (classic flood fill)
 *  - flags never open, revealed tiles can never be flagged
 *  - win when every non-mine tile is revealed; lose by opening a mine
 *
 * Every exported function is pure: it returns a new BoardState and never
 * mutates the one it receives.
 */

import type { BoardState, Cell, DifficultyConfig } from './types';

/** Injectable randomness so tests can be fully deterministic. */
export type Rng = () => number;

export function createCell(): Cell {
  return {
    mine: false,
    adjacent: 0,
    revealed: false,
    flagged: false,
    exploded: false,
  };
}

/** A pristine, un-cleared sector. Mines are laid on the first tap. */
export function createBoard(config: DifficultyConfig): BoardState {
  const total = config.rows * config.cols;
  const cells: Cell[] = new Array(total);
  for (let i = 0; i < total; i += 1) {
    cells[i] = createCell();
  }
  return {
    rows: config.rows,
    cols: config.cols,
    mineCount: config.mines,
    cells,
    minesPlaced: false,
    status: 'ready',
    flagsUsed: 0,
    revealedCount: 0,
  };
}

/**
 * Neighbour tables are geometry-only, so they are cached per board size and
 * reused across every match of that difficulty.
 */
const neighborCache = new Map<string, number[][]>();

export function getNeighborTable(rows: number, cols: number): number[][] {
  const key = `${rows}x${cols}`;
  const cached = neighborCache.get(key);
  if (cached) return cached;

  const table: number[][] = new Array(rows * cols);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const list: number[] = [];
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          list.push(nr * cols + nc);
        }
      }
      table[r * cols + c] = list;
    }
  }
  neighborCache.set(key, table);
  return table;
}

/**
 * Pick `mineCount` distinct tile indices at random.
 *
 * A partial Fisher-Yates shuffle over the candidate pool guarantees:
 *  - no duplicate mines
 *  - at most O(total) work, no rejection loops
 *  - `safeIndex` is excluded, so the first tap can never be a mine
 */
export function generateMineIndices(
  rows: number,
  cols: number,
  mineCount: number,
  safeIndex: number,
  rng: Rng = Math.random,
): number[] {
  const total = rows * cols;
  const pool: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (i !== safeIndex) pool.push(i);
  }

  const count = Math.max(0, Math.min(mineCount, pool.length));
  for (let i = 0; i < count; i += 1) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, count);
}

/** Lay the given mines and compute every tile's adjacent-mine count. */
function applyMines(board: BoardState, mineIndices: number[]): BoardState {
  const cells = board.cells.map((cell) => ({ ...cell }));
  for (const index of mineIndices) {
    cells[index].mine = true;
  }

  const table = getNeighborTable(board.rows, board.cols);
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i].mine) continue;
    let count = 0;
    const neighbors = table[i];
    for (let n = 0; n < neighbors.length; n += 1) {
      if (cells[neighbors[n]].mine) count += 1;
    }
    cells[i].adjacent = count;
  }

  return { ...board, cells, minesPlaced: true };
}

/** Tiles that must be cleared for the sector to be declared safe. */
export function safeTileCount(board: BoardState): number {
  return board.rows * board.cols - board.mineCount;
}

/** Mines the player has not marked yet. */
export function remainingMines(board: BoardState): number {
  return board.mineCount - board.flagsUsed;
}

export function isFinished(board: BoardState): boolean {
  return board.status === 'won' || board.status === 'lost';
}

/** Player can act while the sector is not finished. */
export function isActionable(board: BoardState): boolean {
  return board.status === 'ready' || board.status === 'playing';
}

/**
 * Open a tile.
 * Lays the minefield on the very first call (excluding `index`) so the first
 * tap is always safe, then performs the classic reveal + flood fill.
 */
export function revealTile(
  board: BoardState,
  index: number,
  rng: Rng = Math.random,
): BoardState {
  if (!isActionable(board)) return board;
  if (index < 0 || index >= board.cells.length) return board;

  const target = board.cells[index];
  // A flagged tile must never open accidentally, and revealed tiles are static.
  if (target.revealed || target.flagged) return board;

  let current = board;
  if (!current.minesPlaced) {
    const mines = generateMineIndices(
      current.rows,
      current.cols,
      current.mineCount,
      index,
      rng,
    );
    current = applyMines(current, mines);
  }

  // --- Defeat -------------------------------------------------------------
  if (current.cells[index].mine) {
    const cells = current.cells.map((cell) =>
      cell.mine ? { ...cell, revealed: true } : cell,
    );
    cells[index].exploded = true;
    return { ...current, cells, status: 'lost' };
  }

  // --- Safe reveal + flood fill -------------------------------------------
  const table = getNeighborTable(current.rows, current.cols);
  const cells = current.cells.map((cell) => ({ ...cell }));
  let revealedCount = current.revealedCount;

  const stack: number[] = [index];
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const cell = cells[i];
    if (cell.revealed || cell.flagged || cell.mine) continue;

    cell.revealed = true;
    revealedCount += 1;

    if (cell.adjacent === 0) {
      const neighbors = table[i];
      for (let n = 0; n < neighbors.length; n += 1) {
        const nb = neighbors[n];
        const nbCell = cells[nb];
        if (!nbCell.revealed && !nbCell.flagged && !nbCell.mine) {
          stack.push(nb);
        }
      }
    }
  }

  const status = revealedCount === safeTileCount(current)
    ? 'won'
    : 'playing';

  return { ...current, cells, revealedCount, status };
}

/** Add or remove a suspected-mine marker. Revealed ground cannot be flagged. */
export function toggleFlag(board: BoardState, index: number): BoardState {
  if (!isActionable(board)) return board;
  if (index < 0 || index >= board.cells.length) return board;

  const cell = board.cells[index];
  if (cell.revealed) return board;

  const cells = board.cells.slice();
  cells[index] = { ...cell, flagged: !cell.flagged };

  return {
    ...board,
    cells,
    flagsUsed: board.flagsUsed + (cell.flagged ? -1 : 1),
  };
}

/** Every mine tile, used for the after-action reveal. */
export function mineIndices(board: BoardState): number[] {
  const result: number[] = [];
  for (let i = 0; i < board.cells.length; i += 1) {
    if (board.cells[i].mine) result.push(i);
  }
  return result;
}

/**
 * Mark every unflagged mine as "detected" for the win screen, without
 * touching the revealed counter used for win detection.
 */
export function withDetectedMines(board: BoardState): BoardState {
  if (board.status !== 'won') return board;
  const cells = board.cells.slice();
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i].mine && !cells[i].flagged) {
      cells[i] = { ...cells[i], flagged: true };
    }
  }
  return { ...board, cells };
}
