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
    padding: '14px 20px',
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
  name: {
    flex: 1,
    fontWeight: 600,
    paddingLeft: 16,
  },
  balance: {
    fontSize: 36,
    fontWeight: 800,
    minWidth: 120,
    textAlign: 'right',
  },
  coinIcon: {
    fontSize: 28,
    marginLeft: 8,
    color: '#d4af37',
  },
};

export default function TVBetting() {
  const { value: balances, loading: l1 } = useFirebaseValue('betting/balances');
  const { value: players, loading: l2 } = useFirebaseValue('players');

  if (l1 || l2) return <LoadingSpinner />;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  const leaderboard = balances
    ? Object.entries(balances)
        .map(([id, bal]) => ({ id, balance: typeof bal === 'number' ? bal : bal?.balance || 0 }))
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 10)
    : [];

  return (
    <div style={styles.container}>
      <div style={styles.title}>Betting Leaderboard</div>
      <div style={styles.list}>
        {leaderboard.map((entry, i) => (
          <div key={entry.id} style={{ ...styles.row, ...(i === 0 ? styles.rowGold : {}) }}>
            <span style={{ ...styles.rank, color: i === 0 ? '#d4af37' : '#fff' }}>
              {i + 1}
            </span>
            <span style={styles.name}>{getPlayerName(entry.id)}</span>
            <span style={{ ...styles.balance, color: i === 0 ? '#d4af37' : '#fff' }}>
              {entry.balance.toLocaleString()}
            </span>
            <span style={styles.coinIcon}>coins</span>
          </div>
        ))}
        {leaderboard.length === 0 && (
          <div style={{ ...styles.row, justifyContent: 'center', color: '#666' }}>
            No betting data yet
          </div>
        )}
      </div>
    </div>
  );
}
