import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';
import PlayerAvatar from '../ui/PlayerAvatar';
import ScoreDisplay from '../match/ScoreDisplay';
import CupLayout from '../match/CupLayout';
import MatchTimer from '../match/MatchTimer';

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
  stage: {
    fontSize: 28,
    textTransform: 'uppercase',
    letterSpacing: 4,
    color: '#d4af37',
    marginBottom: 16,
  },
  scoreRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 60,
    marginBottom: 32,
  },
  teamName: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    minWidth: 320,
    textAlign: 'center',
  },
  score: {
    fontSize: 120,
    fontWeight: 900,
    letterSpacing: 8,
    color: '#d4af37',
  },
  separator: {
    fontSize: 120,
    fontWeight: 300,
    color: '#555',
    margin: '0 24px',
  },
  cupsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 200,
    marginBottom: 32,
  },
  cupSection: {
    transform: 'scale(2)',
    transformOrigin: 'center center',
  },
  timer: {
    fontSize: 64,
    fontWeight: 700,
    color: '#fff',
  },
  liveBadge: {
    fontSize: 28,
    fontWeight: 700,
    color: '#ff3333',
    textTransform: 'uppercase',
    letterSpacing: 6,
    marginTop: 16,
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  status: {
    fontSize: 24,
    color: '#aaa',
    textTransform: 'uppercase',
    marginTop: 8,
  },
};

export default function TVMatch({ matchId }) {
  const { value: match, loading: loadingMatch } = useFirebaseValue(`matches/${matchId}`);
  const { value: teams, loading: loadingTeams } = useFirebaseValue('teams');
  const { value: players, loading: loadingPlayers } = useFirebaseValue('players');

  if (loadingMatch || loadingTeams || loadingPlayers) return <LoadingSpinner />;
  if (!match) return <div style={styles.container}><span style={styles.teamName}>Match not found</span></div>;

  const getTeamLabel = (teamId) => {
    if (!teamId) return 'TBD';
    const team = teams?.[teamId];
    if (!team) return 'TBD';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const s1 = match.score?.team1 || 0;
  const s2 = match.score?.team2 || 0;

  const stageLabel = match.stage === 'group'
    ? `Group Stage - Match ${match.order || ''}`
    : match.stage === 'semifinal' ? 'Semifinal'
    : match.stage === 'final' ? 'Grand Final'
    : match.stage === 'third_place' ? '3rd Place Match'
    : match.stage || '';

  return (
    <div style={styles.container}>
      <div style={styles.stage}>{stageLabel}</div>

      <div style={styles.scoreRow}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <PlayerAvatar player={players?.[teams?.[match.team1_id]?.player1_id]} size={48} />
            <PlayerAvatar player={players?.[teams?.[match.team1_id]?.player2_id]} size={48} />
          </div>
          <div style={styles.teamName}>{getTeamLabel(match.team1_id)}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={styles.score}>{s1}</span>
          <span style={styles.separator}>-</span>
          <span style={styles.score}>{s2}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <PlayerAvatar player={players?.[teams?.[match.team2_id]?.player1_id]} size={48} />
            <PlayerAvatar player={players?.[teams?.[match.team2_id]?.player2_id]} size={48} />
          </div>
          <div style={styles.teamName}>{getTeamLabel(match.team2_id)}</div>
        </div>
      </div>

      <div style={styles.cupsRow}>
        <div style={styles.cupSection}>
          <CupLayout cups={match.cups?.team1 || {}} flipped={false} formation={match.rerack?.team1?.formation || null} cupMap={match.rerack?.team1?.cupMap || null} />
        </div>
        <div style={styles.cupSection}>
          <CupLayout cups={match.cups?.team2 || {}} flipped={true} formation={match.rerack?.team2?.formation || null} cupMap={match.rerack?.team2?.cupMap || null} />
        </div>
      </div>

      {match.timer && (
        <div style={styles.timer}>
          <MatchTimer timer={match.timer} />
        </div>
      )}

      {match.status === 'live' && <div style={styles.liveBadge}>LIVE</div>}
      {match.status === 'finished' && <div style={styles.status}>Full Time</div>}
    </div>
  );
}
