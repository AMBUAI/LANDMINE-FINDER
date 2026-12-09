/**
 * Verification suite for the LANDMINE FINDER engine.
 *
 * Covers: exact difficulty matrix, mine counts, no duplicate mines,
 * randomised layouts, first-tap safety, neighbour numbering (incl. diagonals),
 * flood-fill expansion, flag rules, win detection and mine-triggered defeat.
 */

import { describe, expect, it } from 'vitest';
import {
  createBoard,
  generateMineIndices,
  getNeighborTable,
  mineIndices,
  remainingMines,
  revealTile,
  safeTileCount,
  toggleFlag,
  withDetectedMines,
} from './engine';
import { DIFFICULTIES, type BoardState, type DifficultyKey } from './types';

/** Deterministic RNG so the exact same mine layout can be replayed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RNG that always returns 0 -> the shuffle never swaps, giving predictable picks. */
const zeroRng = () => 0;

function play(configKey: DifficultyKey, firstTap: number, rng = Math.random): BoardState {
  const board = createBoard(DIFFICULTIES[configKey]);
  return revealTile(board, firstTap, rng);
}

/** Independent, naive reference count used to cross-check the engine. */
function referenceAdjacent(board: BoardState, index: number): number {
  const r = Math.floor(index / board.cols);
  const c = index % board.cols;
  let count = 0;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= board.rows || nc < 0 || nc >= board.cols) continue;
      if (board.cells[nr * board.cols + nc].mine) count += 1;
    }
  }
  return count;
}

function mineSignature(board: BoardState): string {
  return mineIndices(board).join(',');
}

describe('difficulty matrix', () => {
  const expected: Array<[DifficultyKey, number, number, number]> = [
    ['EASY', 5, 25, 5],
    ['MEDIUM', 10, 100, 10],
    ['HARD', 15, 225, 12],
  ];

  it.each(expected)(
    '%s is %ix%i (%i cells) with %s mines',
    (key, size, total, mines) => {
      const config = DIFFICULTIES[key];
      expect(config.rows).toBe(size);
      expect(config.cols).toBe(size);
      expect(config.rows * config.cols).toBe(total);
      expect(config.mines).toBe(mines);
    },
  );

  it('creates a board with the right dimensions and mine budget', () => {
    for (const key of ['EASY', 'MEDIUM', 'HARD'] as DifficultyKey[]) {
      const config = DIFFICULTIES[key];
      const board = createBoard(config);
      expect(board.cells).toHaveLength(config.rows * config.cols);
      expect(board.mineCount).toBe(config.mines);
      expect(board.status).toBe('ready');
      expect(board.minesPlaced).toBe(false);
      expect(board.flagsUsed).toBe(0);
      expect(board.revealedCount).toBe(0);
      expect(board.cells.every((cell) => !cell.mine)).toBe(true);
    }
  });
});

describe('random mine generation', () => {
  it('places exactly the configured number of mines on every difficulty', () => {
    for (const key of ['EASY', 'MEDIUM', 'HARD'] as DifficultyKey[]) {
      const board = play(key, 0);
      expect(mineIndices(board)).toHaveLength(DIFFICULTIES[key].mines);
    }
  });

  it('never places two mines on the same tile', () => {
    for (let run = 0; run < 50; run += 1) {
      const board = play('HARD', 100, mulberry32(run + 1));
      const indices = mineIndices(board);
      expect(new Set(indices).size).toBe(indices.length);
      expect(indices).toHaveLength(DIFFICULTIES.HARD.mines);
    }
  });

  it('produces a different random layout on a fresh game', () => {
    const signatures = new Set<string>();
    for (let run = 0; run < 40; run += 1) {
      signatures.add(mineSignature(play('MEDIUM', 45)));
    }
    // 100 cells choose 10 -> collisions across 40 runs are effectively impossible.
    expect(signatures.size).toBeGreaterThan(1);
  });

  it('gives a brand new layout when the sector is restarted', () => {
    const config = DIFFICULTIES.MEDIUM;
    const first = mineSignature(revealTile(createBoard(config), 0));
    let changed = false;
    for (let run = 0; run < 10; run += 1) {
      const restarted = mineSignature(revealTile(createBoard(config), 0));
      if (restarted !== first) changed = true;
    }
    expect(changed).toBe(true);
  });

  it('keeps the same layout while a match is in progress', () => {
    const board = play('MEDIUM', 0, mulberry32(7));
    const before = mineSignature(board);
    let current = board;
    // Poke at a handful of tiles without finishing the game.
    for (const index of [1, 2, 3, 4]) {
      if (current.status !== 'playing') break;
      if (!current.cells[index].mine) current = revealTile(current, index);
    }
    expect(mineSignature(current)).toBe(before);
  });

  it('excludes the requested safe index from the mine pool', () => {
    const config = DIFFICULTIES.HARD;
    for (let safe = 0; safe < config.rows * config.cols; safe += 37) {
      const mines = generateMineIndices(config.rows, config.cols, config.mines, safe);
      expect(mines).toHaveLength(config.mines);
      expect(mines).not.toContain(safe);
    }
  });

  it('does not leak mine positions before the first tap', () => {
    const board = createBoard(DIFFICULTIES.MEDIUM);
    expect(board.cells.some((cell) => cell.mine)).toBe(false);
  });
});

