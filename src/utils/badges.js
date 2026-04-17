import { get, update, remove } from 'firebase/database';
import { beerpongRef } from '../config/firebase';
import { getTeamPlayerIds } from './teamUtils';

/**
 * Remove a badge from a player.
 */
export async function removeBadge(playerId, badgeType) {
  await remove(beerpongRef(`badges/${playerId}/${badgeType}`));
}

/**
 * Check and award badges after a match finishes.
 */
export async function checkAndAwardBadges(matchId, match, teams, config) {
  if (!match || match.status !== 'finished') return;

  const updates = {};
  const playerStats = match.player_stats || {};
  const team1 = teams?.[match.team1_id];
  const team2 = teams?.[match.team2_id];
  const s1 = match.score?.team1 || 0;
  const s2 = match.score?.team2 || 0;
  const winnerId = match.winner_id;

  const winningTeam = winnerId === match.team1_id ? team1 : winnerId === match.team2_id ? team2 : null;
  const losingTeam = winnerId === match.team1_id ? team2 : winnerId === match.team2_id ? team1 : null;

  const winningPlayers = winningTeam ? getTeamPlayerIds(winningTeam) : [];
  const losingScore = winnerId === match.team1_id ? s2 : s1;

  // Hat Trick: 3+ cups in a single match
  for (const [playerId, stats] of Object.entries(playerStats)) {
    if ((stats.cups_scored || 0) >= 3) {
      const badgePath = `badges/${playerId}/hat_trick`;
      const snap = await get(beerpongRef(badgePath));
      const existing = snap.val() || { count: 0, matches: [] };
      if (!existing.matches?.includes(matchId)) {
        updates[badgePath] = {
          count: (existing.count || 0) + 1,
          matches: [...(existing.matches || []), matchId],
        };
      }
    }
  }

  // Perfect Game: team scored 6, opponent scored 0
  if (winnerId && losingScore === 0) {
    for (const pid of winningPlayers) {
      const badgePath = `badges/${pid}/perfect_game`;
      const snap = await get(beerpongRef(badgePath));
      const existing = snap.val() || { count: 0, matches: [] };
      if (!existing.matches?.includes(matchId)) {
        updates[badgePath] = {
          count: (existing.count || 0) + 1,
          matches: [...(existing.matches || []), matchId],
        };
      }
    }
  }

  // Clean Sheet: won while opponent scored 0
  if (winnerId && losingScore === 0) {
    for (const pid of winningPlayers) {
      const badgePath = `badges/${pid}/clean_sheet`;
      const snap = await get(beerpongRef(badgePath));
      const existing = snap.val() || { count: 0, matches: [] };
      if (!existing.matches?.includes(matchId)) {
        updates[badgePath] = {
          count: (existing.count || 0) + 1,
          matches: [...(existing.matches || []), matchId],
        };
      }
    }
  }

  // Solo Carry: one player scored all team's cups in a winning match
  if (winnerId && winningTeam) {
    const winScore = winnerId === match.team1_id ? s1 : s2;
    const wPids = getTeamPlayerIds(winningTeam);

    let soloCarrier = null;
    for (const pid of wPids) {
      const cups = playerStats[pid]?.cups_scored || 0;
      if (cups === winScore && wPids.every((other) => other === pid || (playerStats[other]?.cups_scored || 0) === 0)) {
        soloCarrier = pid;
        break;
      }
    }

    if (soloCarrier) {
      const badgePath = `badges/${soloCarrier}/solo_carry`;
      const snap = await get(beerpongRef(badgePath));
      const existing = snap.val() || { count: 0, matches: [] };
      if (!existing.matches?.includes(matchId)) {
        updates[badgePath] = {
          count: (existing.count || 0) + 1,
          matches: [...(existing.matches || []), matchId],
        };
      }
    }
  }

  // Giant Killer: beat the defending champions
  if (winnerId && losingTeam?.is_champion_pair) {
    for (const pid of winningPlayers) {
      const badgePath = `badges/${pid}/giant_killer`;
      const snap = await get(beerpongRef(badgePath));
      const existing = snap.val() || { count: 0, matches: [] };
      if (!existing.matches?.includes(matchId)) {
        updates[badgePath] = {
          count: (existing.count || 0) + 1,
          matches: [...(existing.matches || []), matchId],
        };
      }
    }
  }

  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}

/**
 * Update On Fire streaks after a match.
 */
export async function updateStreaks(match) {
  if (!match || match.status !== 'finished') return;

  const playerStats = match.player_stats || {};
  const allPlayerIds = Object.keys(playerStats);
  const updates = {};

  for (const playerId of allPlayerIds) {
    const cups = playerStats[playerId]?.cups_scored || 0;
    const streakSnap = await get(beerpongRef(`streaks/${playerId}`));
    const streak = streakSnap.val() || { current_on_fire: 0, best_on_fire: 0 };

    if (cups >= 3) {
      const newCurrent = (streak.current_on_fire || 0) + 1;
      const newBest = Math.max(streak.best_on_fire || 0, newCurrent);
      updates[`streaks/${playerId}`] = { current_on_fire: newCurrent, best_on_fire: newBest };
    } else {
      updates[`streaks/${playerId}/current_on_fire`] = 0;
    }
  }

  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}
