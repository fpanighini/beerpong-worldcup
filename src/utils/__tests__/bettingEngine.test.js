import { describe, it, expect, vi, beforeEach } from 'vitest';

let firebaseStore = {};
let pushCounter = 0;

// Helper to resolve nested paths for get()
// e.g. if store has 'betting/bets/bet_1' as a flat key, get('betting/bets') should return { bet_1: ... }
function resolveFromStore(path) {
  // Direct match first
  if (path in firebaseStore) return firebaseStore[path];
  // Collect children
  const prefix = path + '/';
  const result = {};
  let found = false;
  for (const [key, value] of Object.entries(firebaseStore)) {
    if (key.startsWith(prefix)) {
      const rest = key.slice(prefix.length);
      const parts = rest.split('/');
      let obj = result;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!obj[parts[i]]) obj[parts[i]] = {};
        obj = obj[parts[i]];
      }
      obj[parts[parts.length - 1]] = value;
      found = true;
    }
  }
  return found ? result : null;
}

vi.mock('firebase/database', () => ({
  get: vi.fn((path) => {
    const val = resolveFromStore(path);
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

import { initializeBalances, placeBet, resolveMatchBets, getBetLimits } from '../bettingEngine';

// Helper: set up teams so self-bet checks can find (or not find) the player
function setupTeams() {
  firebaseStore['teams'] = {
    tA: { player1_id: 'p1', player2_id: 'p2' },
    tB: { player1_id: 'p3', player2_id: 'p4' },
  };
}

// Helper: set up a match
function setupMatch(matchId, team1, team2) {
  firebaseStore[`matches/${matchId}`] = { team1_id: team1, team2_id: team2 };
}

// Helper: a valid bet call for player p5 (not on any team) on match m1
function validBet(overrides = {}) {
  return {
    type: 'match', category: 'match_result', matchId: 'm1',
    selection: 'team1', amount: 500, odds: 2.0,
    ...overrides,
  };
}

describe('getBetLimits', () => {
  it('calculates 5%/50% of balance', () => {
    expect(getBetLimits(10000)).toEqual({ minBet: 500, maxBet: 5000 });
  });

  it('floors to integers', () => {
    expect(getBetLimits(999)).toEqual({ minBet: 49, maxBet: 499 });
  });

  it('uses absolute minimum of 1 for very low balances', () => {
    expect(getBetLimits(10)).toEqual({ minBet: 1, maxBet: 5 });
    expect(getBetLimits(1)).toEqual({ minBet: 1, maxBet: 1 });
    expect(getBetLimits(0)).toEqual({ minBet: 1, maxBet: 1 });
  });
});

describe('initializeBalances', () => {
  beforeEach(() => {
    firebaseStore = {};
    pushCounter = 0;
    vi.clearAllMocks();
  });

  it('sets starting balance of 10000 for active participants', async () => {
    const participants = { p1: true, p2: true };
    await initializeBalances(['p1', 'p2', 'p3'], participants);
    expect(firebaseStore['betting/balances/p1'].balance).toBe(10000);
    expect(firebaseStore['betting/balances/p2'].balance).toBe(10000);
    expect(firebaseStore['betting/balances/p3']).toBeUndefined();
    expect(firebaseStore['betting/balances/p1'].total_wagered).toBe(0);
    expect(firebaseStore['betting/balances/p1'].bets_placed).toBe(0);
  });

  it('throws when no participants are selected', async () => {
    await expect(initializeBalances(['p1', 'p2'], {})).rejects.toThrow('No betting participants selected');
  });

  it('throws when participants is undefined', async () => {
    await expect(initializeBalances(['p1'], undefined)).rejects.toThrow('No betting participants selected');
  });
});

describe('placeBet', () => {
  beforeEach(() => {
    firebaseStore = {};
    pushCounter = 0;
    vi.clearAllMocks();
    setupTeams();
    setupMatch('m1', 'tA', 'tB');
  });

  it('places a bet and deducts balance', async () => {
    // p5 is not on any team, so no self-bet conflict
    firebaseStore['betting/balances/p5'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    const betKey = await placeBet('p5', validBet());
    expect(betKey).toBe('bet_1');
    expect(firebaseStore['betting/balances/p5/balance']).toBe(9500);
    expect(firebaseStore['betting/balances/p5/total_wagered']).toBe(500);
    expect(firebaseStore['betting/balances/p5/bets_placed']).toBe(1);
    expect(firebaseStore['betting/bets/bet_1'].amount).toBe(500);
    expect(firebaseStore['betting/bets/bet_1'].potential_payout).toBe(1000);
    expect(firebaseStore['betting/bets/bet_1'].market_key).toBe('m1_match_result');
  });

  it('rejects bet with insufficient balance', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 100 };
    await expect(
      placeBet('p5', validBet())
    ).rejects.toThrow('Insufficient balance');
  });

  it('rejects bet when pre-tournament is locked', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000 };
    firebaseStore['betting/locked/pre_tournament'] = true;
    await expect(
      placeBet('p5', validBet({ type: 'pre_tournament', category: 'champion', matchId: null, selection: 'tA' }))
    ).rejects.toThrow('Pre-tournament betting is closed');
  });

  it('rejects bet when match betting is locked', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000 };
    firebaseStore['betting/locked/match/m1'] = true;
    await expect(
      placeBet('p5', validBet())
    ).rejects.toThrow('Betting is closed for this match');
  });

  // --- Min/max bet validation ---

  it('rejects bet below minimum (5% of balance)', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000 };
    await expect(
      placeBet('p5', validBet({ amount: 100 })) // 1% < 5% min (500)
    ).rejects.toThrow('Minimum bet is 500 coins');
  });

  it('rejects bet above maximum (50% of balance)', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000 };
    await expect(
      placeBet('p5', validBet({ amount: 6000 })) // 60% > 50% max (5000)
    ).rejects.toThrow('Maximum bet is 5000 coins');
  });

  it('rejects non-integer bet amounts', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000 };
    await expect(
      placeBet('p5', validBet({ amount: 500.5 }))
    ).rejects.toThrow('Bet amount must be a whole number');
  });

  // --- Self-bet checks ---

  it('rejects bet on own match', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000 };
    await expect(
      placeBet('p1', validBet()) // p1 is on tA, m1 has tA
    ).rejects.toThrow('You cannot bet on your own match');
  });

  it('rejects pre-tournament champion bet on own team', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000 };
    await expect(
      placeBet('p1', validBet({ type: 'pre_tournament', category: 'champion', matchId: null, selection: 'tA', amount: 500 }))
    ).rejects.toThrow('You cannot bet on your own team to win the tournament');
  });

  it('rejects pre-tournament group_winner bet on own team', async () => {
    firebaseStore['betting/balances/p2'] = { balance: 10000 };
    await expect(
      placeBet('p2', validBet({ type: 'pre_tournament', category: 'group_winner', matchId: null, selection: 'tA', amount: 500 }))
    ).rejects.toThrow('You cannot bet on your own team for group winner');
  });

  it('rejects pre-tournament top_scorer bet on self', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000 };
    await expect(
      placeBet('p1', validBet({ type: 'pre_tournament', category: 'top_scorer', matchId: null, selection: 'p1', amount: 500 }))
    ).rejects.toThrow('You cannot bet on yourself for top scorer');
  });

  it('allows pre-tournament bet on another team', async () => {
    firebaseStore['betting/balances/p1'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    const key = await placeBet('p1', validBet({ type: 'pre_tournament', category: 'champion', matchId: null, selection: 'tB', amount: 500 }));
    expect(key).toBe('bet_1');
  });

  // --- One bet per market ---

  it('rejects duplicate bet on same market', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    await placeBet('p5', validBet());
    // Second bet on same market (m1_match_result)
    firebaseStore['betting/balances/p5'] = { balance: 9500, total_wagered: 500, bets_placed: 1 };
    await expect(
      placeBet('p5', validBet({ selection: 'team2' }))
    ).rejects.toThrow('You already have a pending bet on this market');
  });

  it('allows bets on different markets for same match', async () => {
    firebaseStore['betting/balances/p5'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    await placeBet('p5', validBet());
    firebaseStore['betting/balances/p5'] = { balance: 9500, total_wagered: 500, bets_placed: 1 };
    const key = await placeBet('p5', validBet({ category: 'cup_difference', selection: '2-3' }));
    expect(key).toBe('bet_2');
  });

  it('allows same market on different matches', async () => {
    setupMatch('m2', 'tA', 'tB');
    firebaseStore['betting/balances/p5'] = { balance: 10000, total_wagered: 0, bets_placed: 0 };
    await placeBet('p5', validBet());
    firebaseStore['betting/balances/p5'] = { balance: 9500, total_wagered: 500, bets_placed: 1 };
    const key = await placeBet('p5', validBet({ matchId: 'm2' }));
    expect(key).toBe('bet_2');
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
