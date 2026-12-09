import type { CSSProperties } from 'react';
import { isActionable } from '../game/engine';
import type { BoardState } from '../game/types';
import { useSquareSize } from '../hooks/useSquareSize';
import { CellTile, type CellAction } from './Cell';

interface BoardProps {
  board: BoardState;
  flagMode: boolean;
  onAction: (index: number, action: CellAction) => void;
}

/**
 * Renders the tactical grid. The board is always a square that fits inside the
 * available space, with cells sized from the measured width so a 15x15 field
 * stays readable and tappable on small handsets.
 */
export function Board({ board, flagMode, onAction }: BoardProps) {
  const [shellRef, side] = useSquareSize<HTMLDivElement>();
  const disabled = !isActionable(board);

  const cell = side > 0 ? side / board.cols : 0;
  const gap = cell > 0 ? Math.max(1, Math.round(cell * 0.06)) : 2;
  const inner = cell > 0 ? (side - gap * (board.cols - 1)) / board.cols : 0;
  const font = inner > 0 ? inner * 0.56 : 0;

  const style = {
    width: side > 0 ? side : undefined,
    height: side > 0 ? side : undefined,
    gridTemplateColumns: `repeat(${board.cols}, 1fr)`,
    gridTemplateRows: `repeat(${board.rows}, 1fr)`,
    gap: `${gap}px`,
    '--cell-font': font > 0 ? `${font}px` : undefined,
    '--cell-radius': inner > 0 ? `${Math.max(2, inner * 0.14)}px` : undefined,
  } as CSSProperties;

  return (
    <div className="board-shell" ref={shellRef}>
      <div
        className="board"
        style={style}
        role="grid"
        aria-label={`${board.rows} by ${board.cols} minefield`}
      >
        {board.cells.map((current, index) => (
          <CellTile
            key={index}
            index={index}
            cols={board.cols}
            cell={current}
            status={board.status}
            flagMode={flagMode}
            disabled={disabled}
            onAction={onAction}
          />
        ))}
      </div>
    </div>
  );
}