describe('first-tap safety', () => {
  it('never detonates on the opening tile (any tile, every difficulty)', () => {
    for (const key of ['EASY', 'MEDIUM', 'HARD'] as DifficultyKey[]) {
      const config = DIFFICULTIES[key];
      for (let index = 0; index < config.rows * config.cols; index += 1) {
        const board = play(key, index, mulberry32(index + 11));
        expect(board.status).not.toBe('lost');
        expect(board.cells[index].mine).toBe(false);
        expect(board.cells[index].revealed).toBe(true);
      }
    }
  });
});

describe('neighbour numbering', () => {
  it('counts mines in all eight surrounding tiles, diagonals included', () => {
    // zeroRng + safeIndex 0 -> mines land on indices 1,2,3,4,5
    const board = play('EASY', 0, zeroRng);
    expect(mineIndices(board)).toEqual([1, 2, 3, 4, 5]);

    // Tile 6 sits below the row-0 mine belt: 1 (diagonal), 2 (diagonal), 5 (above).
    expect(board.cells[6].adjacent).toBe(3);
    // Tile 0 touches tiles 1 and 5 only.
    expect(board.cells[0].adjacent).toBe(2);
    // Tile 12 is far from the belt.
    expect(board.cells[12].adjacent).toBe(0);
  });

  it('matches an independent reference count on real random boards', () => {
    for (const key of ['EASY', 'MEDIUM', 'HARD'] as DifficultyKey[]) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const rng = mulberry32(seed * 17);
        const board = play(key, seed % (DIFFICULTIES[key].rows * DIFFICULTIES[key].cols), rng);
        for (let i = 0; i < board.cells.length; i += 1) {
          if (board.cells[i].mine) {
            expect(board.cells[i].adjacent).toBe(0);
            continue;
          }
          expect(board.cells[i].adjacent).toBe(referenceAdjacent(board, i));
        }
      }
    }
  });

  it('exposes a neighbour table with 2-4-3/4/6 corners and edges', () => {
    const table = getNeighborTable(5, 5);
    expect(table[0]).toHaveLength(3); // top-left corner
    expect(table[4]).toHaveLength(3); // top-right corner
    expect(table[20]).toHaveLength(3); // bottom-left corner
    expect(table[2]).toHaveLength(5); // top edge
    expect(table[12]).toHaveLength(8); // centre
  });
});

describe('automatic safe-tile expansion', () => {
  it('floods the connected zero region plus its numbered border', () => {
    // zeroRng + safeIndex 12 -> mines land on 0,1,2,3,4 (entire top row).
    const board = play('EASY', 12, zeroRng);
    expect(mineIndices(board)).toEqual([0, 1, 2, 3, 4]);

    // Rows 1-4 clear out, catching the numbered ring too: 20 safe tiles.
    expect(board.revealedCount).toBe(20);
    expect(board.status).toBe('won');
    expect(board.cells[10].revealed).toBe(true);
    expect(board.cells[5].revealed).toBe(true);
    expect(board.cells[5].adjacent).toBe(2);
    expect(board.cells[5].mine).toBe(false);
  });

  it('does not reveal tiles that are still covered and far away', () => {
    // zeroRng + safeIndex 0 -> mines on 1..10, so the corner tile has 2 mines
    // adjacent and the blast radius stops immediately.
    const board = play('MEDIUM', 0, zeroRng);
    expect(board.cells[0].adjacent).toBe(2);
    expect(board.revealedCount).toBe(1);
    expect(board.status).toBe('playing');
    expect(board.cells[99].revealed).toBe(false);
  });
});

