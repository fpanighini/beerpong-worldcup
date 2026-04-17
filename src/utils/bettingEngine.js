import { get, set, update, push } from 'firebase/database';
import { beerpongRef } from '../config/firebase';
import { isPlayerOnTeam, getTeamPlayerIds } from './teamUtils';
import { generateMatchOdds, getTeamElo } from './oddsEngine';

const STARTING_BALANCE = 10000;
const MIN_BET_PERCENT = 0.05; // 5%
const MAX_BET_PERCENT = 0.50; // 50%
const ABSOLUTE_MIN_BET = 1;

/**
 * Get min/max bet limits based on current balance.
 */
export function getBetLimits(currentBalance) {
  const minBet = Math.max(ABSOLUTE_MIN_BET, Math.floor(currentBalance * MIN_BET_PERCENT));
  const maxBet = Math.max(ABSOLUTE_MIN_BET, Math.floor(currentBalance * MAX_BET_PERCENT));
  return { minBet, maxBet };
}

/**
 * Initialize betting balances for active participants only.
 */
export async function initializeBalances(playerIds, participants) {
  const activeIds = playerIds.filter((pid) => participants?.[pid] === true);
  if (activeIds.length === 0) throw new Error('No betting participants selected');
  const updates = {};
  for (const pid of activeIds) {
    updates[`betting/balances/${pid}`] = {
      balance: STARTING_BALANCE,
      total_wagered: 0,
      total_won: 0,
      bets_placed: 0,
      bets_won: 0,
    };
  }
  await update(beerpongRef(''), updates);
}

/**
 * Place a bet. Validates balance and lock status.
 */
export async function placeBet(playerId, { type, category, matchId, selection, amount, odds }) {
  // Read current balance
  const balSnap = await get(beerpongRef(`betting/balances/${playerId}`));
  const balance = balSnap.val();
  if (!balance || balance.balance < amount) {
    throw new Error('Insufficient balance');
  }

  // Check lock status
  if (type === 'pre_tournament') {
    const lockSnap = await get(beerpongRef('betting/locked/pre_tournament'));
    if (lockSnap.val()) throw new Error('Pre-tournament betting is closed');
  } else if (matchId) {
    const lockSnap = await get(beerpongRef(`betting/locked/match/${matchId}`));
    if (lockSnap.val()) throw new Error('Betting is closed for this match');
  }

  // Min/max bet validation
  const { minBet, maxBet } = getBetLimits(balance.balance);
  if (amount !== Math.floor(amount)) throw new Error('Bet amount must be a whole number');
  if (amount < minBet) throw new Error(`Minimum bet is ${minBet} coins (5% of balance)`);
  if (amount > maxBet) throw new Error(`Maximum bet is ${maxBet} coins (50% of balance)`);

  // Self-bet check: cannot bet on own matches
  const teamsSnap = await get(beerpongRef('teams'));
  const teamsData = teamsSnap.val() || {};
  const ownTeamId = Object.entries(teamsData).find(
    ([, t]) => isPlayerOnTeam(playerId, t)
  )?.[0];

  if (matchId) {
    const matchSnap = await get(beerpongRef(`matches/${matchId}`));
    const matchData = matchSnap.val();
    if (matchData && ownTeamId && (matchData.team1_id === ownTeamId || matchData.team2_id === ownTeamId)) {
      throw new Error('You cannot bet on your own match');
    }
  }

  if (type === 'pre_tournament') {
    if (category === 'champion' && selection === ownTeamId) {
      throw new Error('You cannot bet on your own team to win the tournament');
    }
    if (category === 'group_winner' && selection === ownTeamId) {
      throw new Error('You cannot bet on your own team for group winner');
    }
    if (category === 'top_scorer' && selection === playerId) {
      throw new Error('You cannot bet on yourself for top scorer');
    }
  }

  // One bet per market per player
  const allBetsSnap = await get(beerpongRef('betting/bets'));
  const allBetsData = allBetsSnap.val() || {};
  const marketKey = matchId ? `${matchId}_${category}` : `pre_${category}`;
  const duplicate = Object.values(allBetsData).find(
    (b) => b.player_id === playerId && b.status === 'pending' && b.market_key === marketKey
  );
  if (duplicate) throw new Error('You already have a pending bet on this market');

  const betData = {
    player_id: playerId,
    type,
    category,
    match_id: matchId || null,
    selection,
    amount,
    odds,
    potential_payout: Math.round(amount * odds * 100) / 100,
    market_key: marketKey,
    status: 'pending',
    placed_at: Date.now(),
  };

  const betKey = push(beerpongRef('betting/bets')).key;

  const updates = {
    [`betting/bets/${betKey}`]: betData,
    [`betting/balances/${playerId}/balance`]: balance.balance - amount,
    [`betting/balances/${playerId}/total_wagered`]: (balance.total_wagered || 0) + amount,
    [`betting/balances/${playerId}/bets_placed`]: (balance.bets_placed || 0) + 1,
  };

  await update(beerpongRef(''), updates);
  return betKey;
}

/**
 * Resolve a single bet.
 */
