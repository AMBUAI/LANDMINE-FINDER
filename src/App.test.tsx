// @vitest-environment jsdom
/**
 * End-to-end checks against the real React tree: dashboard specs, exact board
 * sizes, the opening-tap guarantee, flagging, defeat, win, fullscreen toggle,
 * studio credit, and navigation.
 */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function cells(container: HTMLElement): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('.cell'));
}

function coveredCount(container: HTMLElement): number {
  return container.querySelectorAll('.cell--covered').length;
}

function minesLeft(container: HTMLElement): number {
  const node = container.querySelector('.stat--mines .stat__value');
  return Number.parseInt(node?.textContent ?? '', 10);
}

function isOver(): boolean {
  return (
    screen.queryByText('SECTOR COMPROMISED') !== null ||
    screen.queryByText('SECTOR CLEARED') !== null
  );
}

/** Press and release a tile the way a finger would. */
function tap(tile: Element): void {
  fireEvent.pointerDown(tile, { pointerId: 1, button: 0 });
  fireEvent.pointerUp(tile, { pointerId: 1, button: 0 });
}

function enterDifficulty(name: 'EASY' | 'MEDIUM' | 'HARD'): HTMLElement {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
  return container;
}

describe('dashboard', () => {
  it('offers the three difficulty sectors, fullscreen control, and PRAKALP STUDIOS credit', () => {
    const { container } = render(<App />);
    expect(container.querySelectorAll('.op-card')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /EASY/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /MEDIUM/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /HARD/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Enter fullscreen/i })).toBeTruthy();
    expect(screen.getByText('LANDMINE FINDER')).toBeTruthy();
    expect(screen.getByText('Developed by PRAKALP STUDIOS')).toBeTruthy();
  });

  it('advertises the exact field dimensions and mine counts', () => {
    render(<App />);
    expect(screen.getByText('5×5')).toBeTruthy();
    expect(screen.getByText('10×10')).toBeTruthy();
    expect(screen.getByText('15×15')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('triggers requestFullscreen when tapping the Fullscreen button', async () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreen,
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Enter fullscreen/i }));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });
});

describe('board setup', () => {
  it.each([
    ['EASY', 25, 5],
    ['MEDIUM', 100, 10],
    ['HARD', 225, 12],
  ] as const)('%s deploys a %i tile field with %i mines', (name, tileCount, mines) => {
    const container = enterDifficulty(name);
    expect(cells(container)).toHaveLength(tileCount);
    expect(coveredCount(container)).toBe(tileCount);
    expect(minesLeft(container)).toBe(mines);
    expect(screen.getByText('AWAITING ORDERS')).toBeTruthy();
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    expect(screen.getByText('Developed by PRAKALP STUDIOS')).toBeTruthy();
  });

  it('shows the mission clock starting at zero', () => {
    const container = enterDifficulty('EASY');
    expect(within(container).getByText('00:00')).toBeTruthy();
  });
});

describe('gameplay', () => {
  it('never detonates on the opening tap', () => {
    for (let index = 0; index < 100; index += 7) {
      cleanup();
      const container = enterDifficulty('MEDIUM');
      const field = cells(container);
      tap(field[index]);
      expect(screen.queryByText('SECTOR COMPROMISED')).toBeNull();
      expect(field[index].className).toContain('cell--cleared');
    }
  });

  it('reveals neighbouring mine numbers after the first sweep', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const container = enterDifficulty('EASY');
    const field = cells(container);

    tap(field[0]);
    expect(field[0].className).toContain('cell--cleared');
    expect(field[0].textContent).toBe('2');

    expect(field[6].className).toContain('cell--covered');
    tap(field[6]);
    expect(field[6].className).toContain('cell--cleared');
    expect(field[6].getAttribute('data-n')).toBe('3');
    expect(field[6].textContent).toBe('3');
  });

  it('flags and unflags a suspected mine through FLAG MODE', () => {
    const container = enterDifficulty('EASY');
    const field = cells(container);

    fireEvent.click(screen.getByRole('button', { name: /FLAG MODE/ }));
    expect(screen.getByRole('button', { name: /FLAG MODE: ON/ })).toBeTruthy();

    tap(field[7]);
    expect(field[7].className).toContain('cell--flagged');
    expect(minesLeft(container)).toBe(4);

    tap(field[7]);
    expect(field[7].className).toContain('cell--covered');
    expect(minesLeft(container)).toBe(5);
  });

  it('flags a tile with right-click on desktop', () => {
    const container = enterDifficulty('EASY');
    const field = cells(container);

    fireEvent.contextMenu(field[4]);
    expect(field[4].className).toContain('cell--flagged');
    expect(minesLeft(container)).toBe(4);
  });

  it('flags a tile with a press-and-hold gesture', () => {
    vi.useFakeTimers();
    const container = enterDifficulty('EASY');
    const field = cells(container);

    fireEvent.pointerDown(field[3], { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(field[3], { pointerId: 1, button: 0 });

    expect(field[3].className).toContain('cell--flagged');
    expect(minesLeft(container)).toBe(4);
  });

  it('does not open a flagged tile when it is tapped', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const container = enterDifficulty('EASY');
    const field = cells(container);

    tap(field[0]);

    fireEvent.click(screen.getByRole('button', { name: /FLAG MODE/ }));
    tap(field[6]);
    expect(field[6].className).toContain('cell--flagged');

    fireEvent.click(screen.getByRole('button', { name: /FLAG MODE: ON/ }));
    tap(field[6]);

    expect(field[6].className).toContain('cell--flagged');
    expect(field[6].className).not.toContain('cell--cleared');
    expect(minesLeft(container)).toBe(4);
    expect(screen.queryByText('SECTOR COMPROMISED')).toBeNull();
  });

  it('clears the sector when every safe tile is swept', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const container = enterDifficulty('EASY');

    tap(cells(container)[12]);

    expect(screen.getByText('SECTOR CLEARED')).toBeTruthy();
    expect(screen.getByText('MISSION COMPLETED')).toBeTruthy();
    expect(screen.getByText('CLEARED')).toBeTruthy();
    expect(container.querySelectorAll('.cell--flagged')).toHaveLength(5);
  });
});

