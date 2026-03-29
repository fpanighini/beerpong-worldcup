import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const styles = {
  container: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0a',
    color: '#fff',
    fontFamily: 'Oswald, sans-serif',
    overflow: 'hidden',
    padding: 40,
    boxSizing: 'border-box',
  },
  label: {
    fontSize: 28,
    textTransform: 'uppercase',
    letterSpacing: 6,
    color: '#888',
    marginBottom: 24,
  },
  title: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 4,
    color: '#d4af37',
    marginBottom: 48,
  },
  card: {
    background: '#151515',
    border: '2px solid #d4af37',
    borderRadius: 16,
    padding: '48px 80px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    minWidth: 700,
  },
  stage: {
    fontSize: 22,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 3,
    marginBottom: 24,
  },
  matchup: {
    display: 'flex',
    alignItems: 'center',
    gap: 48,
    marginBottom: 32,
  },
  teamName: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    minWidth: 280,
    textAlign: 'center',
  },
  vs: {
    fontSize: 36,
    fontWeight: 300,
    color: '#555',
  },
  oddsRow: {
    display: 'flex',
    gap: 40,
    marginTop: 16,
  },
  oddBox: {
    background: '#1a1a1a',
    border: '1px solid #333',
    borderRadius: 8,
    padding: '12px 24px',
    textAlign: 'center',
    minWidth: 120,
  },
  oddLabel: {
    fontSize: 16,
    color: '#888',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  oddValue: {
    fontSize: 32,
    fontWeight: 700,
    color: '#d4af37',
  },
  noMatch: {
    fontSize: 36,
    color: '#666',
  },
};

export default function TVUpcoming() {
  const { value: matches, loading: l1 } = useFirebaseValue('matches');
  const { value: teams, loading: l2 } = useFirebaseValue('teams');
  const { value: players, loading: l3 } = useFirebaseValue('players');
  const { value: odds, loading: l4 } = useFirebaseValue('betting/odds');

  if (l1 || l2 || l3 || l4) return <LoadingSpinner />;

  const getTeamLabel = (teamId) => {
    if (!teamId) return 'TBD';
    const team = teams?.[teamId];
    if (!team) return 'TBD';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  // Find next upcoming match (by order, or first upcoming)
  const upcoming = matches
    ? Object.entries(matches)
        .filter(([, m]) => m.status === 'upcoming')
        .sort((a, b) => (a[1].order || 0) - (b[1].order || 0))
    : [];

  const next = upcoming[0];

  if (!next) {
    return (
      <div style={styles.container}>
        <div style={styles.title}>Up Next</div>
        <div style={styles.noMatch}>No upcoming matches</div>
      </div>
    );
  }

  const [matchId, match] = next;
  const matchOdds = odds?.match?.[matchId];

  const stageLabel = match.stage === 'group'
    ? `Group Stage`
    : match.stage === 'semifinal' ? 'Semifinal'
    : match.stage === 'final' ? 'Grand Final'
    : match.stage === 'third_place' ? '3rd Place'
    : match.stage || '';

  return (
    <div style={styles.container}>
      <div style={styles.label}>Coming Up Next</div>
      <div style={styles.card}>
        <div style={styles.stage}>{stageLabel}</div>
        <div style={styles.matchup}>
          <div style={styles.teamName}>{getTeamLabel(match.team1_id)}</div>
          <div style={styles.vs}>VS</div>
          <div style={styles.teamName}>{getTeamLabel(match.team2_id)}</div>
        </div>
        {matchOdds && (
          <div style={styles.oddsRow}>
            <div style={styles.oddBox}>
              <div style={styles.oddLabel}>{getTeamLabel(match.team1_id)}</div>
              <div style={styles.oddValue}>{matchOdds.team1?.toFixed(2) || '-'}</div>
            </div>
            <div style={styles.oddBox}>
              <div style={styles.oddLabel}>Draw</div>
              <div style={styles.oddValue}>{matchOdds.draw?.toFixed(2) || '-'}</div>
            </div>
            <div style={styles.oddBox}>
              <div style={styles.oddLabel}>{getTeamLabel(match.team2_id)}</div>
              <div style={styles.oddValue}>{matchOdds.team2?.toFixed(2) || '-'}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
