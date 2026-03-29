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
    marginBottom: 48,
  },
  bracketLayout: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 80,
    width: '100%',
    maxWidth: 1600,
  },
  round: {
    display: 'flex',
    flexDirection: 'column',
    gap: 40,
    alignItems: 'center',
  },
  roundTitle: {
    fontSize: 24,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#888',
    letterSpacing: 3,
    marginBottom: 16,
  },
  matchCard: {
    background: '#151515',
    border: '2px solid #333',
    borderRadius: 12,
    padding: '20px 32px',
    minWidth: 360,
  },
  matchCardLive: {
    border: '2px solid #ff3333',
    boxShadow: '0 0 20px rgba(255,51,51,0.3)',
  },
  matchCardFinal: {
    border: '2px solid #d4af37',
    minWidth: 420,
  },
  matchLabel: {
    fontSize: 16,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 12,
    textAlign: 'center',
  },
  teamRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0',
    fontSize: 28,
    fontWeight: 600,
  },
  teamWinner: {
    color: '#d4af37',
  },
  scoreVal: {
    fontSize: 32,
    fontWeight: 800,
    minWidth: 40,
    textAlign: 'right',
  },
  liveBadge: {
    display: 'inline-block',
    fontSize: 14,
    fontWeight: 700,
    color: '#ff3333',
    textTransform: 'uppercase',
    letterSpacing: 3,
    textAlign: 'center',
    marginTop: 8,
  },
  connector: {
    width: 60,
    borderTop: '2px solid #333',
    alignSelf: 'center',
  },
};

export default function TVBracket() {
  const { value: matches, loading: l1 } = useFirebaseValue('matches');
  const { value: teams, loading: l2 } = useFirebaseValue('teams');
  const { value: players, loading: l3 } = useFirebaseValue('players');

  if (l1 || l2 || l3) return <LoadingSpinner />;

  const getTeamLabel = (teamId, fallback = 'TBD') => {
    if (!teamId) return fallback;
    const team = teams?.[teamId];
    if (!team) return fallback;
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const matchList = matches ? Object.entries(matches) : [];
  const knockouts = matchList.filter(([, m]) => m.stage !== 'group');
  const semis = knockouts.filter(([, m]) => m.stage === 'semifinal').sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const final = knockouts.find(([, m]) => m.stage === 'final');
  const thirdPlace = knockouts.find(([, m]) => m.stage === 'third_place');

  const renderMatchCard = (entry, label, isFinal = false) => {
    if (!entry) return (
      <div style={{ ...styles.matchCard, opacity: 0.4 }}>
        <div style={styles.matchLabel}>{label}</div>
        <div style={styles.teamRow}><span>TBD</span></div>
        <div style={styles.teamRow}><span>TBD</span></div>
      </div>
    );

    const [, match] = entry;
    const isLive = match.status === 'live';
    const isFinished = match.status === 'finished';
    const s1 = match.score?.team1 || 0;
    const s2 = match.score?.team2 || 0;
    const t1Won = isFinished && s1 > s2;
    const t2Won = isFinished && s2 > s1;

    return (
      <div style={{
        ...styles.matchCard,
        ...(isLive ? styles.matchCardLive : {}),
        ...(isFinal ? styles.matchCardFinal : {}),
      }}>
        <div style={styles.matchLabel}>{label}</div>
        <div style={{ ...styles.teamRow, ...(t1Won ? styles.teamWinner : {}) }}>
          <span>{getTeamLabel(match.team1_id, match.team1_source || 'TBD')}</span>
          <span style={styles.scoreVal}>{match.status !== 'upcoming' ? s1 : ''}</span>
        </div>
        <div style={{ ...styles.teamRow, ...(t2Won ? styles.teamWinner : {}) }}>
          <span>{getTeamLabel(match.team2_id, match.team2_source || 'TBD')}</span>
          <span style={styles.scoreVal}>{match.status !== 'upcoming' ? s2 : ''}</span>
        </div>
        {isLive && <div style={styles.liveBadge}>LIVE</div>}
      </div>
    );
  };

  return (
    <div style={styles.container}>
      <div style={styles.title}>Knockout Stage</div>
      <div style={styles.bracketLayout}>
        <div style={styles.round}>
          <div style={styles.roundTitle}>Semifinals</div>
          {semis.map(([id, m], i) => (
            <div key={id}>{renderMatchCard([id, m], `Semi ${i + 1}`)}</div>
          ))}
        </div>

        <div style={styles.connector} />

        <div style={styles.round}>
          <div style={styles.roundTitle}>Final</div>
          {renderMatchCard(final, 'Grand Final', true)}
          <div style={{ marginTop: 24 }}>
            <div style={styles.roundTitle}>3rd Place</div>
            {renderMatchCard(thirdPlace, '3rd Place Match')}
          </div>
        </div>
      </div>
    </div>
  );
}
