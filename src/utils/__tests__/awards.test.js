import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Firebase — awards.js only uses `set`
vi.mock('firebase/database', () => ({
  set: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../config/firebase', () => ({
  beerpongRef: vi.fn((path) => path),
}));

import { calculateAwards } from '../awards';

describe('calculateAwards', () => {
  beforeEach(() => vi.clearAllMocks());

  const teams = {
    tA: { player1_id: 'p1', player2_id: 'p2' },
    tB: { player1_id: 'p3', player2_id: 'p4' },
    tC: { player1_id: 'p5', player2_id: 'p6' },
    tD: { player1_id: 'p7', player2_id: 'p8' },
  };

  const players = {
    p1: { name: 'A' }, p2: { name: 'B' },
    p3: { name: 'C' }, p4: { name: 'D' },
    p5: { name: 'E' }, p6: { name: 'F' },
    p7: { name: 'G' }, p8: { name: 'H' },
  };

  const baseMatches = {
    m1: {
      status: 'finished', stage: 'group',
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 1 }, p3: { cups_scored: 1 }, p4: { cups_scored: 1 } },
    },
    m2: {
      status: 'finished', stage: 'group',
      team1_id: 'tC', team2_id: 'tD',
      score: { team1: 5, team2: 1 }, winner_id: 'tC',
      player_stats: { p5: { cups_scored: 4 }, p6: { cups_scored: 1 }, p7: { cups_scored: 0 }, p8: { cups_scored: 1 } },
    },
    m3: {
      status: 'finished', stage: 'semifinal',
      team1_id: 'tA', team2_id: 'tC',
      score: { team1: 3, team2: 3 }, winner_id: null,
      player_stats: { p1: { cups_scored: 2 }, p2: { cups_scored: 1 }, p5: { cups_scored: 2 }, p6: { cups_scored: 1 } },
    },
    mFinal: {
      status: 'finished', stage: 'final',
      team1_id: 'tA', team2_id: 'tC',
      score: { team1: 5, team2: 3 }, winner_id: 'tA',
      player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 2 }, p5: { cups_scored: 2 }, p6: { cups_scored: 1 } },
    },
  };

  const balances = {
    p1: { balance: 15000 },
    p3: { balance: 12000 },
    p5: { balance: 8000 },
  };

  it('identifies golden boot (most total cups)', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    // p1: 3+2+3 = 8, p5: 4+2+2 = 8 — tied, first in sort wins
    expect(awards.golden_boot).toBeTruthy();
    expect(awards.golden_boot.cups_scored).toBe(8);
  });

  it('identifies best bettor (highest balance)', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    expect(awards.best_bettor.player_id).toBe('p1');
    expect(awards.best_bettor.final_balance).toBe(15000);
  });

  it('identifies clutch player (most knockout cups)', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    // Knockout: m3 (semi) + mFinal. p1: 2+3=5, p5: 2+2=4
    expect(awards.clutch_player.player_id).toBe('p1');
    expect(awards.clutch_player.knockout_cups).toBe(5);
  });

  it('identifies champions (final winner)', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    expect(awards.champions.team_id).toBe('tA');
  });

  it('identifies the wall (fewest cups conceded)', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    // tA conceded: 2 (m1) + 3 (m3) + 3 (mFinal) = 8
    // tB conceded: 4 (m1) = 4
    // tC conceded: 1 (m2) + 3 (m3) + 5 (mFinal) = 9
    // tD conceded: 5 (m2) = 5
    expect(awards.the_wall.team_id).toBe('tB');
    expect(awards.the_wall.cups_conceded).toBe(4);
  });

  it('identifies top scoring team', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    // tA scored: 4+3+5 = 12, tC scored: 5+3+3 = 11
    expect(awards.top_scoring_team.team_id).toBe('tA');
    expect(awards.top_scoring_team.cups_scored).toBe(12);
  });

  it('computes MVP from finalists', async () => {
    const awards = await calculateAwards(baseMatches, players, teams, balances);
    expect(awards.mvp).toBeTruthy();
    // Finalists: p1, p2, p5, p6
    // p1: (8*0.4) + (3*0.4) + (1*0.2) = 3.2 + 1.2 + 0.2 = 4.6
    // p2: (4*0.4) + (2*0.4) + (1*0.2) = 1.6 + 0.8 + 0.2 = 2.6
    // p5: (8*0.4) + (2*0.4) + (0*0.2) = 3.2 + 0.8 + 0 = 4.0
    // p6: (3*0.4) + (1*0.4) + (0*0.2) = 1.2 + 0.4 + 0 = 1.6
    expect(awards.mvp.player_id).toBe('p1');
  });

  it('handles empty matches gracefully', async () => {
    const awards = await calculateAwards({}, players, teams, {});
    expect(awards.golden_boot).toBeNull();
    expect(awards.champions).toBeNull();
    expect(awards.mvp).toBeNull();
  });

  it('handles null inputs', async () => {
    const awards = await calculateAwards(null, null, null, null);
    expect(awards.golden_boot).toBeNull();
    expect(awards.best_bettor).toBeNull();
  });
});
