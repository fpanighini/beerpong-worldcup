import { set } from 'firebase/database';
import { beerpongRef } from '../config/firebase';

/**
 * Calculate and write all awards at end of tournament.
 */
export async function calculateAwards(matches, players, teams, bettingBalances) {
  const matchList = Object.entries(matches || {});
  const playerList = Object.entries(players || {});
  const teamList = Object.entries(teams || {});

  // ---- Individual Awards ----

  // Golden Boot: most total cups scored
  const playerCups = {};
  for (const [, match] of matchList) {
    if (match.status !== 'finished') continue;
    for (const [pid, stats] of Object.entries(match.player_stats || {})) {
      playerCups[pid] = (playerCups[pid] || 0) + (stats.cups_scored || 0);
    }
  }
  const goldenBoot = Object.entries(playerCups).sort((a, b) => b[1] - a[1])[0];

  // Best Bettor: highest coin balance
  const bestBettor = Object.entries(bettingBalances || {}).sort((a, b) => (b[1]?.balance || 0) - (a[1]?.balance || 0))[0];

  // Clutch Player: most cups in knockout stage
  const knockoutCups = {};
  for (const [, match] of matchList) {
    if (match.status !== 'finished' || match.stage === 'group') continue;
    for (const [pid, stats] of Object.entries(match.player_stats || {})) {
      knockoutCups[pid] = (knockoutCups[pid] || 0) + (stats.cups_scored || 0);
    }
  }
  const clutchPlayer = Object.entries(knockoutCups).sort((a, b) => b[1] - a[1])[0];

  // MVP: from finalists. Formula: (total_cups * 0.4) + (cups_in_final * 0.4) + (win_bonus * 0.2)
  const finalMatch = matchList.find(([, m]) => m.stage === 'final' && m.status === 'finished');
  let mvp = null;
  if (finalMatch) {
    const [, final] = finalMatch;
    const finalistTeam1 = teams[final.team1_id];
    const finalistTeam2 = teams[final.team2_id];
    const finalistIds = [
      ...(finalistTeam1 ? [finalistTeam1.player1_id, finalistTeam1.player2_id] : []),
      ...(finalistTeam2 ? [finalistTeam2.player1_id, finalistTeam2.player2_id] : []),
    ];

    let bestScore = -1;
    for (const pid of finalistIds) {
      const totalCups = playerCups[pid] || 0;
      const finalCups = final.player_stats?.[pid]?.cups_scored || 0;
      const isWinner = final.winner_id && (
        (final.winner_id === final.team1_id && (finalistTeam1?.player1_id === pid || finalistTeam1?.player2_id === pid)) ||
        (final.winner_id === final.team2_id && (finalistTeam2?.player1_id === pid || finalistTeam2?.player2_id === pid))
      );
      const score = (totalCups * 0.4) + (finalCups * 0.4) + ((isWinner ? 1 : 0) * 0.2);
      if (score > bestScore) {
        bestScore = score;
        mvp = { player_id: pid, score };
      }
    }
  }

  // ---- Team Awards ----

  // Champions: won the final
  const champions = finalMatch ? { team_id: finalMatch[1].winner_id } : null;

  // The Wall: fewest cups conceded
  const teamConceded = {};
  const teamScored = {};
  for (const [, match] of matchList) {
    if (match.status !== 'finished') continue;
    const s1 = match.score?.team1 || 0;
    const s2 = match.score?.team2 || 0;
    teamConceded[match.team1_id] = (teamConceded[match.team1_id] || 0) + s2;
    teamConceded[match.team2_id] = (teamConceded[match.team2_id] || 0) + s1;
    teamScored[match.team1_id] = (teamScored[match.team1_id] || 0) + s1;
    teamScored[match.team2_id] = (teamScored[match.team2_id] || 0) + s2;
  }
  const theWall = Object.entries(teamConceded).sort((a, b) => a[1] - b[1])[0];
  const topScoringTeam = Object.entries(teamScored).sort((a, b) => b[1] - a[1])[0];

  // The Underdog: team that won with biggest odds against (placeholder — needs odds data)
  // For now, skip or use biggest cup difference upset
  const underdog = null;

  const awards = {
    golden_boot: goldenBoot ? { player_id: goldenBoot[0], cups_scored: goldenBoot[1] } : null,
    best_bettor: bestBettor ? { player_id: bestBettor[0], final_balance: bestBettor[1]?.balance } : null,
    clutch_player: clutchPlayer ? { player_id: clutchPlayer[0], knockout_cups: clutchPlayer[1] } : null,
    mvp: mvp || null,
    champions: champions || null,
    the_wall: theWall ? { team_id: theWall[0], cups_conceded: theWall[1] } : null,
    top_scoring_team: topScoringTeam ? { team_id: topScoringTeam[0], cups_scored: topScoringTeam[1] } : null,
    the_underdog: underdog,
  };

  await set(beerpongRef('awards'), awards);
  return awards;
}
