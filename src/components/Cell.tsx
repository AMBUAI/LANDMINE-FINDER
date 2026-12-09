import { memo, useCallback, useEffect, useRef } from 'react';
import type { Cell, GameStatus } from '../game/types';
import { FlagGlyph, MineGlyph } from './icons';

export type CellAction = 'reveal' | 'flag';

interface CellProps {
  index: number;
  cols: number;
  cell: Cell;
  status: GameStatus;
  flagMode: boolean;
  disabled: boolean;
  onAction: (index: number, action: CellAction) => void;
}

/** Press-and-hold threshold for the flag gesture (ms). */
const HOLD_MS = 400;

function describe(index: number, cols: number, cell: Cell, status: GameStatus): string {
  const row = Math.floor(index / cols) + 1;
  const col = (index % cols) + 1;
  const where = `Row ${row}, column ${col}`;
  if (cell.revealed) {
    if (cell.mine) return `${where}. Detected landmine.`;
    if (cell.adjacent === 0) return `${where}. Cleared ground, no mines nearby.`;
    return `${where}. Cleared ground, ${cell.adjacent} mine${cell.adjacent === 1 ? '' : 's'} nearby.`;
  }
  if (cell.flagged) {
    if (status === 'lost' && !cell.mine) return `${where}. Incorrect flag.`;
    return `${where}. Marked as suspected mine.`;
  }
  return `${where}. Unexplored terrain.`;
}

function CellComponent({
  index,
  cols,
  cell,
  status,
  flagMode,
  disabled,
  onAction,
}: CellProps) {
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);

  const clearHold = useCallback(() => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }, []);

  useEffect(() => clearHold, [clearHold]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || event.button === 2) return;
      holdFired.current = false;
      // Capture so the release always arrives even if the finger drifts.
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture is best-effort */
      }
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null;
        holdFired.current = true;
        onAction(index, 'flag');
      }, HOLD_MS);
    },
    [disabled, index, onAction],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || event.button === 2) return;
      clearHold();
      if (holdFired.current) {
        holdFired.current = false;
        return;
      }
      onAction(index, flagMode ? 'flag' : 'reveal');
    },
    [clearHold, disabled, flagMode, index, onAction],
  );

  const handleContextMenu = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      if (disabled) return;
      clearHold();
      onAction(index, 'flag');
    },
    [clearHold, disabled, index, onAction],
  );

  const isDetectedMine = cell.revealed && cell.mine;
  const isWrongFlag = status === 'lost' && cell.flagged && !cell.mine;

  let modifier = 'cell--covered';
  if (cell.revealed) {
    modifier = isDetectedMine ? 'cell--mine' : 'cell--cleared';
  } else if (cell.flagged) {
    modifier = 'cell--flagged';
  }

  const classes = [
    'cell',
    modifier,
    isDetectedMine && status === 'lost' ? 'cell--mine-flash' : '',
    cell.exploded ? 'cell--exploded' : '',
    isWrongFlag ? 'cell--wrongflag' : '',
    flagMode && !cell.revealed ? 'cell--flag-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      data-n={cell.revealed && !cell.mine && cell.adjacent > 0 ? cell.adjacent : undefined}
      disabled={disabled}
      aria-label={describe(index, cols, cell, status)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={clearHold}
      onPointerLeave={clearHold}
      onContextMenu={handleContextMenu}
      onDragStart={(event) => event.preventDefault()}
    >
      <span className="cell__face">
        {isDetectedMine ? (
          <MineGlyph className="glyph glyph--mine" />
        ) : cell.revealed && cell.adjacent > 0 ? (
          <span className="cell__number">{cell.adjacent}</span>
        ) : cell.flagged || isWrongFlag ? (
          <FlagGlyph className="glyph glyph--flag" />
        ) : null}
        {isWrongFlag ? <span className="cell__cross" aria-hidden="true" /> : null}
      </span>
    </button>
  );
}

export const CellTile = memo(CellComponent);