describe('flagging', () => {
  it('adds and removes a flag while keeping the count accurate', () => {
    let board = createBoard(DIFFICULTIES.EASY);
    expect(remainingMines(board)).toBe(5);

    board = toggleFlag(board, 7);
    expect(board.cells[7].flagged).toBe(true);
    expect(board.flagsUsed).toBe(1);
    expect(remainingMines(board)).toBe(4);

    board = toggleFlag(board, 7);
    expect(board.cells[7].flagged).toBe(false);
    expect(board.flagsUsed).toBe(0);
    expect(remainingMines(board)).toBe(5);
  });

  it('refuses to flag ground that has already been cleared', () => {
    let board = play('EASY', 0, zeroRng);
    expect(board.cells[0].revealed).toBe(true);

    board = toggleFlag(board, 0);
    expect(board.cells[0].flagged).toBe(false);
    expect(board.flagsUsed).toBe(0);
  });

  it('never opens a flagged tile when tapped', () => {
    let board = play('EASY', 0, zeroRng);
    const flaggedIndex = 6;
    expect(board.cells[flaggedIndex].mine).toBe(false);

    board = toggleFlag(board, flaggedIndex);
    const revealedBefore = board.revealedCount;
    board = revealTile(board, flaggedIndex);

    expect(board.cells[flaggedIndex].revealed).toBe(false);
    expect(board.cells[flaggedIndex].flagged).toBe(true);
    expect(board.revealedCount).toBe(revealedBefore);
    expect(board.status).toBe('playing');
  });

  it('skips flagged tiles during automatic expansion', () => {
    let board = createBoard(DIFFICULTIES.EASY);
    board = toggleFlag(board, 5);
    board = revealTile(board, 12, zeroRng);

    expect(board.cells[5].flagged).toBe(true);
    expect(board.cells[5].revealed).toBe(false);
    expect(board.revealedCount).toBe(19);
    expect(board.status).toBe('playing');
  });

  it('does not end the game on an incorrect flag', () => {
    let board = play('EASY', 0, zeroRng);
    board = toggleFlag(board, 12); // safe tile, flagged by mistake
    board = toggleFlag(board, 13);
    expect(board.status).toBe('playing');
    expect(board.cells[12].mine).toBe(false);
  });
});

describe('victory', () => {
  it('is declared once every safe tile is cleared', () => {
    // Clearing tile 12 in this layout sweeps rows 1-4 -> full clearance.
    const board = play('EASY', 12, zeroRng);
    expect(board.revealedCount).toBe(safeTileCount(board));
    expect(board.status).toBe('won');
  });

  it('does not require mines to be flagged', () => {
    const board = play('EASY', 12, zeroRng);
    expect(board.cells.filter((cell) => cell.flagged)).toHaveLength(0);
    expect(board.status).toBe('won');
  });

  it('marks every remaining mine as detected for the after-action report', () => {
    const won = play('EASY', 12, zeroRng);
    const reported = withDetectedMines(won);
    const mines = mineIndices(reported);
    expect(mines).toHaveLength(5);
    expect(mines.every((index) => reported.cells[index].flagged)).toBe(true);
  });

  it('detects a win on the full 15x15 field once all safe ground is cleared', () => {
    let board = revealTile(createBoard(DIFFICULTIES.HARD), 112, mulberry32(5));
    let guard = 0;
    // Sweep every safe tile, skipping mines (the engine's hidden data is only
    // used here to drive the simulation to a guaranteed win).
    while (board.status === 'playing' && guard < 1000) {
      const next = board.cells.findIndex(
        (cell) => !cell.revealed && !cell.flagged && !cell.mine,
      );
      if (next === -1) break;
      board = revealTile(board, next);
      guard += 1;
    }
    expect(board.status).toBe('won');
    expect(board.revealedCount).toBe(safeTileCount(board));
    expect(board.cells.some((cell) => cell.mine && cell.revealed)).toBe(false);
  });
});

describe('defeat', () => {
  it('ends the mission immediately when a mine is opened', () => {
    let board = play('EASY', 0, zeroRng); // mines on 1,2,3,4,5
    expect(board.status).toBe('playing');

    board = revealTile(board, 3);
    expect(board.status).toBe('lost');
    expect(board.cells[3].exploded).toBe(true);
  });

  it('reveals every mine and flags exactly the triggered one', () => {
    let board = play('EASY', 0, zeroRng);
    board = revealTile(board, 5);

    const mines = mineIndices(board);
    expect(mines).toHaveLength(5);
    expect(mines.every((index) => board.cells[index].revealed)).toBe(true);
    expect(board.cells.filter((cell) => cell.exploded)).toHaveLength(1);
    expect(board.cells[5].exploded).toBe(true);
  });

  it('freezes the board after the mission ends', () => {
    let board = play('EASY', 0, zeroRng);
    board = revealTile(board, 1); // detonate
    const frozen = board;

    expect(revealTile(board, 12)).toBe(frozen);
    expect(toggleFlag(board, 12)).toBe(frozen);
  });
});

describe('input guards', () => {
  it('ignores out-of-range indices', () => {
    const board = createBoard(DIFFICULTIES.EASY);
    expect(revealTile(board, -1)).toBe(board);
    expect(revealTile(board, 999)).toBe(board);
    expect(toggleFlag(board, -5)).toBe(board);
    expect(toggleFlag(board, 400)).toBe(board);
  });

  it('does not re-open an already cleared tile', () => {
    const board = play('EASY', 0, zeroRng);
    expect(revealTile(board, 0)).toBe(board);
  });

  it('keeps state immutable across operations', () => {
    const board = createBoard(DIFFICULTIES.EASY);
    const snapshot = JSON.stringify(board);
    revealTile(board, 12, zeroRng);
    toggleFlag(board, 3);
    expect(JSON.stringify(board)).toBe(snapshot);
  });
});
