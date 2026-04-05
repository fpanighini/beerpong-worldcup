import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  serverTimestamp: vi.fn(() => 'SERVER_TIMESTAMP'),
}));

vi.mock('../../config/firebase', () => ({
  beerpongRef: vi.fn((path) => path),
}));

import { startMatch, sinkCup, undoLastCup, endMatch, applyRerack, retroactiveEntry } from '../matchEngine';

describe('startMatch', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('initializes cups, score, and status', async () => {
    await startMatch('m1');
    expect(firebaseStore['matches/m1/status']).toBe('live');
    expect(firebaseStore['matches/m1/score']).toEqual({ team1: 0, team2: 0 });
    expect(firebaseStore['matches/m1/cups/team1']).toBeTruthy();
    expect(firebaseStore['matches/m1/cups/team2']).toBeTruthy();
    // 6 cups each, all unsunk
    const cups = firebaseStore['matches/m1/cups/team1'];
    expect(Object.keys(cups)).toHaveLength(6);
    expect(cups[0].sunk).toBe(false);
  });

  it('sets timer for group stage matches', async () => {
    await startMatch('m1', 20);
    expect(firebaseStore['matches/m1/timer']).toBeTruthy();
    expect(firebaseStore['matches/m1/timer'].duration_ms).toBe(20 * 60 * 1000);
    expect(firebaseStore['matches/m1/timer'].paused).toBe(false);
  });

  it('does not set timer when null', async () => {
    await startMatch('m1', null);
    expect(firebaseStore['matches/m1/timer']).toBeUndefined();
  });

  it('clears previous state', async () => {
    await startMatch('m1');
    expect(firebaseStore['matches/m1/events']).toBeNull();
    expect(firebaseStore['matches/m1/player_stats']).toBeNull();
    expect(firebaseStore['matches/m1/rerack']).toBeNull();
  });
});

describe('sinkCup', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  function setupLiveMatch() {
    const cups = {};
    for (let i = 0; i < 6; i++) {
      cups[i] = { sunk: false, sunk_by: null, sunk_at: null };
    }
    firebaseStore['matches/m1'] = {
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 0, team2: 0 },
      cups: { team1: { ...cups }, team2: { ...cups } },
      events: null,
      player_stats: null,
    };
  }

  it('marks cup as sunk and updates score', async () => {
    setupLiveMatch();
    await sinkCup('m1', 'team1', 0, 'p3');
    // Sinking team1's cup means team2 scores (p3 is on team2)
    expect(firebaseStore['matches/m1/cups/team1/0/sunk']).toBe(true);
    expect(firebaseStore['matches/m1/cups/team1/0/sunk_by']).toBe('p3');
    expect(firebaseStore['matches/m1/score']).toEqual({ team1: 0, team2: 1 });
  });

  it('tracks player stats', async () => {
    setupLiveMatch();
    await sinkCup('m1', 'team1', 0, 'p3');
    expect(firebaseStore['matches/m1/player_stats/p3/cups_scored']).toBe(1);
  });

  it('records event', async () => {
    setupLiveMatch();
    await sinkCup('m1', 'team1', 0, 'p3');
    expect(firebaseStore['matches/m1/events/0']).toBeTruthy();
    expect(firebaseStore['matches/m1/events/0'].type).toBe('cup_sunk');
    expect(firebaseStore['matches/m1/events/0'].player_id).toBe('p3');
  });

  it('returns true when last cup is sunk', async () => {
    setupLiveMatch();
    // Mark 5 cups as already sunk
    for (let i = 0; i < 5; i++) {
      firebaseStore['matches/m1'].cups.team1[i].sunk = true;
    }
    const allSunk = await sinkCup('m1', 'team1', 5, 'p3');
    expect(allSunk).toBe(true);
  });

  it('returns false when cups remain', async () => {
    setupLiveMatch();
    const allSunk = await sinkCup('m1', 'team1', 0, 'p3');
    expect(allSunk).toBe(false);
  });

  it('throws when match not found', async () => {
    await expect(sinkCup('nonexistent', 'team1', 0, 'p1')).rejects.toThrow('Match not found');
  });

  it('assigns scoring to correct side', async () => {
    setupLiveMatch();
    // Sinking team2's cup means team1 scores
    await sinkCup('m1', 'team2', 0, 'p1');
    expect(firebaseStore['matches/m1/score']).toEqual({ team1: 1, team2: 0 });
  });
});

