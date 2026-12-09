/**
 * Core type definitions for LANDMINE FINDER.
 *
 * Board model is a flat, index-addressable array of cells so that neighbour
 * lookups and flood fills stay cheap on low-end Android devices.
 */

export type DifficultyKey = 'EASY' | 'MEDIUM' | 'HARD';

export interface DifficultyConfig {
  key: DifficultyKey;
  label: string;
  /** Short field brief shown on the dashboard. */
  brief: string;
  rows: number;
  cols: number;
  mines: number;
}

/**
 * Exact difficulty matrix required by the mission spec.
 * density is derived, never hard-coded.
 */
export const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  EASY: {
    key: 'EASY',
    label: 'EASY',
    brief: 'Forward recon sector',
    rows: 5,
    cols: 5,
    mines: 5,
  },
  MEDIUM: {
    key: 'MEDIUM',
    label: 'MEDIUM',
    brief: 'Contested supply route',
    rows: 10,
    cols: 10,
    mines: 10,
  },
  HARD: {
    key: 'HARD',
    label: 'HARD',
    brief: 'Dense minefield belt',
    rows: 15,
    cols: 15,
    mines: 12,
  },
};

export const DIFFICULTY_ORDER: DifficultyKey[] = ['EASY', 'MEDIUM', 'HARD'];

export interface Cell {
  /** True when a landmine occupies this tile (never exposed before the game ends). */
  mine: boolean;
  /** Number of mines in the 8 surrounding tiles. */
  adjacent: number;
  /** Cleared / safe ground, visible to the player. */
  revealed: boolean;
  /** Player-marked suspected mine. */
  flagged: boolean;
  /** The single mine the player stepped on (defeat highlight). */
  exploded: boolean;
}

export type GameStatus = 'ready' | 'playing' | 'won' | 'lost';

export interface BoardState {
  rows: number;
  cols: number;
  mineCount: number;
  cells: Cell[];
  /** Mines are laid lazily, after the first tap, so that tile is always safe. */
  minesPlaced: boolean;
  status: GameStatus;
  flagsUsed: number;
  revealedCount: number;
}
