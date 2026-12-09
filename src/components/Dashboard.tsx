import { DIFFICULTIES, DIFFICULTY_ORDER, type DifficultyKey } from '../game/types';
import { formatClock, loadBest } from '../storage';
import { MineGlyph, SoldierGlyph } from './icons';

interface DashboardProps {
  onSelect: (difficulty: DifficultyKey) => void;
}

/** Decorative terrain preview - shows board proportions, never a real layout. */
function TerrainPreview({ size }: { size: number }) {
  const cells = Array.from({ length: size * size }, (_, index) => index);
  return (
    <div
      className="terrain"
      style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
      aria-hidden="true"
    >
      {cells.map((index) => (
        <span key={index} className="terrain__tile" data-tone={(index * 7 + size) % 5} />
      ))}
    </div>
  );
}

export function Dashboard({ onSelect }: DashboardProps) {
  return (
    <main className="dashboard">
      <header className="dashboard__head">
        <div className="dashboard__badge">
          <SoldierGlyph className="glyph glyph--soldier" />
          <span>Field Operation 07</span>
        </div>
        <h1 className="dashboard__title">LANDMINE FINDER</h1>
        <p className="dashboard__subtitle">
          You are the ordnance clearance specialist. Sweep the sector, flag the
          hazards, and walk out alive.
        </p>
      </header>

      <section className="dashboard__grid" aria-label="Select difficulty">
        {DIFFICULTY_ORDER.map((key) => {
          const config = DIFFICULTIES[key];
          const best = loadBest(key);
          return (
            <button
              key={key}
              type="button"
              className={`op-card op-card--${key.toLowerCase()}`}
              onClick={() => onSelect(key)}
            >
              <span className="op-card__rank">{config.brief}</span>
              <span className="op-card__label">{config.label}</span>

              <TerrainPreview size={config.rows <= 5 ? 5 : 6} />

              <span className="op-card__stats">
                <span className="op-card__stat">
                  <b>
                    {config.rows}×{config.cols}
                  </b>
                  <i>grid</i>
                </span>
                <span className="op-card__stat op-card__stat--mine">
                  <b>
                    <MineGlyph className="glyph glyph--mine-sm" />
                    {config.mines}
                  </b>
                  <i>mines</i>
                </span>
                <span className="op-card__stat">
                  <b>{best === null ? '--:--' : formatClock(best)}</b>
                  <i>best</i>
                </span>
              </span>

              <span className="op-card__cta">DEPLOY</span>
            </button>
          );
        })}
      </section>

      <footer className="dashboard__foot">
        <span>Tap to sweep · Hold to flag</span>
      </footer>
    </main>
  );
}
