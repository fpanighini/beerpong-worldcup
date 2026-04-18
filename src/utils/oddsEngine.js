/**
 * Odds Engine — Pure math functions for Elo ratings and odds calculation.
 * No Firebase imports. All functions take data as arguments.
 */

import { getTeamPlayerIds } from './teamUtils';

const K_FACTOR = 48;
const DRAW_PROBABILITY = 0.15;
const OVERROUND = 1.05;
// Smaller divisor = Elo differences have more impact on odds (standard chess uses 400)
const ODDS_ELO_DIVISOR = 200;

// ---- Elo Core ----

export function getExpectedScore(eloA, eloB) {
  return 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
}

export function getTeamElo(...playerElos) {
  if (playerElos.length === 0) return 1000;
  return playerElos.reduce((sum, e) => sum + e, 0) / playerElos.length;
}

export function updateElo(currentElo, expected, actual, cupDiff = 0) {
  const marginMultiplier = 1 + Math.abs(cupDiff) * 0.1;
  return Math.round(currentElo + K_FACTOR * marginMultiplier * (actual - expected));
}

/**
 * Update Elo ratings for all players after a match.
 * @returns Updated elo object
 */
export function updateEloAfterMatch(elo, match, teams) {
  const newElo = { ...elo };
  const team1 = teams[match.team1_id];
  const team2 = teams[match.team2_id];
  if (!team1 || !team2) return newElo;

  const t1Pids = getTeamPlayerIds(team1);
  const t2Pids = getTeamPlayerIds(team2);

  const team1Elo = getTeamElo(...t1Pids.map((pid) => newElo[pid] || 1000));
  const team2Elo = getTeamElo(...t2Pids.map((pid) => newElo[pid] || 1000));

  const expected1 = getExpectedScore(team1Elo, team2Elo);
  const expected2 = 1 - expected1;

  const s1 = match.score?.team1 || 0;
  const s2 = match.score?.team2 || 0;
  const cupDiff = s1 - s2;

  let actual1, actual2;
  if (match.winner_id === match.team1_id) { actual1 = 1; actual2 = 0; }
  else if (match.winner_id === match.team2_id) { actual1 = 0; actual2 = 1; }
  else { actual1 = 0.5; actual2 = 0.5; }

  // Update each player's Elo
  for (const pid of t1Pids) {
    newElo[pid] = updateElo(newElo[pid] || 1000, expected1, actual1, cupDiff);
  }
  for (const pid of t2Pids) {
    newElo[pid] = updateElo(newElo[pid] || 1000, expected2, actual2, -cupDiff);
  }

  return newElo;
}

// ---- Odds Calculation Helpers ----

function toDecimalOdds(probability) {
  if (probability <= 0) return 99.0;
  return Math.round((1 / (probability * OVERROUND)) * 100) / 100;
}

// Simplified Poisson PMF
function poissonPmf(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let result = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) {
    result *= lambda / i;
  }
  return result;
}

// ---- Match Odds Generation ----

/**
 * Generate odds for all 6 pre-match markets.
 */
