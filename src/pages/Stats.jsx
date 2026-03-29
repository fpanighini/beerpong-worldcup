import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Stats() {
  const { value: matches, loading } = useFirebaseValue('matches');
  const { value: players } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');
  const { value: awards } = useFirebaseValue('awards');

  if (loading) return <LoadingSpinner />;

  const matchList = Object.entries(matches || {});
  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    return `${getPlayerName(team.player1_id)} & ${getPlayerName(team.player2_id)}`;
  };

  // Top scorers
  const playerCups = {};
  const playerMatches = {};
  for (const [, match] of matchList) {
    if (match.status !== 'finished') continue;
    for (const [pid, stats] of Object.entries(match.player_stats || {})) {
      playerCups[pid] = (playerCups[pid] || 0) + (stats.cups_scored || 0);
      playerMatches[pid] = (playerMatches[pid] || 0) + 1;
    }
  }

  const topScorers = Object.entries(playerCups)
    .map(([pid, cups]) => ({ pid, cups, matches: playerMatches[pid] || 0, avg: (cups / (playerMatches[pid] || 1)).toFixed(1) }))
    .sort((a, b) => b.cups - a.cups);

  // Team rankings
  const teamStats = {};
  for (const [, match] of matchList) {
    if (match.status !== 'finished') continue;
    for (const tid of [match.team1_id, match.team2_id]) {
      if (!tid) continue;
      if (!teamStats[tid]) teamStats[tid] = { wins: 0, played: 0, scored: 0 };
      teamStats[tid].played++;
      const isT1 = match.team1_id === tid;
      teamStats[tid].scored += isT1 ? (match.score?.team1 || 0) : (match.score?.team2 || 0);
      if (match.winner_id === tid) teamStats[tid].wins++;
    }
  }

  const teamRankings = Object.entries(teamStats)
    .map(([tid, s]) => ({ tid, ...s }))
    .sort((a, b) => b.wins - a.wins || b.scored - a.scored);

  const AWARD_LABELS = {
    golden_boot: 'Golden Boot',
    best_bettor: 'Best Bettor',
    clutch_player: 'Clutch Player',
    mvp: 'MVP',
    champions: 'Champions',
    the_wall: 'The Wall',
    top_scoring_team: 'Top Scoring Team',
    the_underdog: 'The Underdog',
  };

  return (
    <div className="page-stats">
      <h2 className="page-title">STATISTICS</h2>

      {/* Awards */}
      {awards && (
        <Card style={{ marginBottom: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 18, marginBottom: 16, color: 'var(--gold)' }}>
            Awards
          </h3>
          <div className="admin-table">
            {Object.entries(awards).filter(([, v]) => v).map(([key, award]) => (
              <div key={key} className="admin-table-row">
                <div className="admin-table-info">
                  <span className="admin-table-name" style={{ color: 'var(--gold)' }}>{AWARD_LABELS[key] || key}</span>
                </div>
                <span style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                  {award.player_id ? getPlayerName(award.player_id) : ''}
                  {award.team_id ? getTeamLabel(award.team_id) : ''}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Top Scorers */}
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 18, marginBottom: 16 }}>
          Top Scorers
        </h3>
        {topScorers.length === 0 ? (
          <p className="empty-state">No stats yet.</p>
        ) : (
          <div className="standings-table">
            <div className="standings-header">
              <span className="st-pos">#</span>
              <span className="st-team">Player</span>
              <span className="st-num">Cups</span>
              <span className="st-num">M</span>
              <span className="st-num">Avg</span>
            </div>
            {topScorers.slice(0, 20).map((s, i) => (
              <div key={s.pid} className={`standings-row ${i === 0 ? 'standings-qualifying' : ''}`}>
                <span className="st-pos">{i + 1}</span>
                <span className="st-team">
                  <Link to={`/players/${s.pid}`}>{getPlayerName(s.pid)}</Link>
                </span>
                <span className="st-num" style={{ color: 'var(--gold)' }}>{s.cups}</span>
                <span className="st-num">{s.matches}</span>
                <span className="st-num">{s.avg}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Team Rankings */}
      <Card>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 18, marginBottom: 16 }}>
          Team Rankings
        </h3>
        {teamRankings.length === 0 ? (
          <p className="empty-state">No stats yet.</p>
        ) : (
          <div className="standings-table">
            <div className="standings-header">
              <span className="st-pos">#</span>
              <span className="st-team">Team</span>
              <span className="st-num">W</span>
              <span className="st-num">P</span>
              <span className="st-num">GF</span>
            </div>
            {teamRankings.map((s, i) => (
              <div key={s.tid} className={`standings-row ${i === 0 ? 'standings-qualifying' : ''}`}>
                <span className="st-pos">{i + 1}</span>
                <span className="st-team">
                  <Link to={`/teams/${s.tid}`}>{getTeamLabel(s.tid)}</Link>
                </span>
                <span className="st-num">{s.wins}</span>
                <span className="st-num">{s.played}</span>
                <span className="st-num">{s.scored}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
