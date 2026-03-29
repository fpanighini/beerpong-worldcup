import { useState } from 'react';
import { useFirebaseValue } from '../hooks/useFirebase';
import MatchCard from '../components/match/MatchCard';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const STAGES = [
  { key: 'all', label: 'All' },
  { key: 'group', label: 'Group Stage' },
  { key: 'knockout', label: 'Knockout' },
];

export default function Matches() {
  const { value: matches, loading } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const [filter, setFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('');

  if (loading) return <LoadingSpinner />;

  const matchList = matches ? Object.entries(matches) : [];

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid];
    if (!t) return '?';
    return t.name || (getPlayerName(t.player1_id) + ' & ' + getPlayerName(t.player2_id));
  };

  const teamList = teams ? Object.entries(teams) : [];

  let filtered = filter === 'all' ? matchList
    : filter === 'knockout' ? matchList.filter(([, m]) => m.stage !== 'group')
    : matchList.filter(([, m]) => m.stage === filter);

  if (teamFilter) {
    filtered = filtered.filter(([, m]) => m.team1_id === teamFilter || m.team2_id === teamFilter);
  }
  const sorted = [...filtered].sort((a, b) => {
    // Live matches first, then by order
    if (a[1].status === 'live' && b[1].status !== 'live') return -1;
    if (b[1].status === 'live' && a[1].status !== 'live') return 1;
    return (a[1].order || 0) - (b[1].order || 0);
  });

  // Group by stage for display
  const byStage = {};
  for (const [id, match] of sorted) {
    const stageKey = match.stage === 'group'
      ? `Group ${match.group_id === 'groupA' ? 'A' : 'B'}`
      : match.stage.replace('_', ' ');
    if (!byStage[stageKey]) byStage[stageKey] = [];
    byStage[stageKey].push([id, match]);
  }

  return (
    <div className="page-matches">
      <h2 className="page-title">MATCHES</h2>

      <div className="stage-filters">
        {STAGES.map((s) => (
          <button
            key={s.key}
            className={`tab-btn ${filter === s.key ? 'active' : ''}`}
            onClick={() => setFilter(s.key)}
          >
            {s.label}
          </button>
        ))}
        {teamList.length > 0 ? (
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            style={{ background: 'var(--bg-tertiary)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 'var(--radius)', padding: '8px 12px', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1 }}
          >
            <option value="">All Teams</option>
            {teamList.map(([tid]) => (
              <option key={tid} value={tid}>{getTeamLabel(tid)}</option>
            ))}
          </select>
        ) : null}
      </div>

      {matchList.length === 0 ? (
        <p className="empty-state">No matches scheduled yet.</p>
      ) : (
        <div className="matches-list">
          {Object.entries(byStage).map(([stage, stageMatches]) => (
            <div key={stage}>
              <div className="matches-stage-header">{stage}</div>
              {stageMatches.map(([id, match]) => (
                <MatchCard key={id} matchId={id} match={match} teams={teams} players={players} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
