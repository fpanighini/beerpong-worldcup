import { describe, it, expect } from 'vitest';
import {
  drawTeams, drawGroups, generateGroupFixtures, generateKnockoutFixtures,
  calculateStandings, areAllGroupMatchesFinished,
} from '../tournament';

describe('drawTeams', () => {
  const playerIds = Array.from({ length: 16 }, (_, i) => `p${i + 1}`);

  it('creates correct number of teams with 16 players', () => {
    const teams = drawTeams(playerIds, { player1Id: 'p1', player2Id: 'p2' });
    expect(teams).toHaveLength(8);
  });

  it('champion pair is first team', () => {
    const teams = drawTeams(playerIds, { player1Id: 'p1', player2Id: 'p2' });
    expect(teams[0].player1_id).toBe('p1');
    expect(teams[0].player2_id).toBe('p2');
    expect(teams[0].is_champion_pair).toBe(true);
  });

  it('all players used exactly once', () => {
    const teams = drawTeams(playerIds, { player1Id: 'p1', player2Id: 'p2' });
    const allPlayerIds = teams.flatMap((t) => [t.player1_id, t.player2_id]);
    expect(new Set(allPlayerIds).size).toBe(16);
    expect(allPlayerIds).toHaveLength(16);
  });

  it('works without champion pair', () => {
    const teams = drawTeams(playerIds, null);
    expect(teams).toHaveLength(8);
    expect(teams.every((t) => !t.is_champion_pair)).toBe(true);
  });

  it('handles odd number of players', () => {
    const odd = playerIds.slice(0, 15);
    const teams = drawTeams(odd, null);
    expect(teams).toHaveLength(7);
  });
});

describe('drawGroups', () => {
  const teams = [
    { id: 't1', is_champion_pair: true },
    { id: 't2', is_champion_pair: false },
    { id: 't3', is_champion_pair: false },
    { id: 't4', is_champion_pair: false },
    { id: 't5', is_champion_pair: false },
    { id: 't6', is_champion_pair: false },
    { id: 't7', is_champion_pair: false },
    { id: 't8', is_champion_pair: false },
  ];

  it('creates two groups of 4', () => {
    const { groupA, groupB } = drawGroups(teams);
    expect(groupA).toHaveLength(4);
    expect(groupB).toHaveLength(4);
  });

  it('champions seeded to Group A', () => {
    const { groupA } = drawGroups(teams);
    expect(groupA).toContain('t1');
  });

  it('all teams distributed', () => {
    const { groupA, groupB } = drawGroups(teams);
    const all = [...groupA, ...groupB];
    expect(new Set(all).size).toBe(8);
  });
});

describe('generateGroupFixtures', () => {
  it('generates 6 matches for 4 teams (round-robin)', () => {
    const fixtures = generateGroupFixtures(['t1', 't2', 't3', 't4'], 'groupA', 1);
    expect(fixtures).toHaveLength(6);
  });

  it('every pair plays exactly once', () => {
    const fixtures = generateGroupFixtures(['t1', 't2', 't3', 't4'], 'groupA', 1);
    const pairs = fixtures.map((f) => [f.team1_id, f.team2_id].sort().join('-'));
    expect(new Set(pairs).size).toBe(6);
  });

  it('returns 1 match for 2 teams', () => {
    const fixtures = generateGroupFixtures(['t1', 't2'], 'groupA', 1);
    expect(fixtures).toHaveLength(1);
  });

  it('returns empty for less than 2 teams', () => {
    expect(generateGroupFixtures(['t1'], 'groupA', 1)).toHaveLength(0);
    expect(generateGroupFixtures([], 'groupA', 1)).toHaveLength(0);
  });
});

describe('generateKnockoutFixtures', () => {
  it('returns 4 matches', () => {
    const fixtures = generateKnockoutFixtures(1);
    expect(fixtures).toHaveLength(4);
  });

  it('has correct stages', () => {
    const fixtures = generateKnockoutFixtures(1);
    expect(fixtures.filter((f) => f.stage === 'semifinal')).toHaveLength(2);
    expect(fixtures.filter((f) => f.stage === 'third_place')).toHaveLength(1);
    expect(fixtures.filter((f) => f.stage === 'final')).toHaveLength(1);
  });
});

describe('calculateStandings', () => {
  const teamIds = ['t1', 't2', 't3', 't4'];

  it('calculates correct points for wins/draws/losses', () => {
    const matches = [
      { status: 'finished', team1_id: 't1', team2_id: 't2', score: { team1: 6, team2: 3 } },
      { status: 'finished', team1_id: 't3', team2_id: 't4', score: { team1: 4, team2: 4 } },
    ];
    const standings = calculateStandings(matches, teamIds);
    const t1 = standings.find((s) => s.teamId === 't1');
    const t2 = standings.find((s) => s.teamId === 't2');
    const t3 = standings.find((s) => s.teamId === 't3');

    expect(t1.points).toBe(3);
    expect(t1.won).toBe(1);
    expect(t2.points).toBe(0);
    expect(t2.lost).toBe(1);
    expect(t3.points).toBe(1);
    expect(t3.drawn).toBe(1);
  });

  it('sorts by points then cup difference', () => {
    const matches = [
      { status: 'finished', team1_id: 't1', team2_id: 't2', score: { team1: 6, team2: 0 } },
      { status: 'finished', team1_id: 't3', team2_id: 't4', score: { team1: 6, team2: 5 } },
    ];
    const standings = calculateStandings(matches, teamIds);
    expect(standings[0].teamId).toBe('t1'); // 3 pts, +6 GD
    expect(standings[1].teamId).toBe('t3'); // 3 pts, +1 GD
  });

  it('skips non-finished matches', () => {
    const matches = [
      { status: 'upcoming', team1_id: 't1', team2_id: 't2', score: { team1: 6, team2: 0 } },
    ];
    const standings = calculateStandings(matches, teamIds);
    expect(standings.every((s) => s.played === 0)).toBe(true);
  });

  it('returns all teams even with no matches', () => {
    const standings = calculateStandings([], teamIds);
    expect(standings).toHaveLength(4);
    expect(standings.every((s) => s.points === 0)).toBe(true);
  });
});

describe('areAllGroupMatchesFinished', () => {
  it('returns true when all group matches finished', () => {
    const matches = {
      m1: { stage: 'group', status: 'finished' },
      m2: { stage: 'group', status: 'finished' },
      m3: { stage: 'semifinal', status: 'upcoming' },
    };
    expect(areAllGroupMatchesFinished(matches)).toBe(true);
  });

  it('returns false when one group match pending', () => {
    const matches = {
      m1: { stage: 'group', status: 'finished' },
      m2: { stage: 'group', status: 'upcoming' },
    };
    expect(areAllGroupMatchesFinished(matches)).toBe(false);
  });

  it('returns false when no group matches', () => {
    expect(areAllGroupMatchesFinished({})).toBe(false);
    expect(areAllGroupMatchesFinished({ m1: { stage: 'semifinal', status: 'finished' } })).toBe(false);
  });
});
