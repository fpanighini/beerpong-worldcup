import { describe, it, expect } from 'vitest';
import {
  drawTeams, drawGroups, generateGroupFixtures, generateKnockoutFixtures,
  calculateStandings, areAllGroupMatchesFinished,
  generateRoundRobinFixtures, generateSingleEliminationBracket,
  areAllRoundRobinMatchesFinished, areAllQuarterfinalsFinished,
} from '../tournament';
import { getTeamPlayerIds } from '../teamUtils';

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
    const allPlayerIds = teams.flatMap((t) => getTeamPlayerIds(t));
    expect(new Set(allPlayerIds).size).toBe(16);
    expect(allPlayerIds).toHaveLength(16);
  });

  it('works without champion pair', () => {
    const teams = drawTeams(playerIds, null);
    expect(teams).toHaveLength(8);
    expect(teams.every((t) => !t.is_champion_pair)).toBe(true);
  });

  it('handles 17 players — one team gets 3 players', () => {
    const ids17 = Array.from({ length: 17 }, (_, i) => `p${i + 1}`);
    const teams = drawTeams(ids17, null);
    expect(teams).toHaveLength(8);
    const allPids = teams.flatMap((t) => getTeamPlayerIds(t));
    expect(new Set(allPids).size).toBe(17);
    const tripleTeam = teams.find((t) => t.player3_id);
    expect(tripleTeam).toBeTruthy();
  });

  it('handles 18 players — 9 teams of 2', () => {
    const ids18 = Array.from({ length: 18 }, (_, i) => `p${i + 1}`);
    const teams = drawTeams(ids18, null);
    expect(teams).toHaveLength(9);
    const allPids = teams.flatMap((t) => getTeamPlayerIds(t));
    expect(new Set(allPids).size).toBe(18);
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

describe('generateRoundRobinFixtures', () => {
  it('generates correct number of matches for 4 teams', () => {
    const fixtures = generateRoundRobinFixtures(['t1', 't2', 't3', 't4'], 1);
    expect(fixtures).toHaveLength(6); // 4*(4-1)/2
  });

  it('generates correct number of matches for 8 teams', () => {
    const fixtures = generateRoundRobinFixtures(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], 1);
    expect(fixtures).toHaveLength(28); // 8*(8-1)/2
  });

  it('every pair plays exactly once', () => {
    const teams = ['t1', 't2', 't3', 't4'];
    const fixtures = generateRoundRobinFixtures(teams, 1);
    const pairs = fixtures.map((f) => [f.team1_id, f.team2_id].sort().join('-'));
    expect(new Set(pairs).size).toBe(6);
  });

  it('sets stage to round_robin and group_id to null', () => {
    const fixtures = generateRoundRobinFixtures(['t1', 't2'], 1);
    expect(fixtures[0].stage).toBe('round_robin');
    expect(fixtures[0].group_id).toBeNull();
  });

  it('returns empty for less than 2 teams', () => {
    expect(generateRoundRobinFixtures(['t1'], 1)).toHaveLength(0);
    expect(generateRoundRobinFixtures([], 1)).toHaveLength(0);
  });
});

describe('generateSingleEliminationBracket', () => {
  it('generates 4 matches for 4 teams (semis + 3rd + final)', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2', 't3', 't4'], 1);
    expect(matches).toHaveLength(4);
    expect(matches.filter((m) => m.stage === 'semifinal')).toHaveLength(2);
    expect(matches.filter((m) => m.stage === 'third_place')).toHaveLength(1);
    expect(matches.filter((m) => m.stage === 'final')).toHaveLength(1);
  });

  it('pre-populates team IDs in semis for 4 teams', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2', 't3', 't4'], 1);
    const semis = matches.filter((m) => m.stage === 'semifinal');
    // Semi 1: seed 1 (t1) vs seed 4 (t4)
    expect(semis[0].team1_id).toBe('t1');
    expect(semis[0].team2_id).toBe('t4');
    // Semi 2: seed 2 (t2) vs seed 3 (t3)
    expect(semis[1].team1_id).toBe('t2');
    expect(semis[1].team2_id).toBe('t3');
  });

  it('leaves final and 3rd place team IDs null for 4 teams', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2', 't3', 't4'], 1);
    const final = matches.find((m) => m.stage === 'final');
    const third = matches.find((m) => m.stage === 'third_place');
    expect(final.team1_id).toBeNull();
    expect(third.team1_id).toBeNull();
  });

  it('generates 8 matches for 8 teams (QFs + semis + 3rd + final)', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    const matches = generateSingleEliminationBracket(teams, 1);
    expect(matches).toHaveLength(8);
    expect(matches.filter((m) => m.stage === 'quarterfinal')).toHaveLength(4);
    expect(matches.filter((m) => m.stage === 'semifinal')).toHaveLength(2);
    expect(matches.filter((m) => m.stage === 'third_place')).toHaveLength(1);
    expect(matches.filter((m) => m.stage === 'final')).toHaveLength(1);
  });

  it('applies standard bracket seeding for 8 teams', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    const matches = generateSingleEliminationBracket(teams, 1);
    const qfs = matches.filter((m) => m.stage === 'quarterfinal').sort((a, b) => a.order - b.order);
    // QF1: 1v8, QF2: 4v5, QF3: 2v7, QF4: 3v6
    expect(qfs[0].team1_id).toBe('t1');
    expect(qfs[0].team2_id).toBe('t8');
    expect(qfs[1].team1_id).toBe('t4');
    expect(qfs[1].team2_id).toBe('t5');
    expect(qfs[2].team1_id).toBe('t2');
    expect(qfs[2].team2_id).toBe('t7');
    expect(qfs[3].team1_id).toBe('t3');
    expect(qfs[3].team2_id).toBe('t6');
  });

  it('leaves semi team IDs null for 8 teams (populated after QFs)', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    const matches = generateSingleEliminationBracket(teams, 1);
    const semis = matches.filter((m) => m.stage === 'semifinal');
    expect(semis[0].team1_id).toBeNull();
    expect(semis[1].team1_id).toBeNull();
  });

  it('handles 2 teams with bye matches auto-resolved', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2'], 1);
    expect(matches).toHaveLength(4);
    const semis = matches.filter((m) => m.stage === 'semifinal');
    // Semi 1: t1 vs null (bye) → auto-resolved, t1 wins
    expect(semis[0].team1_id).toBe('t1');
    expect(semis[0].team2_id).toBeNull();
    expect(semis[0].status).toBe('finished');
    expect(semis[0].winner_id).toBe('t1');
    // Semi 2: t2 vs null (bye) → auto-resolved, t2 wins
    expect(semis[1].team1_id).toBe('t2');
    expect(semis[1].team2_id).toBeNull();
    expect(semis[1].status).toBe('finished');
    expect(semis[1].winner_id).toBe('t2');
  });

  it('handles 3 teams with one bye match', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2', 't3'], 1);
    const semis = matches.filter((m) => m.stage === 'semifinal');
    // Semi 1: t1 vs null → bye, auto-resolved
    expect(semis[0].status).toBe('finished');
    expect(semis[0].winner_id).toBe('t1');
    // Semi 2: t2 vs t3 → normal match
    expect(semis[1].status).toBe('upcoming');
    expect(semis[1].winner_id).toBeNull();
  });

  it('returns empty for less than 2 teams', () => {
    expect(generateSingleEliminationBracket(['t1'], 1)).toHaveLength(0);
    expect(generateSingleEliminationBracket([], 1)).toHaveLength(0);
  });

  it('assigns sequential order numbers', () => {
    const matches = generateSingleEliminationBracket(['t1', 't2', 't3', 't4'], 5);
    expect(matches[0].order).toBe(5);
    expect(matches[1].order).toBe(6);
    expect(matches[2].order).toBe(7);
    expect(matches[3].order).toBe(8);
  });
});

