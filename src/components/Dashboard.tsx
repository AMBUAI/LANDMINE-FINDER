import { useState } from 'react';
import warfieldBanner from '../assets/images/warfield_command_banner_1796806261296.jpg';
import reconEasy from '../assets/images/sector_recon_easy_1796806260916.jpg';
import reconHard from '../assets/images/sector_recon_hard_1796806261272.jpg';
import reconMedium from '../assets/images/sector_recon_medium_1796806261144.jpg';
import { DIFFICULTIES, DIFFICULTY_ORDER, type DifficultyKey } from '../game/types';
import { formatClock, loadBest } from '../storage';
import { FullscreenEnterGlyph, FullscreenExitGlyph, MineGlyph } from './icons';

interface DashboardProps {
  onSelect: (difficulty: DifficultyKey) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  fullscreenError: string | null;
}

const SECTOR_META: Record<
  DifficultyKey,
  { code: string; reconImage: string; threat: string }
> = {
  EASY: {
    code: 'Sector 01',
    reconImage: reconEasy,
    threat: 'Low Threat',
  },
  MEDIUM: {
    code: 'Sector 02',
    reconImage: reconMedium,
    threat: 'Moderate Threat',
  },
  HARD: {
    code: 'Sector 03',
    reconImage: reconHard,
    threat: 'High Threat',
  },
};

function ReconFrame({
  src,
  alt,
  size,
}: {
  src: string;
  alt: string;
  size: number;
}) {
  const [failed, setFailed] = useState(false);
  const cells = Array.from({ length: size * size }, (_, index) => index);

  return (
    <div className="recon-frame">
      {!failed ? (
        <img
          src={src}
          alt={alt}
          className="recon-frame__img"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          className="terrain terrain--fallback"
          style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
          aria-hidden="true"
        >
          {cells.map((index) => (
            <span
              key={index}
              className="terrain__tile"
              data-tone={(index * 7 + size) % 5}
            />
          ))}
        </div>
      )}
      <div className="recon-frame__grid" aria-hidden="true" />
    </div>
  );
}

export function Dashboard({
  onSelect,
  isFullscreen,
  onToggleFullscreen,
  fullscreenError,
}: DashboardProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div className="dashboard-wrap">
      <header className="topbar">
        <a href="#briefing" className="topbar__brand">
          {!logoFailed ? (
            <img
              src="/icons/icon-192.png"
              alt=""
              className="topbar__emblem"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <MineGlyph className="topbar__emblem-svg" />
          )}
          <span>LANDMINE FINDER</span>
        </a>

        <nav className="topbar__nav" aria-label="Primary">
          <a href="#briefing" className="topbar__link">
            Briefing
          </a>
          <a href="#sectors" className="topbar__link">
            Sectors
          </a>
          <a href="#manual" className="topbar__link">
            Field Manual
          </a>
        </nav>

        <div className="topbar__actions">
          <button
            type="button"
            className="btn-fullscreen"
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? (
              <FullscreenExitGlyph className="btn-fullscreen__icon" />
            ) : (
              <FullscreenEnterGlyph className="btn-fullscreen__icon" />
            )}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
        </div>
      </header>

      <main className="dashboard">
        {fullscreenError ? (
          <p className="fullscreen-notice" role="status">
            {fullscreenError}
          </p>
        ) : null}

        <section id="briefing" className="hero-brief">
          <img
            src={warfieldBanner}
            alt="Forward combat engineering camp along a muddy battlefield perimeter"
            className="hero-brief__bg"
            referrerPolicy="no-referrer"
          />
          <div className="hero-brief__scrim" aria-hidden="true" />
          <div className="hero-brief__content">
            <p className="hero-brief__kicker">
              Army Combat Engineering · EOD Field Deployment
            </p>
            <h1 className="dashboard__title">Clear the War-Field Mine Sector</h1>
            <p className="dashboard__subtitle">
              You are deployed ahead of the armored column. Probe the contested grid,
              plant warning flags over live ordnance, and open a safe corridor for
              advancing troops.
            </p>
          </div>
        </section>

        <section
          id="sectors"
          className="sectors-section"
          aria-label="Select deployment sector"
        >
          <div className="section-head">
            <h2 className="section-head__title">Deployment Sectors</h2>
            <p className="section-head__meta">
              Select operation zone · Progress &amp; best times saved locally
            </p>
          </div>

          <div className="dashboard__grid">
            {DIFFICULTY_ORDER.map((key) => {
              const config = DIFFICULTIES[key];
              const best = loadBest(key);
              const meta = SECTOR_META[key];

              return (
                <button
                  key={key}
                  type="button"
                  className={`op-card op-card--${key.toLowerCase()}`}
                  onClick={() => onSelect(key)}
                >
                  <div className="op-card__header">
                    <span className="op-card__rank">
                      {meta.code} · {config.brief}
                    </span>
                    <span className="op-card__threat">{meta.threat}</span>
                  </div>

                  <span className="op-card__label">{config.label}</span>

                  <ReconFrame
                    src={meta.reconImage}
                    alt={`${config.brief} aerial reconnaissance terrain`}
                    size={config.rows <= 5 ? 5 : 6}
                  />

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

                  <span className="op-card__cta">DEPLOY TO SECTOR</span>
                </button>
              );
            })}
          </div>
        </section>

        <section id="manual" className="field-manual" aria-label="Field Manual">
          <div className="manual-item">
            <span className="manual-item__num">01. Safe Opening Probe</span>
            <p className="manual-item__desc">
              Your first tile is guaranteed clear. Use the exposed proximity numbers to
              triangulate nearby buried ordnance.
            </p>
          </div>
          <div className="manual-item">
            <span className="manual-item__num">02. Plant Hazard Flags</span>
            <p className="manual-item__desc">
              Right-click on desktop, press and hold on touchscreens, or toggle Flag
              Mode to lock suspected mines.
            </p>
          </div>
          <div className="manual-item">
            <span className="manual-item__num">03. Secure the Corridor</span>
            <p className="manual-item__desc">
              Reveal every safe ground tile without detonating a charge to complete the
              field sweep.
            </p>
          </div>
        </section>

        <footer className="dashboard__foot">
          <span>Tap or click to sweep · Right-click or hold to flag</span>
          <span className="studio-tag">Developed by PRAKALP STUDIOS</span>
        </footer>
      </main>
    </div>
  );
}