async function resolveBet(betId, bet, won) {
  const updates = {
    [`betting/bets/${betId}/status`]: won ? 'won' : 'lost',
    [`betting/bets/${betId}/resolved_at`]: Date.now(),
  };

  if (won) {
    const payout = Math.round(bet.amount * bet.odds * 100) / 100;
    updates[`betting/bets/${betId}/payout`] = payout;

    const balSnap = await get(beerpongRef(`betting/balances/${bet.player_id}`));
    const bal = balSnap.val() || { balance: 0, total_won: 0, bets_won: 0 };
    updates[`betting/balances/${bet.player_id}/balance`] = bal.balance + payout;
    updates[`betting/balances/${bet.player_id}/total_won`] = (bal.total_won || 0) + payout;
    updates[`betting/balances/${bet.player_id}/bets_won`] = (bal.bets_won || 0) + 1;
  } else {
    updates[`betting/bets/${betId}/payout`] = 0;
  }

  await update(beerpongRef(''), updates);
}

/**
 * Resolve all bets for a finished match.
 */
export async function resolveMatchBets(matchId, match, teams, players) {
  const betsSnap = await get(beerpongRef('betting/bets'));
  const allBets = betsSnap.val() || {};

  const s1 = match.score?.team1 || 0;
  const s2 = match.score?.team2 || 0;
  const diff = Math.abs(s1 - s2);
  const winnerScore = Math.max(s1, s2);

  // Find top scorer of this match
  const playerStats = match.player_stats || {};
  let topScorerPid = null;
  let topScorerCups = 0;
  for (const [pid, stats] of Object.entries(playerStats)) {
    if ((stats.cups_scored || 0) > topScorerCups) {
      topScorerCups = stats.cups_scored;
      topScorerPid = pid;
    }
  }

  // Check if any player scored 4+
  const anyFourPlus = Object.values(playerStats).some((s) => (s.cups_scored || 0) >= 4);

  for (const [betId, bet] of Object.entries(allBets)) {
    if (bet.status !== 'pending' || bet.match_id !== matchId) continue;

    let won = false;

    switch (bet.category) {
      case 'match_result':
        if (bet.selection === 'team1' && match.winner_id === match.team1_id) won = true;
        else if (bet.selection === 'team2' && match.winner_id === match.team2_id) won = true;
        else if (bet.selection === 'draw' && !match.winner_id) won = true;
        break;

      case 'exact_score':
        won = bet.selection === `${s1}-${s2}`;
        break;

      case 'top_match_scorer':
        won = bet.selection === topScorerPid;
        break;

      case 'four_plus_cups':
        won = (bet.selection === 'yes' && anyFourPlus) || (bet.selection === 'no' && !anyFourPlus);
        break;

      case 'winner_cup_count':
        if (match.winner_id) {
          won = (bet.selection === 'over' && winnerScore >= 4) || (bet.selection === 'under' && winnerScore < 4);
        }
        break;

      case 'cup_difference':
        if (bet.selection === '0-1') won = diff <= 1;
        else if (bet.selection === '2-3') won = diff >= 2 && diff <= 3;
        else if (bet.selection === '4+') won = diff >= 4;
        break;
    }

    await resolveBet(betId, bet, won);
  }
}

/**
 * Resolve pre-tournament bets of a specific type.
 */
export async function resolvePreTournamentBets(category, winnerId) {
  const betsSnap = await get(beerpongRef('betting/bets'));
  const allBets = betsSnap.val() || {};

  for (const [betId, bet] of Object.entries(allBets)) {
    if (bet.status !== 'pending' || bet.type !== 'pre_tournament' || bet.category !== category) continue;
    const won = bet.selection === winnerId;
    await resolveBet(betId, bet, won);
  }
}

/**
 * Lock pre-tournament betting.
 */
export async function lockPreTournament() {
  await set(beerpongRef('betting/locked/pre_tournament'), true);
}

/**
 * Lock betting for a specific match.
 */
export async function lockMatchBetting(matchId) {
  await set(beerpongRef(`betting/locked/match/${matchId}`), true);
}

/**
 * Write computed odds to Firebase.
 */
export async function writeOdds(path, odds) {
  await set(beerpongRef(`betting/odds/${path}`), odds);
}

/**
 * Write Elo ratings to Firebase.
 */
export async function writeEloRatings(eloMap) {
  await set(beerpongRef('elo'), eloMap);
}

/**
 * Generate and write odds for all upcoming matches that have both teams assigned.
 */
export async function generateAllUpcomingOdds(matches, teams, elo) {
  if (!matches || !teams) return;
  const updates = {};
  for (const [matchId, match] of Object.entries(matches)) {
    if (match.status !== 'upcoming') continue;
    const t1 = teams[match.team1_id];
    const t2 = teams[match.team2_id];
    if (!t1 || !t2) continue;
    const t1Pids = getTeamPlayerIds(t1);
    const t2Pids = getTeamPlayerIds(t2);
    const t1Elo = getTeamElo(...t1Pids.map((pid) => elo?.[pid] || 1000));
    const t2Elo = getTeamElo(...t2Pids.map((pid) => elo?.[pid] || 1000));
    const drawsPossible = match.stage === 'group' || match.stage === 'round_robin';
    updates[`betting/odds/match/${matchId}`] = generateMatchOdds(t1Elo, t2Elo, drawsPossible, t1Pids, t2Pids, elo || {});
  }
  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}