describe('areAllRoundRobinMatchesFinished', () => {
  it('returns true when all round_robin matches finished', () => {
    expect(areAllRoundRobinMatchesFinished({
      m1: { stage: 'round_robin', status: 'finished' },
      m2: { stage: 'round_robin', status: 'finished' },
    })).toBe(true);
  });

  it('returns false when one is pending', () => {
    expect(areAllRoundRobinMatchesFinished({
      m1: { stage: 'round_robin', status: 'finished' },
      m2: { stage: 'round_robin', status: 'upcoming' },
    })).toBe(false);
  });

  it('returns false when no round_robin matches', () => {
    expect(areAllRoundRobinMatchesFinished({})).toBe(false);
  });
});

describe('areAllQuarterfinalsFinished', () => {
  it('returns true when all quarterfinals finished', () => {
    expect(areAllQuarterfinalsFinished({
      m1: { stage: 'quarterfinal', status: 'finished' },
      m2: { stage: 'quarterfinal', status: 'finished' },
      m3: { stage: 'quarterfinal', status: 'finished' },
      m4: { stage: 'quarterfinal', status: 'finished' },
    })).toBe(true);
  });

  it('returns false when one is pending', () => {
    expect(areAllQuarterfinalsFinished({
      m1: { stage: 'quarterfinal', status: 'finished' },
      m2: { stage: 'quarterfinal', status: 'upcoming' },
    })).toBe(false);
  });

  it('returns false when no quarterfinals exist', () => {
    expect(areAllQuarterfinalsFinished({})).toBe(false);
  });
});
