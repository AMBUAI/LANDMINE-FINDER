import type { DifficultyConfig } from '../game/types';
import { formatClock } from '../storage';
import { MineGlyph } from './icons';

interface ResultOverlayProps {
  won: boolean;
  config: DifficultyConfig;
  seconds: number;
  best: number | null;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onInspectBoard?: () => void;
  onDashboard: () => void;
}

export function ResultOverlay({
  won,
  config,
  seconds,
  best,
  isNewBest,
  onPlayAgain,
  onInspectBoard,
  onDashboard,
}: ResultOverlayProps) {
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={won ? 'Mission completed' : 'Mission failed'}
    >
      <div className="overlay__scrim" />
      <div className={`panel panel--result ${won ? 'panel--win' : 'panel--lose'}`}>
        <span className="panel__stamp">{won ? 'CLEARED' : 'DETONATED'}</span>
        <h2 className="panel__title">
          {won ? 'MISSION COMPLETED' : 'MISSION FAILED'}
        </h2>
        <p className="panel__text">
          {won
            ? 'Sector swept clean. Every safe tile recovered and the corridor is open for advancing units.'
            : 'Live ordnance detonated under your sweep. Regroup at forward command and deploy again.'}
        </p>

        <dl className="report">
          <div className="report__row">
            <dt>Difficulty</dt>
            <dd>{config.label}</dd>
          </div>
          <div className="report__row">
            <dt>Field</dt>
            <dd>
              {config.rows}×{config.cols} · <MineGlyph className="glyph glyph--mine-sm" />{' '}
              {config.mines}
            </dd>
          </div>
          <div className="report__row">
            <dt>Sweep time</dt>
            <dd>{formatClock(seconds)}</dd>
          </div>
          <div className="report__row">
            <dt>Personal best</dt>
            <dd>
              {best === null ? '—' : formatClock(best)}
              {isNewBest ? <em className="report__flag">NEW RECORD</em> : null}
            </dd>
          </div>
        </dl>

        <div className="panel__actions panel__actions--stack">
          <button type="button" className="btn btn--primary" onClick={onPlayAgain}>
            PLAY AGAIN
          </button>
          {!won && onInspectBoard ? (
            <button type="button" className="btn btn--ghost" onClick={onInspectBoard}>
              INSPECT FIELD
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={onDashboard}>
            DASHBOARD
          </button>
        </div>
      </div>
    </div>
  );
}
