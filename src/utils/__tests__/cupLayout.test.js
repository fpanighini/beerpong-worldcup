import { describe, it, expect } from 'vitest';
import { CUP_POSITIONS, NUM_CUPS, FORMATIONS, getAvailableFormations, initCups, countRemaining } from '../cupLayout';

describe('CUP_POSITIONS', () => {
  it('has 6 positions', () => {
    expect(CUP_POSITIONS).toHaveLength(6);
  });

  it('each has row, col, label', () => {
    for (const pos of CUP_POSITIONS) {
      expect(pos).toHaveProperty('row');
      expect(pos).toHaveProperty('col');
      expect(pos).toHaveProperty('label');
    }
  });
});

describe('NUM_CUPS', () => {
  it('is 6', () => {
    expect(NUM_CUPS).toBe(6);
  });
});

describe('getAvailableFormations', () => {
  it('returns diamond for 4 cups', () => {
    const formations = getAvailableFormations(4);
    expect(formations.some((f) => f.key === 'diamond')).toBe(true);
  });

  it('returns triangle_3 and line for 3 cups', () => {
    const formations = getAvailableFormations(3);
    expect(formations.some((f) => f.key === 'triangle_3')).toBe(true);
    expect(formations.some((f) => f.key === 'line')).toBe(true);
  });

  it('returns single for 1 cup', () => {
    const formations = getAvailableFormations(1);
    expect(formations.some((f) => f.key === 'single')).toBe(true);
  });

  it('returns line_2 for 2 cups', () => {
    const formations = getAvailableFormations(2);
    expect(formations.some((f) => f.key === 'line_2')).toBe(true);
  });

  it('returns empty for 5 cups (no formation)', () => {
    expect(getAvailableFormations(5)).toHaveLength(0);
  });

  it('returns triangle_6 for 6 cups', () => {
    const formations = getAvailableFormations(6);
    expect(formations.some((f) => f.key === 'triangle_6')).toBe(true);
  });
});

describe('initCups', () => {
  it('creates 6 cups all unsunk', () => {
    const cups = initCups();
    expect(Object.keys(cups)).toHaveLength(6);
    for (let i = 0; i < 6; i++) {
      expect(cups[i].sunk).toBe(false);
      expect(cups[i].sunk_by).toBeNull();
    }
  });
});

describe('countRemaining', () => {
  it('returns 6 for all unsunk', () => {
    expect(countRemaining(initCups())).toBe(6);
  });

  it('returns 4 when 2 sunk', () => {
    const cups = initCups();
    cups[0].sunk = true;
    cups[3].sunk = true;
    expect(countRemaining(cups)).toBe(4);
  });

  it('returns 0 when all sunk', () => {
    const cups = initCups();
    for (let i = 0; i < 6; i++) cups[i].sunk = true;
    expect(countRemaining(cups)).toBe(0);
  });

  it('returns NUM_CUPS for null', () => {
    expect(countRemaining(null)).toBe(NUM_CUPS);
  });
});
