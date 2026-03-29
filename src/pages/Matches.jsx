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

  if (loading) return <LoadingSpinner />;

  const matchList = matches ? Object.entries(matches) : [];

  const filtered = filter === 'all' ? matchList
    : filter === 'knockout' ? matchList.filter(([, m]) => m.stage !== 'group')
    : matchList.filter(([, m]) => m.stage === filter);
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
