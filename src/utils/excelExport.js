import * as XLSX from 'xlsx';

/**
 * Export tournament data to a multi-sheet Excel file.
 */
export function exportTournamentData({ matches, players, teams, standings, awards, bettingBalances }) {
  const wb = XLSX.utils.book_new();

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid]; if (!t) return '?';
    return t.name || `${getPlayerName(t.player1_id)} & ${getPlayerName(t.player2_id)}`;
  };

  // Sheet 1: Matches
  const matchRows = Object.entries(matches || {})
    .filter(([, m]) => m.status === 'finished')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0))
    .map(([, m]) => ({
      Stage: m.stage,
      Group: m.group_id || '',
      Round: m.round || '',
      Team1: getTeamLabel(m.team1_id),
      Team2: getTeamLabel(m.team2_id),
      'Score T1': m.score?.team1 || 0,
      'Score T2': m.score?.team2 || 0,
      Winner: m.winner_id ? getTeamLabel(m.winner_id) : 'Draw',
    }));
  if (matchRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(matchRows), 'Matches');
  }

  // Sheet 2: Standings
  const standingsRows = [];
  for (const [groupId, groupStandings] of Object.entries(standings || {})) {
    const sorted = Object.values(groupStandings).sort((a, b) => (b.points || 0) - (a.points || 0));
    for (const s of sorted) {
      standingsRows.push({
        Group: groupId === 'groupA' ? 'A' : 'B',
        Team: getTeamLabel(s.teamId),
        Played: s.played || 0,
        Won: s.won || 0,
        Drawn: s.drawn || 0,
        Lost: s.lost || 0,
        'Cups For': s.cups_for || 0,
        'Cups Against': s.cups_against || 0,
        'Cup Diff': s.cup_diff || 0,
        Points: s.points || 0,
      });
    }
  }
  if (standingsRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(standingsRows), 'Standings');
  }

  // Sheet 3: Player Stats
  const playerCups = {};
  const playerMatches = {};
  for (const [, match] of Object.entries(matches || {})) {
    if (match.status !== 'finished') continue;
    for (const [pid, stats] of Object.entries(match.player_stats || {})) {
      playerCups[pid] = (playerCups[pid] || 0) + (stats.cups_scored || 0);
      playerMatches[pid] = (playerMatches[pid] || 0) + 1;
    }
  }
  const playerRows = Object.entries(players || {}).map(([pid, p]) => ({
    Name: p.name,
    Nickname: p.nickname,
    'Cups Scored': playerCups[pid] || 0,
    Matches: playerMatches[pid] || 0,
    'Cups/Match': playerMatches[pid] ? ((playerCups[pid] || 0) / playerMatches[pid]).toFixed(1) : '0.0',
    Hand: p.dominant_hand || '',
    Height: p.height || '',
    Weight: p.weight || '',
  }));
  playerRows.sort((a, b) => b['Cups Scored'] - a['Cups Scored']);
  if (playerRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(playerRows), 'Player Stats');
  }

  // Sheet 4: Betting Leaderboard
  const bettingRows = Object.entries(bettingBalances || {})
    .sort((a, b) => (b[1].balance || 0) - (a[1].balance || 0))
    .map(([pid, bal], i) => ({
      Rank: i + 1,
      Player: getPlayerName(pid),
      Balance: bal.balance || 0,
      'Total Wagered': bal.total_wagered || 0,
      'Total Won': bal.total_won || 0,
      'Bets Placed': bal.bets_placed || 0,
      'Bets Won': bal.bets_won || 0,
    }));
  if (bettingRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bettingRows), 'Betting');
  }

  // Sheet 5: Awards
  if (awards) {
    const awardLabels = {
      golden_boot: 'Golden Boot', best_bettor: 'Best Bettor', clutch_player: 'Clutch Player',
      mvp: 'MVP', champions: 'Champions', the_wall: 'The Wall',
      top_scoring_team: 'Top Scoring Team', the_underdog: 'The Underdog',
    };
    const awardRows = Object.entries(awards)
      .filter(([, v]) => v)
      .map(([key, award]) => ({
        Award: awardLabels[key] || key,
        Winner: award.player_id ? getPlayerName(award.player_id) : award.team_id ? getTeamLabel(award.team_id) : '',
        Value: award.cups_scored || award.final_balance || award.knockout_cups || award.score || '',
      }));
    if (awardRows.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(awardRows), 'Awards');
    }
  }

  XLSX.writeFile(wb, 'Farnet_Beerpong_WorldCup_2026.xlsx');
}
