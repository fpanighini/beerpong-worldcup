import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory store for Firebase reads/writes
let firebaseStore = {};

vi.mock('firebase/database', () => ({
  get: vi.fn((path) => {
    const val = firebaseStore[path] ?? null;
    return Promise.resolve({ val: () => val });
  }),
  update: vi.fn((_, updates) => {
    for (const [key, value] of Object.entries(updates)) {
      firebaseStore[key] = value;
    }
    return Promise.resolve();
  }),
  remove: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../config/firebase', () => ({
  beerpongRef: vi.fn((path) => path),
}));

import { checkAndAwardBadges, updateStreaks } from '../badges';

describe('checkAndAwardBadges', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  const teams = {
    tA: { player1_id: 'p1', player2_id: 'p2' },
    tB: { player1_id: 'p3', player2_id: 'p4', is_champion_pair: true },
  };

  it('awards hat trick for 3+ cups', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 1 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/hat_trick']).toBeTruthy();
    expect(firebaseStore['badges/p1/hat_trick'].count).toBe(1);
    expect(firebaseStore['badges/p1/hat_trick'].matches).toContain('m1');
  });

  it('does not award hat trick for < 3 cups', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 3, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 2 }, p2: { cups_scored: 1 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/hat_trick']).toBeUndefined();
  });

  it('awards perfect game and clean sheet when opponent scores 0', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 6, team2: 0 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 4 }, p2: { cups_scored: 2 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/perfect_game']?.count).toBe(1);
    expect(firebaseStore['badges/p2/perfect_game']?.count).toBe(1);
    expect(firebaseStore['badges/p1/clean_sheet']?.count).toBe(1);
    expect(firebaseStore['badges/p2/clean_sheet']?.count).toBe(1);
  });

  it('awards solo carry when one player scores all cups in a win', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 4 }, p2: { cups_scored: 0 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/solo_carry']?.count).toBe(1);
    expect(firebaseStore['badges/p2/solo_carry']).toBeUndefined();
  });

  it('awards giant killer when beating champion pair', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 2 }, p2: { cups_scored: 2 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/giant_killer']?.count).toBe(1);
    expect(firebaseStore['badges/p2/giant_killer']?.count).toBe(1);
  });

  it('does not award giant killer when champion pair wins', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 2, team2: 4 }, winner_id: 'tB',
      player_stats: { p3: { cups_scored: 2 }, p4: { cups_scored: 2 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p3/giant_killer']).toBeUndefined();
  });

  it('does not double-award for same match', async () => {
    // Pre-set existing badge
    firebaseStore['badges/p1/hat_trick'] = { count: 1, matches: ['m1'] };
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 3 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    // Should still be count 1 since m1 is already recorded
    expect(firebaseStore['badges/p1/hat_trick'].count).toBe(1);
  });

  it('skips non-finished matches', async () => {
    const match = { status: 'live', player_stats: { p1: { cups_scored: 5 } } };
    await checkAndAwardBadges('m1', match, teams, {});
    expect(firebaseStore['badges/p1/hat_trick']).toBeUndefined();
  });

  it('skips draws for team-based badges', async () => {
    const match = {
      status: 'finished',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 3, team2: 3 }, winner_id: null,
      player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 0 } },
    };
    await checkAndAwardBadges('m1', match, teams, {});
    // Hat trick should still be awarded (individual)
    expect(firebaseStore['badges/p1/hat_trick']?.count).toBe(1);
    // But no solo carry (no winner)
    expect(firebaseStore['badges/p1/solo_carry']).toBeUndefined();
  });
});

describe('updateStreaks', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('starts a streak when player scores 3+ cups', async () => {
    const match = {
      status: 'finished',
      player_stats: { p1: { cups_scored: 3 } },
    };
    await updateStreaks(match);
    expect(firebaseStore['streaks/p1']).toEqual({ current_on_fire: 1, best_on_fire: 1 });
  });

  it('continues a streak', async () => {
    firebaseStore['streaks/p1'] = { current_on_fire: 2, best_on_fire: 2 };
    const match = {
      status: 'finished',
      player_stats: { p1: { cups_scored: 4 } },
    };
    await updateStreaks(match);
    expect(firebaseStore['streaks/p1']).toEqual({ current_on_fire: 3, best_on_fire: 3 });
  });

  it('resets current streak but keeps best when under 3 cups', async () => {
    firebaseStore['streaks/p1'] = { current_on_fire: 3, best_on_fire: 3 };
    const match = {
      status: 'finished',
      player_stats: { p1: { cups_scored: 2 } },
    };
    await updateStreaks(match);
    expect(firebaseStore['streaks/p1/current_on_fire']).toBe(0);
  });

  it('skips non-finished matches', async () => {
    const match = {
      status: 'live',
      player_stats: { p1: { cups_scored: 5 } },
    };
    await updateStreaks(match);
    expect(Object.keys(firebaseStore)).toHaveLength(0);
  });
});
