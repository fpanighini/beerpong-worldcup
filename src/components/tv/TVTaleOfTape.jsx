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
  },
  title: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 6,
    color: '#d4af37',
    marginBottom: 48,
  },
  splitScreen: {
    display: 'flex',
    width: '100%',
    height: '70%',
  },
  side: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  sideLeft: {
    background: 'linear-gradient(135deg, #1a0000 0%, #0a0a0a 100%)',
    borderRight: '2px solid #333',
  },
  sideRight: {
    background: 'linear-gradient(225deg, #00001a 0%, #0a0a0a 100%)',
    borderLeft: '2px solid #333',
  },
  teamName: {
    fontSize: 42,
    fontWeight: 700,
    textTransform: 'uppercase',
    marginBottom: 40,
    textAlign: 'center',
  },
  statRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: 20,
  },
  statValue: {
    fontSize: 36,
    fontWeight: 800,
    minWidth: 100,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 20,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 4,
    textAlign: 'center',
  },
  statBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginBottom: 24,
  },
  vsCenter: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    fontSize: 64,
    fontWeight: 900,
    color: '#d4af37',
    zIndex: 10,
    textShadow: '0 0 40px rgba(212,175,55,0.5)',
  },
  better: {
    color: '#4caf50',
  },
  worse: {
    color: '#888',
  },
};

export default function TVTaleOfTape({ team1Id, team2Id }) {
  const { value: teams, loading: l1 } = useFirebaseValue('teams');
  const { value: players, loading: l2 } = useFirebaseValue('players');
  const { value: elo, loading: l3 } = useFirebaseValue('elo');
  const { value: matches, loading: l4 } = useFirebaseValue('matches');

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

  // Compute stats from group matches
  const computeTeamStats = (teamId) => {
    const stats = { played: 0, won: 0, drawn: 0, lost: 0, cupsFor: 0, cupsAgainst: 0 };
    if (!matches) return stats;

    Object.values(matches).forEach((m) => {
      if (m.status !== 'finished') return;
      if (m.team1_id !== teamId && m.team2_id !== teamId) return;

      stats.played++;
      const isTeam1 = m.team1_id === teamId;
      const sf = isTeam1 ? (m.score?.team1 || 0) : (m.score?.team2 || 0);
      const sa = isTeam1 ? (m.score?.team2 || 0) : (m.score?.team1 || 0);
      stats.cupsFor += sf;
      stats.cupsAgainst += sa;

      if (sf > sa) stats.won++;
      else if (sf < sa) stats.lost++;
      else stats.drawn++;
    });

    return stats;
  };

  const t1Stats = computeTeamStats(team1Id);
  const t2Stats = computeTeamStats(team2Id);
  const t1 = teams?.[team1Id];
  const t2 = teams?.[team2Id];
  const t1Elo = t1 ? Math.round(((elo?.[t1.player1_id] || 1000) + (elo?.[t1.player2_id] || 1000)) / 2) : 1000;
  const t2Elo = t2 ? Math.round(((elo?.[t2.player1_id] || 1000) + (elo?.[t2.player2_id] || 1000)) / 2) : 1000;

  const compareStat = (v1, v2) => {
    if (v1 > v2) return { s1: styles.better, s2: styles.worse };
    if (v2 > v1) return { s1: styles.worse, s2: styles.better };
    return { s1: {}, s2: {} };
  };

  const eloComp = compareStat(t1Elo, t2Elo);
  const winsComp = compareStat(t1Stats.won, t2Stats.won);
  const cupsComp = compareStat(t1Stats.cupsFor, t2Stats.cupsFor);
  const defComp = compareStat(t2Stats.cupsAgainst, t1Stats.cupsAgainst); // lower is better for conceded

  const renderSide = (teamId, stats, eloVal, sideStyle, eloStyle, winsStyle, cupsStyle, defStyle) => (
    <div style={{ ...styles.side, ...sideStyle }}>
      <div style={styles.teamName}>{getTeamLabel(teamId)}</div>
      <div style={styles.statBlock}>
        <div style={styles.statLabel}>Elo Rating</div>
        <div style={{ ...styles.statValue, ...eloStyle }}>{eloVal}</div>
      </div>
      <div style={styles.statBlock}>
        <div style={styles.statLabel}>Record (W-D-L)</div>
        <div style={{ ...styles.statValue, ...winsStyle }}>
          {stats.won}-{stats.drawn}-{stats.lost}
        </div>
      </div>
      <div style={styles.statBlock}>
        <div style={styles.statLabel}>Cups Scored</div>
        <div style={{ ...styles.statValue, ...cupsStyle }}>{stats.cupsFor}</div>
      </div>
      <div style={styles.statBlock}>
        <div style={styles.statLabel}>Cups Conceded</div>
        <div style={{ ...styles.statValue, ...defStyle }}>{stats.cupsAgainst}</div>
      </div>
    </div>
  );

  return (
    <div style={styles.container}>
      <div style={styles.title}>Tale of the Tape</div>
      <div style={{ ...styles.splitScreen, position: 'relative' }}>
        <div style={styles.vsCenter}>VS</div>
        {renderSide(team1Id, t1Stats, t1Elo, styles.sideLeft, eloComp.s1, winsComp.s1, cupsComp.s1, defComp.s1)}
        {renderSide(team2Id, t2Stats, t2Elo, styles.sideRight, eloComp.s2, winsComp.s2, cupsComp.s2, defComp.s2)}
      </div>
    </div>
  );
}
