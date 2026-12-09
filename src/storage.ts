import type { DifficultyKey } from './game/types';

/**
 * Minimal local persistence: an optional personal best (fastest clear, in
 * seconds) per difficulty plus the last used preferences. Nothing else is
 * stored - no accounts, no history, no telemetry.
 */

const BEST_PREFIX = 'landmine.best.';
const FLAG_MODE_KEY = 'landmine.pref.flagMode';
const DIFFICULTY_KEY = 'landmine.pref.difficulty';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage disabled - the game still works, scores just will not persist */
  }
}

export function loadBest(difficulty: DifficultyKey): number | null {
  const raw = read(BEST_PREFIX + difficulty);
  if (raw === null) return null;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Returns true when the run set a new personal best. */
export function saveBest(difficulty: DifficultyKey, seconds: number): boolean {
  const previous = loadBest(difficulty);
  if (previous !== null && previous <= seconds) return false;
  write(BEST_PREFIX + difficulty, String(seconds));
  return true;
}

export function loadFlagModeDefault(): boolean {
  return read(FLAG_MODE_KEY) === 'true';
}

export function saveFlagModeDefault(value: boolean): void {
  write(FLAG_MODE_KEY, value ? 'true' : 'false');
}

export function loadLastDifficulty(): DifficultyKey | null {
  const raw = read(DIFFICULTY_KEY);
  if (raw === 'EASY' || raw === 'MEDIUM' || raw === 'HARD') return raw;
  return null;
}

export function saveLastDifficulty(difficulty: DifficultyKey): void {
  write(DIFFICULTY_KEY, difficulty);
}

/** mm:ss display for the mission clock. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
