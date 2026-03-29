import { describe, it, expect } from 'vitest';
import {
  getExpectedScore, getTeamElo, updateElo, updateEloAfterMatch,
  generateMatchOdds, generatePreTournamentOdds,
} from '../oddsEngine';

describe('getExpectedScore', () => {
  it('returns 0.5 for equal Elo', () => {
    expect(getExpectedScore(1000, 1000)).toBeCloseTo(0.5, 5);
  });

  it('returns ~0.76 for 1200 vs 1000', () => {
    const score = getExpectedScore(1200, 1000);
    expect(score).toBeGreaterThan(0.74);
    expect(score).toBeLessThan(0.78);
  });

  it('higher Elo has higher expected score', () => {
    expect(getExpectedScore(1200, 1000)).toBeGreaterThan(getExpectedScore(1000, 1200));
  });

  it('probabilities sum to 1', () => {
    const pA = getExpectedScore(1100, 900);
    const pB = getExpectedScore(900, 1100);
    expect(pA + pB).toBeCloseTo(1.0, 5);
  });
});

describe('getTeamElo', () => {
  it('returns average of two players', () => {
    expect(getTeamElo(1000, 1200)).toBe(1100);
  });

  it('handles equal Elo', () => {
    expect(getTeamElo(1000, 1000)).toBe(1000);
  });
});

describe('updateElo', () => {
  it('increases Elo on win', () => {
    const newElo = updateElo(1000, 0.5, 1, 0);
    expect(newElo).toBeGreaterThan(1000);
  });

  it('decreases Elo on loss', () => {
    const newElo = updateElo(1000, 0.5, 0, 0);
    expect(newElo).toBeLessThan(1000);
  });

  it('small change on draw with equal expected', () => {
    const newElo = updateElo(1000, 0.5, 0.5, 0);
    expect(newElo).toBe(1000);
  });

  it('margin multiplier increases change', () => {
    const withMargin = updateElo(1000, 0.5, 1, 4);
    const withoutMargin = updateElo(1000, 0.5, 1, 0);
    expect(Math.abs(withMargin - 1000)).toBeGreaterThan(Math.abs(withoutMargin - 1000));
  });
});

describe('updateEloAfterMatch', () => {
  const teams = {
    team1: { player1_id: 'p1', player2_id: 'p2' },
    team2: { player1_id: 'p3', player2_id: 'p4' },
  };
  const elo = { p1: 1000, p2: 1000, p3: 1000, p4: 1000 };

  it('winners gain Elo, losers lose Elo', () => {
    const match = {
      team1_id: 'team1', team2_id: 'team2',
      winner_id: 'team1', score: { team1: 6, team2: 3 },
    };
    const newElo = updateEloAfterMatch(elo, match, teams);
    expect(newElo.p1).toBeGreaterThan(1000);
    expect(newElo.p2).toBeGreaterThan(1000);
    expect(newElo.p3).toBeLessThan(1000);
    expect(newElo.p4).toBeLessThan(1000);
  });

  it('draw keeps Elo equal when starting equal', () => {
    const match = {
      team1_id: 'team1', team2_id: 'team2',
      winner_id: null, score: { team1: 3, team2: 3 },
    };
    const newElo = updateEloAfterMatch(elo, match, teams);
    expect(newElo.p1).toBe(1000);
    expect(newElo.p3).toBe(1000);
  });
});

describe('generateMatchOdds', () => {
  it('returns all 6 markets', () => {
    const odds = generateMatchOdds(1000, 1000, true, ['p1', 'p2'], ['p3', 'p4'], { p1: 1000, p2: 1000, p3: 1000, p4: 1000 });
    expect(odds.match_result).toBeDefined();
    expect(odds.exact_scores).toBeDefined();
    expect(odds.top_match_scorer).toBeDefined();
    expect(odds.four_plus_cups).toBeDefined();
    expect(odds.winner_cup_count).toBeDefined();
    expect(odds.cup_difference).toBeDefined();
  });

  it('equal teams have similar odds', () => {
    const odds = generateMatchOdds(1000, 1000, true);
    expect(Math.abs(odds.match_result.team1 - odds.match_result.team2)).toBeLessThan(0.5);
  });

  it('stronger team has lower odds (more likely)', () => {
    const odds = generateMatchOdds(1200, 800, true);
    expect(odds.match_result.team1).toBeLessThan(odds.match_result.team2);
  });

  it('knockout has no draw odds', () => {
    const odds = generateMatchOdds(1000, 1000, false);
    expect(odds.match_result.draw).toBeUndefined();
  });

  it('group stage has draw odds', () => {
    const odds = generateMatchOdds(1000, 1000, true);
    expect(odds.match_result.draw).toBeDefined();
    expect(odds.match_result.draw).toBeGreaterThan(1);
  });
});

describe('generatePreTournamentOdds', () => {
  const elo = { p1: 1200, p2: 1100, p3: 1000, p4: 900 };
  const teams = {
    t1: { player1_id: 'p1', player2_id: 'p2' },
    t2: { player1_id: 'p3', player2_id: 'p4' },
  };
  const groups = { groupA: { team_ids: ['t1', 't2'] } };

  it('returns champion, top_scorer, and group_winner odds', () => {
    const odds = generatePreTournamentOdds(elo, teams, groups);
    expect(odds.champion).toBeDefined();
    expect(odds.top_scorer).toBeDefined();
    expect(odds.group_winner).toBeDefined();
  });

  it('stronger team has lower champion odds', () => {
    const odds = generatePreTournamentOdds(elo, teams, groups);
    expect(odds.champion.t1).toBeLessThan(odds.champion.t2);
  });

  it('stronger player has lower top scorer odds', () => {
    const odds = generatePreTournamentOdds(elo, teams, groups);
    expect(odds.top_scorer.p1).toBeLessThan(odds.top_scorer.p4);
  });
});
