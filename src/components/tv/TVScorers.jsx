import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const styles = {
  container: {
    width: '100%',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-start',
    background: '#0a0a0a',
    color: '#fff',
    fontFamily: 'Oswald, sans-serif',
    overflow: 'auto',
    padding: 40,
    boxSizing: 'border-box',
  },
  title: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 6,
    color: '#d4af37',
    marginBottom: 40,
  },
  list: {
    width: '100%',
    maxWidth: 800,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 20px',
    borderBottom: '1px solid #222',
    fontSize: 28,
  },
  rowGold: {
    background: 'rgba(212, 175, 55, 0.15)',
    borderLeft: '4px solid #d4af37',
  },
  rank: {
    width: 60,
    fontWeight: 800,
    fontSize: 32,
    textAlign: 'center',
  },
  rankGold: {
    color: '#d4af37',
  },
  name: {
    flex: 1,
    fontWeight: 600,
    paddingLeft: 16,
  },
  cups: {
    fontSize: 36,
    fontWeight: 800,
    minWidth: 80,
    textAlign: 'right',
  },
  cupsLabel: {
    fontSize: 18,
    color: '#888',
    marginLeft: 8,
  },
};

export default function TVScorers() {
  const { value: matches, loading: l1 } = useFirebaseValue('matches');
  const { value: players, loading: l2 } = useFirebaseValue('players');

  if (l1 || l2) return <LoadingSpinner />;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  // Compute scorers from all finished matches
  const scorerMap = {};
  if (matches) {
    Object.values(matches).forEach((match) => {
      if (match.status !== 'finished' && match.status !== 'live') return;
      const stats = match.player_stats;
      if (!stats) return;
      Object.entries(stats).forEach(([playerId, ps]) => {
        if (!scorerMap[playerId]) scorerMap[playerId] = 0;
        scorerMap[playerId] += ps.cups_scored || 0;
      });
    });
  }

  const topScorers = Object.entries(scorerMap)
    .map(([id, cups]) => ({ id, cups }))
    .sort((a, b) => b.cups - a.cups)
    .slice(0, 10);

  return (
    <div style={styles.container}>
      <div style={styles.title}>Top Scorers</div>
      <div style={styles.list}>
        {topScorers.map((scorer, i) => (
          <div key={scorer.id} style={{ ...styles.row, ...(i === 0 ? styles.rowGold : {}) }}>
            <span style={{ ...styles.rank, ...(i === 0 ? styles.rankGold : {}) }}>
              {i + 1}
            </span>
            <span style={styles.name}>{getPlayerName(scorer.id)}</span>
            <span style={{ ...styles.cups, ...(i === 0 ? { color: '#d4af37' } : {}) }}>
              {scorer.cups}
            </span>
            <span style={styles.cupsLabel}>cups</span>
          </div>
        ))}
        {topScorers.length === 0 && (
          <div style={{ ...styles.row, justifyContent: 'center', color: '#666' }}>
            No matches played yet
          </div>
        )}
      </div>
    </div>
  );
}
