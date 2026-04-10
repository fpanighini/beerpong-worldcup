import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import { exportTournamentData } from '../utils/excelExport';
import Card from '../components/ui/Card';
import PlayerAvatar from '../components/ui/PlayerAvatar';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Stats() {
  const { value: matches, loading } = useFirebaseValue('matches');
  const { value: players } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');
  const { value: awards } = useFirebaseValue('awards');
  const { value: standings } = useFirebaseValue('standings');
  const { value: bettingBalances } = useFirebaseValue('betting/balances');
  const [compare1, setCompare1] = useState('');
  const [compare2, setCompare2] = useState('');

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
    champions: 'Champions',
    golden_boot: 'Golden Boot',
    mvp: 'MVP',
    clutch_player: 'Clutch Player',
    top_scoring_team: 'Top Scoring Team',
    the_wall: 'The Wall',
    best_bettor: 'Best Bettor',
  };

  const AWARD_STAT_LABELS = {
    golden_boot: (a) => a.cups_scored ? a.cups_scored + ' cups scored' : null,
    clutch_player: (a) => a.knockout_cups ? a.knockout_cups + ' knockout round cups' : null,
    the_wall: (a) => a.cups_conceded != null ? a.cups_conceded + ' cups conceded' : null,
    top_scoring_team: (a) => a.cups_scored ? a.cups_scored + ' cups scored' : null,
    best_bettor: (a) => a.final_balance ? a.final_balance.toLocaleString() + ' coins' : null,
    mvp: (a) => a.score ? 'Score: ' + a.score.toFixed(1) : null,
  };

  const AWARD_ORDER = ['champions', 'golden_boot', 'mvp', 'clutch_player', 'top_scoring_team', 'the_wall', 'best_bettor'];

  return (
    <div className="page-stats">
      <h2 className="page-title">STATISTICS</h2>

      <div style={{ marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-primary btn-small" onClick={() => {
          exportTournamentData({ matches, players, teams, standings, awards, bettingBalances });
        }}>
          Export to Excel
        </button>
      </div>

      {/* Player Comparison */}
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>
          Player Comparison
        </h3>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <select value={compare1} onChange={(e) => setCompare1(e.target.value)}
            style={{ background: 'var(--bg-tertiary)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 'var(--radius)', padding: '8px 12px', color: 'var(--text-primary)', fontSize: 14 }}>
            <option value="">Player 1</option>
            {Object.entries(players || {}).map(([pid, p]) => (
              <option key={pid} value={pid}>{p.nickname || p.name}</option>
            ))}
          </select>
          <select value={compare2} onChange={(e) => setCompare2(e.target.value)}
            style={{ background: 'var(--bg-tertiary)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 'var(--radius)', padding: '8px 12px', color: 'var(--text-primary)', fontSize: 14 }}>
            <option value="">Player 2</option>
            {Object.entries(players || {}).map(([pid, p]) => (
              <option key={pid} value={pid}>{p.nickname || p.name}</option>
            ))}
          </select>
        </div>
        {compare1 && compare2 && compare1 !== compare2 ? (() => {
          const getPlayerStats = (pid) => {
            let cups = 0, mt = 0, wins = 0;
            // Find this player's team
            const playerTeamId = Object.entries(teams || {}).find(([, t]) => t.player1_id === pid || t.player2_id === pid)?.[0];
            for (const [, m] of Object.entries(matches || {})) {
              if (m.status !== 'finished') continue;
              if (m.player_stats?.[pid]) {
                cups += m.player_stats[pid].cups_scored || 0;
                mt++;
                if (m.winner_id === playerTeamId) wins++;
              }
            }
            return { cups, matches: mt, avg: mt ? (cups / mt).toFixed(1) : '0.0', wins };
          };
          const s1 = getPlayerStats(compare1);
          const s2 = getPlayerStats(compare2);
          return (
            <div className="standings-table">
              <div className="standings-header">
                <span className="st-team">Stat</span>
                <span className="st-num" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <PlayerAvatar player={players?.[compare1]} size={32} />
                  {getPlayerName(compare1)}
                </span>
                <span className="st-num" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <PlayerAvatar player={players?.[compare2]} size={32} />
                  {getPlayerName(compare2)}
                </span>
              </div>
              <div className="standings-row">
                <span className="st-team">Cups</span>
                <span className={`st-num ${s1.cups >= s2.cups ? 'st-pts' : ''}`}>{s1.cups}</span>
                <span className={`st-num ${s2.cups >= s1.cups ? 'st-pts' : ''}`}>{s2.cups}</span>
              </div>
              <div className="standings-row">
                <span className="st-team">Wins</span>
                <span className={'st-num' + (s1.wins >= s2.wins ? ' st-pts' : '')}>{s1.wins}</span>
                <span className={'st-num' + (s2.wins >= s1.wins ? ' st-pts' : '')}>{s2.wins}</span>
              </div>
              <div className="standings-row">
                <span className="st-team">Matches</span>
                <span className="st-num">{s1.matches}</span>
                <span className="st-num">{s2.matches}</span>
              </div>
              <div className="standings-row">
                <span className="st-team">Avg</span>
                <span className={`st-num ${parseFloat(s1.avg) >= parseFloat(s2.avg) ? 'st-pts' : ''}`}>{s1.avg}</span>
                <span className={`st-num ${parseFloat(s2.avg) >= parseFloat(s1.avg) ? 'st-pts' : ''}`}>{s2.avg}</span>
              </div>
            </div>
          );
        })() : (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Select two players to compare.</p>
        )}
      </Card>

      {/* Awards */}
      {awards && (
        <Card style={{ marginBottom: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 18, marginBottom: 16, color: 'var(--gold)' }}>
            Awards
          </h3>
          <div className="admin-table">
            {AWARD_ORDER.filter((key) => awards[key]).map((key) => {
              const award = awards[key];
              const linkTo = award.player_id ? '/players/' + award.player_id : award.team_id ? '/teams/' + award.team_id : null;
              return (
                <div key={key} className="admin-table-row" style={{ flexWrap: 'wrap' }}>
                  <div className="admin-table-info">
                    <span className="admin-table-name" style={{ color: 'var(--gold)' }}>{AWARD_LABELS[key] || key}</span>
                    {AWARD_STAT_LABELS[key] && AWARD_STAT_LABELS[key](award) ? (
                      <span className="admin-table-detail">{AWARD_STAT_LABELS[key](award)}</span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {award.player_id && <PlayerAvatar player={players?.[award.player_id]} size={32} />}
                    {linkTo ? (
                      <Link to={linkTo} style={{ color: 'var(--text-accent)', fontSize: 14 }}>
                        {award.player_id ? getPlayerName(award.player_id) : ''}
                        {award.team_id ? getTeamLabel(award.team_id) : ''}
                      </Link>
                    ) : (
                      <span style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                        {award.player_id ? getPlayerName(award.player_id) : ''}
                        {award.team_id ? getTeamLabel(award.team_id) : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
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
                <span className="st-team" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PlayerAvatar player={players?.[s.pid]} size={28} />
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
