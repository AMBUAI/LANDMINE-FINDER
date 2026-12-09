import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadMutedPref,
  playDetonationSound,
  playFlagSound,
  playSweepSound,
  playVictorySound,
  saveMutedPref,
} from '../audio/fieldAudio';
import {
  createBoard,
  isActionable,
  remainingMines,
  revealTile,
  safeTileCount,
  toggleFlag,
  withDetectedMines,
} from '../game/engine';
import { DIFFICULTIES, type BoardState, type DifficultyKey, type GameStatus } from '../game/types';
import {
  formatClock,
  loadBest,
  saveBest,
  saveFlagModeDefault,
} from '../storage';
import { Board } from './Board';
import type { CellAction } from './Cell';
import { ConfirmDialog } from './ConfirmDialog';
import { ResultOverlay } from './ResultOverlay';
import {
  FlagGlyph,
  FullscreenEnterGlyph,
  FullscreenExitGlyph,
  MineGlyph,
  SoundOffGlyph,
  SoundOnGlyph,
} from './icons';

interface GameScreenProps {
  difficulty: DifficultyKey;
  initialFlagMode: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onExit: () => void;
  onBestUpdated: () => void;
}

const STATUS_TEXT: Record<GameStatus, string> = {
  ready: 'AWAITING ORDERS',
  playing: 'SWEEP IN PROGRESS',
  won: 'SECTOR CLEARED',
  lost: 'SECTOR COMPROMISED',
};

type PendingAction = 'restart' | 'dashboard';

function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* haptics are optional */
  }
}

const MINE_FLASH_DELAY_MS = 2000;