describe('undoLastCup', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('undoes the last cup_sunk event', async () => {
    firebaseStore['matches/m1'] = {
      score: { team1: 0, team2: 1 },
      cups: { team1: { 0: { sunk: true, sunk_by: 'p3' } } },
      events: [{ type: 'cup_sunk', cup_side: 'team1', cup_index: 0, player_id: 'p3', scoring_side: 'team2' }],
      player_stats: { p3: { cups_scored: 1 } },
    };

    await undoLastCup('m1');
    expect(firebaseStore['matches/m1/cups/team1/0/sunk']).toBe(false);
    expect(firebaseStore['matches/m1/cups/team1/0/sunk_by']).toBeNull();
    expect(firebaseStore['matches/m1/score']).toEqual({ team1: 0, team2: 0 });
    expect(firebaseStore['matches/m1/player_stats/p3/cups_scored']).toBe(0);
    expect(firebaseStore['matches/m1/events/0/type']).toBe('cup_unsunk_undo');
  });

  it('does nothing when no events exist', async () => {
    const { update } = await import('firebase/database');
    firebaseStore['matches/m1'] = { events: null, score: { team1: 0, team2: 0 } };
    const callsBefore = update.mock.calls.length;
    await undoLastCup('m1');
    // No update should have been called
    expect(update.mock.calls.length).toBe(callsBefore);
  });

  it('throws when match not found', async () => {
    await expect(undoLastCup('nonexistent')).rejects.toThrow('Match not found');
  });
});

describe('endMatch', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('sets status to finished and determines winner', async () => {
    firebaseStore['matches/m1'] = {
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 4, team2: 2 },
    };
    await endMatch('m1');
    expect(firebaseStore['matches/m1/status']).toBe('finished');
    expect(firebaseStore['matches/m1/winner_id']).toBe('tA');
  });

  it('sets winner_id to null on draw', async () => {
    firebaseStore['matches/m1'] = {
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 3, team2: 3 },
    };
    await endMatch('m1');
    expect(firebaseStore['matches/m1/winner_id']).toBeNull();
  });

  it('team2 wins when they have more cups', async () => {
    firebaseStore['matches/m1'] = {
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 1, team2: 5 },
    };
    await endMatch('m1');
    expect(firebaseStore['matches/m1/winner_id']).toBe('tB');
  });

  it('pauses timer', async () => {
    firebaseStore['matches/m1'] = {
      team1_id: 'tA', team2_id: 'tB',
      score: { team1: 3, team2: 2 },
    };
    await endMatch('m1');
    expect(firebaseStore['matches/m1/timer/paused']).toBe(true);
  });
});

describe('applyRerack', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('stores formation and cupMap', async () => {
    const cups = {};
    for (let i = 0; i < 6; i++) {
      cups[i] = { sunk: i < 2 }; // cups 0,1 sunk, 2-5 unsunk
    }
    firebaseStore['matches/m1/cups/team1'] = cups;

    await applyRerack('m1', 'team1', 'diamond');
    const rerack = firebaseStore['matches/m1/rerack/team1'];
    expect(rerack.formation).toBe('diamond');
    expect(rerack.cupMap).toBeTruthy();
    // 4 unsunk cups (2,3,4,5) mapped to slots 0-3
    expect(Object.values(rerack.cupMap)).toEqual([2, 3, 4, 5]);
  });
});

describe('retroactiveEntry', () => {
  beforeEach(() => {
    firebaseStore = {};
    vi.clearAllMocks();
  });

  it('sets score, winner, and marks as retroactive', async () => {
    firebaseStore['matches/m1'] = { team1_id: 'tA', team2_id: 'tB' };
    await retroactiveEntry('m1', { team1: 5, team2: 3 }, { p1: { cups_scored: 3 } });
    expect(firebaseStore['matches/m1/score']).toEqual({ team1: 5, team2: 3 });
    expect(firebaseStore['matches/m1/winner_id']).toBe('tA');
    expect(firebaseStore['matches/m1/entered_retroactively']).toBe(true);
    expect(firebaseStore['matches/m1/status']).toBe('finished');
  });

  it('handles draw in retroactive entry', async () => {
    firebaseStore['matches/m1'] = { team1_id: 'tA', team2_id: 'tB' };
    await retroactiveEntry('m1', { team1: 3, team2: 3 }, {});
    expect(firebaseStore['matches/m1/winner_id']).toBeNull();
  });
});