describe('defeat', () => {
  it('flashes every exposed mine on the field before showing the defeat overlay', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const container = enterDifficulty('EASY');
    const field = cells(container);

    tap(field[0]);
    tap(field[3]);

    expect(screen.getByText('SECTOR COMPROMISED')).toBeTruthy();
    expect(container.querySelectorAll('.cell--mine')).toHaveLength(5);
    expect(container.querySelectorAll('.cell--mine-flash')).toHaveLength(5);
    expect(container.querySelectorAll('.cell--exploded')).toHaveLength(1);
    expect(field[3].className).toContain('cell--exploded');
    // The overlay stays hidden initially so the player can see the flashing mines.
    expect(screen.queryByText('MISSION FAILED')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText('MISSION FAILED')).toBeTruthy();
    expect(screen.getByText('DETONATED')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'INSPECT FIELD' }));
    expect(screen.queryByText('MISSION FAILED')).toBeNull();
    expect(container.querySelectorAll('.cell--mine-flash')).toHaveLength(5);
  });

  it('offers PLAY AGAIN which deals a fresh field', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const container = enterDifficulty('EASY');
    const field = cells(container);
    tap(field[0]);
    tap(field[3]);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    const dialog = screen.getByRole('dialog', { name: 'Mission failed' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'PLAY AGAIN' }));
    expect(coveredCount(container)).toBe(25);
    expect(minesLeft(container)).toBe(5);
    expect(screen.getByText('AWAITING ORDERS')).toBeTruthy();
  });
});

describe('controls and navigation', () => {
  it('asks for confirmation before discarding a sweep in progress', () => {
    const container = enterDifficulty('EASY');
    tap(cells(container)[0]);

    fireEvent.click(screen.getByRole('button', { name: 'RESTART' }));
    const dialog = screen.getByRole('dialog', { name: 'Abort this sweep?' });
    expect(dialog).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'CANCEL' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'RESTART' }));
    const again = screen.getByRole('dialog', { name: 'Abort this sweep?' });
    fireEvent.click(within(again).getByRole('button', { name: 'RESTART' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(coveredCount(container)).toBe(25);
    expect(minesLeft(container)).toBe(5);
  });

  it('restarts immediately when nothing has been swept yet', () => {
    const container = enterDifficulty('MEDIUM');
    fireEvent.click(screen.getByRole('button', { name: 'RESTART' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(coveredCount(container)).toBe(100);
  });

  it('asks for confirmation before leaving an active mission', () => {
    const container = enterDifficulty('MEDIUM');
    tap(cells(container)[0]);

    fireEvent.click(screen.getByRole('button', { name: /back to dashboard/i }));
    const dialog = screen.getByRole('dialog', { name: 'Leave the field?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'LEAVE FIELD' }));

    expect(container.querySelectorAll('.op-card')).toHaveLength(3);
    expect(screen.getByText('10×10')).toBeTruthy();
  });

  it('returns straight to the difficulty selection when no sweep is active', () => {
    const container = enterDifficulty('HARD');
    fireEvent.click(screen.getByRole('button', { name: /back to dashboard/i }));
    expect(container.querySelectorAll('.op-card')).toHaveLength(3);
    expect(screen.getByText('15×15')).toBeTruthy();
  });
});

describe('randomisation', () => {
  it('lays a different field of exactly the right size on each new game', () => {
    const layouts = new Set<string>();

    for (let run = 0; run < 12 && layouts.size < 3; run += 1) {
      cleanup();
      const container = enterDifficulty('MEDIUM');
      const field = cells(container);

      for (let index = 0; index < field.length && !isOver(); index += 1) {
        if (field[index].className.includes('cell--covered')) tap(field[index]);
      }

      if (screen.queryByText('SECTOR COMPROMISED') === null) continue;

      const revealed = field
        .map((tile, index) => (tile.classList.contains('cell--mine') ? index : -1))
        .filter((index) => index >= 0);

      expect(revealed).toHaveLength(10);
      layouts.add(revealed.join(','));
    }

    expect(layouts.size).toBeGreaterThan(1);
  });
});