export function GameScreen({
  difficulty,
  initialFlagMode,
  isFullscreen,
  onToggleFullscreen,
  onExit,
  onBestUpdated,
}: GameScreenProps) {
  const config = DIFFICULTIES[difficulty];

  const [board, setBoard] = useState<BoardState>(() => createBoard(config));
  const [flagMode, setFlagMode] = useState(initialFlagMode);
  const [muted, setMuted] = useState<boolean>(() => loadMutedPref());
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<number | null>(() => loadBest(difficulty));
  const [isNewBest, setIsNewBest] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const boardRef = useRef(board);
  const scoredRef = useRef(false);

  const startNewGame = useCallback(() => {
    const fresh = createBoard(config);
    boardRef.current = fresh;
    scoredRef.current = false;
    setBoard(fresh);
    setSeconds(0);
    setIsNewBest(false);
    setShowResult(false);
    setPending(null);
    setBest(loadBest(difficulty));
  }, [config, difficulty]);

  const handleAction = useCallback(
    (index: number, action: CellAction) => {
      const previous = boardRef.current;
      if (!isActionable(previous)) return;

      const next =
        action === 'flag'
          ? toggleFlag(previous, index)
          : revealTile(previous, index);

      if (next === previous) return;
      boardRef.current = next;
      setBoard(next);

      if (action === 'flag') {
        playFlagSound(muted, next.cells[index].flagged);
      } else if (next.status === 'lost') {
        playDetonationSound(muted);
      } else if (next.status === 'won') {
        playVictorySound(muted);
      } else {
        playSweepSound(muted);
      }
    },
    [muted],
  );

  // Mission clock - runs only while the sweep is live.
  useEffect(() => {
    if (board.status !== 'playing') return undefined;
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [board.status]);

  // Score a completed mission exactly once.
  useEffect(() => {
    if (board.status !== 'won' || scoredRef.current) return;
    scoredRef.current = true;
    const improved = saveBest(difficulty, seconds);
    setIsNewBest(improved);
    setBest(loadBest(difficulty));
    if (improved) onBestUpdated();
  }, [board.status, difficulty, seconds, onBestUpdated]);

  // On defeat, let all mines flash visibly on the field before opening the report.
  useEffect(() => {
    if (board.status === 'won') {
      setShowResult(true);
      return undefined;
    }
    if (board.status === 'lost') {
      vibrate(120);
      const timer = window.setTimeout(() => {
        setShowResult(true);
      }, MINE_FLASH_DELAY_MS);
      return () => window.clearTimeout(timer);
    }
    setShowResult(false);
    return undefined;
  }, [board.status]);

  const toggleFlagMode = useCallback(() => {
    setFlagMode((value) => {
      const next = !value;
      saveFlagModeDefault(next);
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((value) => {
      const next = !value;
      saveMutedPref(next);
      return next;
    });
  }, []);

  // Desktop keyboard shortcut: F toggles Flag Mode, Escape closes confirmation.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === 'f' || event.key === 'F') {
        toggleFlagMode();
      } else if (event.key === 'Escape' && pending !== null) {
        setPending(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, toggleFlagMode]);

  const hasProgress =
    isActionable(board) && (board.revealedCount > 0 || board.flagsUsed > 0);

  const requestRestart = useCallback(() => {
    if (hasProgress) setPending('restart');
    else startNewGame();
  }, [hasProgress, startNewGame]);

  const requestExit = useCallback(() => {
    if (hasProgress) setPending('dashboard');
    else onExit();
  }, [hasProgress, onExit]);

  const displayBoard = useMemo(
    () => (board.status === 'won' ? withDetectedMines(board) : board),
    [board],
  );

  const finished = board.status === 'won' || board.status === 'lost';
  const cleared =
    safeTileCount(board) > 0
      ? Math.round((board.revealedCount / safeTileCount(board)) * 100)
      : 0;

  return (
    <main className="game">
      <header className="hud">
        <div className="hud__row">
          <button
            type="button"
            className="hud__chip hud__chip--quiet"
            onClick={requestExit}
            aria-label="Back to dashboard"
          >
            ◀ DASHBOARD
          </button>

          <span className={`hud__status hud__status--${board.status}`}>
            {STATUS_TEXT[board.status]}
          </span>

          <button
            type="button"
            className="hud__chip"
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? (
              <FullscreenExitGlyph className="hud__chip-icon" />
            ) : (
              <FullscreenEnterGlyph className="hud__chip-icon" />
            )}
            <span className="hud__chip-text">
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </span>
          </button>
        </div>

        <div className="hud__row hud__row--stats">
          <div className="stat">
            <span className="stat__label">Difficulty</span>
            <span className="stat__value">{config.label}</span>
          </div>
          <div className="stat stat--mines">
            <span className="stat__label">Mines left</span>
            <span className="stat__value">
              <MineGlyph className="glyph glyph--mine-sm" />
              {remainingMines(board)}
            </span>
          </div>
          <div className="stat">
            <span className="stat__label">Sweep</span>
            <span className="stat__value">{formatClock(seconds)}</span>
          </div>
          <div className="stat">
            <span className="stat__label">Cleared</span>
            <span className="stat__value">{cleared}%</span>
          </div>
        </div>

        <div className="hud__bar" aria-hidden="true">
          <i style={{ width: `${cleared}%` }} />
        </div>
      </header>

      <Board board={displayBoard} flagMode={flagMode} onAction={handleAction} />

      <footer className="controls">
        {board.status === 'lost' ? (
          <>
            <button type="button" className="btn btn--primary" onClick={startNewGame}>
              PLAY AGAIN
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setShowResult(true)}
            >
              VIEW REPORT
            </button>
            <button type="button" className="btn btn--ghost" onClick={onExit}>
              DASHBOARD
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`btn btn--flag ${flagMode ? 'is-active' : ''}`}
              onClick={toggleFlagMode}
              aria-pressed={flagMode}
            >
              <FlagGlyph className="glyph glyph--flag-sm" />
              {flagMode ? 'FLAG MODE: ON' : 'FLAG MODE: OFF'}
            </button>

            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={toggleMute}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute field audio' : 'Mute field audio'}
            >
              {muted ? (
                <SoundOffGlyph className="btn__icon" />
              ) : (
                <SoundOnGlyph className="btn__icon" />
              )}
              <span className="btn__label-sm">{muted ? 'MUTED' : 'AUDIO'}</span>
            </button>

            <button type="button" className="btn btn--ghost" onClick={requestRestart}>
              RESTART
            </button>
          </>
        )}

        <div className="controls__foot">
          <span className="controls__hint">
            {board.status === 'lost'
              ? 'Flashing icons mark where every landmine was buried'
              : flagMode
                ? 'Tap or click a tile to plant a flag'
                : 'Tap/click to sweep · Right-click or hold to flag'}
          </span>
          <span className="controls__credit">Developed by PRAKALP STUDIOS</span>
        </div>
      </footer>

      {finished && showResult ? (
        <ResultOverlay
          won={board.status === 'won'}
          config={config}
          seconds={seconds}
          best={best}
          isNewBest={isNewBest}
          onPlayAgain={startNewGame}
          onInspectBoard={board.status === 'lost' ? () => setShowResult(false) : undefined}
          onDashboard={onExit}
        />
      ) : null}

      {pending !== null ? (
        <ConfirmDialog
          title={pending === 'restart' ? 'Abort this sweep?' : 'Leave the field?'}
          message={
            pending === 'restart'
              ? 'Restarting will discard your current progress and deploy a freshly randomised minefield.'
              : 'Returning to the dashboard will discard your current progress.'
          }
          confirmLabel={pending === 'restart' ? 'RESTART' : 'LEAVE FIELD'}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            if (pending === 'restart') startNewGame();
            else onExit();
          }}
        />
      ) : null}
    </main>
  );
}
