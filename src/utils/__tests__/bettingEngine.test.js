import { describe, it, expect, vi, beforeEach } from 'vitest';

let firebaseStore = {};
let pushCounter = 0;

vi.mock('firebase/database', () => ({
  get: vi.fn((path) => {
    const val = firebaseStore[path] ?? null;
    return Promise.resolve({ val: () => val });
  }),
  set: vi.fn((path, value) => {
    firebaseStore[path] = value;
    return Promise.resolve();
  }),
  update: vi.fn((_, updates) => {
    for (const [key, value] of Object.entries(updates)) {
      firebaseStore[key] = value;
    }
    return Promise.resolve();
  }),
  push: vi.fn(() => ({ key: 'bet_' + (++pushCounter) })),
}));

vi.mock('../../config/firebase', () => ({
  beerpongRef: vi.fn((path) => path),
}));

import { initializeBalances, placeBet, resolveMatchBets } from '../bettingEngine';

describe('initializeBalances', () => {
  beforeEach(() => {
    firebaseStore = {};
    pushCounter = 0;
    vi.clearAllMocks();
  });

  it('sets starting balance of 10000 for each player', async () => {
    await initializeBalances(['p1', 'p2']);
    expect(firebaseStore['betting/balances/p1'].balance).toBe(10000);
    expect(firebaseStore['betting/balances/p2'].balance).toBe(10000);
    expect(firebaseStore['betting/balances/p1'].total_wagered).toBe(0);
    expect(firebaseStore['betting/balances/p1'].bets_placed).toBe(0);
  });
});

describe('placeBet', () => {
  beforeEach(() => {
    firebaseStore = {};
    pushCounter = 0;
    vi.clearAllMocks();
  });

  it('places a bet and deducts balance', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    const betKey = await placeBet('p1', {
      type: 'match', category: 'match_result', matchId: 'm1',
      selection: 'team1', amount: 500, odds: 2.0,
    });
    expect(betKey).toBe('bet_1');
    expect(firebaseStore['betting/balances/p1/balance']).toBe(9500);
    expect(firebaseStore['betting/balances/p1/total_wagered']).toBe(500);
    expect(firebaseStore['betting/balances/p1/bets_placed']).toBe(1);
    expect(firebaseStore['betting/bets/bet_1'].amount).toBe(500);
    expect(firebaseStore['betting/bets/bet_1'].potential_payout).toBe(1000);
  });

  it('rejects bet with insufficient balance', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 100 };
    await expect(
      placeBet('p1', { type: 'match', category: 'match_result', matchId: 'm1', selection: 'team1', amount: 500, odds: 2.0 })
    ).rejects.toThrow('Insufficient balance');
  });

  it('rejects bet when pre-tournament is locked', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000 };
    firebaseStore['betting/locked/pre_tournament'] = true;
    await expect(
      placeBet('p1', { type: 'pre_tournament', category: 'champion', selection: 'tA', amount: 500, odds: 3.0 })
    ).rejects.toThrow('Pre-tournament betting is closed');
  });

  it('rejects bet when match betting is locked', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000 };
    firebaseStore['betting/locked/match/m1'] = true;
    await expect(
      placeBet('p1', { type: 'match', category: 'match_result', matchId: 'm1', selection: 'team1', amount: 500, odds: 2.0 })
    ).rejects.toThrow('Betting is closed for this match');
  });
});

describe('resolveMatchBets', () => {
  beforeEach(() => {
    firebaseStore = {};
    pushCounter = 0;
    vi.clearAllMocks();
  });

  const match = {
    team1_id: 'tA', team2_id: 'tB',
    score: { team1: 4, team2: 2 },
    winner_id: 'tA',
    player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 1 }, p3: { cups_scored: 1 }, p4: { cups_scored: 1 } },
  };

  it('resolves match_result bet correctly (win)', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'match_result', selection: 'team1', amount: 500, odds: 2.0, player_id: 'p1' },
    };
    firebaseStore['betting/balances/p1'] = { balance: 9500, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', match, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
    expect(firebaseStore['betting/bets/b1/payout']).toBe(1000);
    expect(firebaseStore['betting/balances/p1/balance']).toBe(10500);
  });

  it('resolves match_result bet correctly (loss)', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'match_result', selection: 'team2', amount: 500, odds: 2.0, player_id: 'p3' },
    };
    await resolveMatchBets('m1', match, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('lost');
    expect(firebaseStore['betting/bets/b1/payout']).toBe(0);
  });

  it('resolves exact_score bet', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'exact_score', selection: '4-2', amount: 100, odds: 8.0, player_id: 'p1' },
      b2: { status: 'pending', match_id: 'm1', category: 'exact_score', selection: '3-3', amount: 100, odds: 5.0, player_id: 'p2' },
    };
    firebaseStore['betting/balances/p1'] = { balance: 9900, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', match, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
    expect(firebaseStore['betting/bets/b2/status']).toBe('lost');
  });

  it('resolves top_match_scorer bet', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'top_match_scorer', selection: 'p1', amount: 200, odds: 3.0, player_id: 'p5' },
    };
    firebaseStore['betting/balances/p5'] = { balance: 9800, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', match, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
  });

  it('resolves four_plus_cups bet', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'four_plus_cups', selection: 'no', amount: 100, odds: 2.0, player_id: 'p5' },
    };
    // No player has 4+ cups (p1 has 3), so 'no' wins
    const matchNone4Plus = {
      ...match,
      player_stats: { p1: { cups_scored: 3 }, p2: { cups_scored: 1 } },
    };
    await resolveMatchBets('m1', matchNone4Plus, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
  });

  it('resolves cup_difference bet', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'cup_difference', selection: '2-3', amount: 100, odds: 2.5, player_id: 'p5' },
    };
    firebaseStore['betting/balances/p5'] = { balance: 9900, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', match, {}, {}); // diff = |4-2| = 2
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
  });

  it('resolves winner_cup_count bet', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'winner_cup_count', selection: 'over', amount: 100, odds: 1.8, player_id: 'p5' },
    };
    firebaseStore['betting/balances/p5'] = { balance: 9900, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', match, {}, {}); // winner scored 4 >= 4, over wins
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
  });

  it('skips already-resolved bets', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'won', match_id: 'm1', category: 'match_result', selection: 'team1', amount: 500, odds: 2.0, player_id: 'p1' },
    };
    await resolveMatchBets('m1', match, {}, {});
    // Should not re-resolve — no payout field set in this run
    expect(firebaseStore['betting/bets/b1/payout']).toBeUndefined();
  });

  it('skips bets for other matches', async () => {
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm2', category: 'match_result', selection: 'team1', amount: 500, odds: 2.0, player_id: 'p1' },
    };
    await resolveMatchBets('m1', match, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBeUndefined(); // not touched
  });

  it('resolves draw bet correctly', async () => {
    const drawMatch = { ...match, score: { team1: 3, team2: 3 }, winner_id: null };
    firebaseStore['betting/bets'] = {
      b1: { status: 'pending', match_id: 'm1', category: 'match_result', selection: 'draw', amount: 200, odds: 4.0, player_id: 'p1' },
    };
    firebaseStore['betting/balances/p1'] = { balance: 9800, total_won: 0, bets_won: 0 };

    await resolveMatchBets('m1', drawMatch, {}, {});
    expect(firebaseStore['betting/bets/b1/status']).toBe('won');
  });
});