export function generateMatchOdds(team1Elo, team2Elo, isGroupStage = true, team1Players = [], team2Players = [], playerElo = {}) {
  // Use amplified Elo diff for odds so small rating gaps produce meaningful odds
  const pA = 1 / (1 + Math.pow(10, (team2Elo - team1Elo) / ODDS_ELO_DIVISOR));
  const pB = 1 - pA;

  // Adjust for draw probability (group stage only)
  const drawProb = isGroupStage ? DRAW_PROBABILITY : 0;
  const pAdjA = pA * (1 - drawProb);
  const pAdjB = pB * (1 - drawProb);

  // 1. Match result
  const matchResult = {
    team1: toDecimalOdds(pAdjA),
    team2: toDecimalOdds(pAdjB),
  };
  if (isGroupStage) {
    matchResult.draw = toDecimalOdds(drawProb);
  }

  // 2. Score distribution (Poisson-like for 0-6 cups)
  const lambda1 = 6 * pAdjA / (pAdjA + pAdjB); // expected cups for team1's offense
  const lambda2 = 6 * pAdjB / (pAdjA + pAdjB);
  // In beer pong, offensive cups = opponent's cups sunk
  // team1 score = cups team1 sinks on team2's side ≈ lambda1
  // team2 score = cups team2 sinks on team1's side ≈ lambda2

  const scoreDist = {};
  for (let i = 0; i <= 6; i++) {
    for (let j = 0; j <= 6; j++) {
      const p = poissonPmf(i, lambda1) * poissonPmf(j, lambda2);
      if (p > 0.005) { // Only include scores with >0.5% probability
        scoreDist[`${i}-${j}`] = p;
      }
    }
  }

  // Normalize
  const totalProb = Object.values(scoreDist).reduce((a, b) => a + b, 0);
  const exactScores = {};
  for (const [score, p] of Object.entries(scoreDist)) {
    exactScores[score] = toDecimalOdds(p / totalProb);
  }

  // 3. Top match scorer
  const allPlayers = [...team1Players, ...team2Players];
  const topMatchScorer = {};
  const totalPlayerElo = allPlayers.reduce((sum, pid) => sum + (playerElo[pid] || 1000), 0);
  for (const pid of allPlayers) {
    const pPlayer = (playerElo[pid] || 1000) / totalPlayerElo;
    topMatchScorer[pid] = toDecimalOdds(pPlayer);
  }

  // 4. Four plus cups (any player scores 4+)
  // Approximate: probability fairly low in a 6-cup game
  const pFourPlus = Math.min(0.35, (Math.max(lambda1, lambda2) / 6) * 0.5);
  const fourPlusCups = {
    yes: toDecimalOdds(pFourPlus),
    no: toDecimalOdds(1 - pFourPlus),
  };

  // 5. Winner cup count over/under (line = 3.5)
  let pOver = 0;
  for (const [score, p] of Object.entries(scoreDist)) {
    const [s1, s2] = score.split('-').map(Number);
    const winnerScore = Math.max(s1, s2);
    if (winnerScore >= 4) pOver += p / totalProb;
  }
  const winnerCupCount = {
    line: 3.5,
    over: toDecimalOdds(pOver || 0.5),
    under: toDecimalOdds((1 - pOver) || 0.5),
  };

  // 6. Cup difference brackets
  const diffDist = { '0-1': 0, '2-3': 0, '4+': 0 };
  for (const [score, p] of Object.entries(scoreDist)) {
    const [s1, s2] = score.split('-').map(Number);
    const diff = Math.abs(s1 - s2);
    if (diff <= 1) diffDist['0-1'] += p / totalProb;
    else if (diff <= 3) diffDist['2-3'] += p / totalProb;
    else diffDist['4+'] += p / totalProb;
  }
  const cupDifference = {};
  for (const [bracket, p] of Object.entries(diffDist)) {
    cupDifference[bracket] = toDecimalOdds(p || 0.33);
  }

  return {
    match_result: matchResult,
    exact_scores: exactScores,
    top_match_scorer: topMatchScorer,
    four_plus_cups: fourPlusCups,
    winner_cup_count: winnerCupCount,
    cup_difference: cupDifference,
  };
}

/**
 * Generate pre-tournament odds (champion, top scorer, group winners).
 */
export function generatePreTournamentOdds(playerElo, teams, groups) {
  const teamEntries = Object.entries(teams || {});

  // Champion odds: proportional to team Elo squared
  const champion = {};
  const teamElos = {};
  for (const [tid, team] of teamEntries) {
    const te = getTeamElo(...getTeamPlayerIds(team).map((pid) => playerElo[pid] || 1000));
    teamElos[tid] = te;
  }
  const totalEloSq = Object.values(teamElos).reduce((s, e) => s + e * e, 0);
  for (const [tid, te] of Object.entries(teamElos)) {
    champion[tid] = toDecimalOdds((te * te) / totalEloSq);
  }

  // Top scorer: proportional to individual Elo^1.5
  const topScorer = {};
  const playerEntries = Object.entries(playerElo);
  const totalPElo = playerEntries.reduce((s, [, e]) => s + Math.pow(e, 1.5), 0);
  for (const [pid, e] of playerEntries) {
    topScorer[pid] = toDecimalOdds(Math.pow(e, 1.5) / totalPElo);
  }

  // Group winners: within each group, proportional to team Elo
  const groupWinner = {};
  for (const [groupId, group] of Object.entries(groups || {})) {
    groupWinner[groupId] = {};
    const groupTeamIds = group.team_ids || [];
    const groupTotal = groupTeamIds.reduce((s, tid) => s + (teamElos[tid] || 1000), 0);
    for (const tid of groupTeamIds) {
      groupWinner[groupId][tid] = toDecimalOdds((teamElos[tid] || 1000) / groupTotal);
    }
  }

  return { champion, top_scorer: topScorer, group_winner: groupWinner };
}
