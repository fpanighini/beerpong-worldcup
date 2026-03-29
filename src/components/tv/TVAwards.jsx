import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const AWARD_LABELS = {
  golden_cup: { name: 'Golden Cup', emoji: '\uD83C\uDFC6', desc: 'Tournament MVP' },
  golden_arm: { name: 'Golden Arm', emoji: '\uD83E\uDD4A', desc: 'Most Cups Scored' },
  golden_wall: { name: 'Golden Wall', emoji: '\uD83E\uDDF1', desc: 'Best Defensive Player' },
  golden_bet: { name: 'Golden Bet', emoji: '\uD83D\uDCB0', desc: 'Best Bettor' },
  best_team: { name: 'Best Team', emoji: '\u2B50', desc: 'Tournament Champions' },
  fair_play: { name: 'Fair Play', emoji: '\uD83E\uDD1D', desc: 'Best Sportsmanship' },
  wooden_spoon: { name: 'Wooden Spoon', emoji: '\uD83E\uDD44', desc: 'Last Place Finish' },
  best_moment: { name: 'Best Moment', emoji: '\uD83C\uDFAC', desc: 'Most Memorable Play' },
};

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
    fontSize: 56,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 8,
    color: '#d4af37',
    marginBottom: 48,
    textShadow: '0 0 40px rgba(212,175,55,0.4)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 24,
    width: '100%',
    maxWidth: 1600,
  },
  awardCard: {
    background: '#151515',
    border: '2px solid #d4af37',
    borderRadius: 12,
    padding: '24px 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    minHeight: 180,
  },
  awardEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  awardName: {
    fontSize: 22,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 2,
    color: '#d4af37',
    marginBottom: 4,
  },
  awardDesc: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  winnerName: {
    fontSize: 28,
    fontWeight: 700,
    color: '#fff',
    marginTop: 'auto',
  },
  noWinner: {
    fontSize: 20,
    color: '#444',
    marginTop: 'auto',
    fontStyle: 'italic',
  },
};

export default function TVAwards() {
  const { value: awards, loading: l1 } = useFirebaseValue('awards');
  const { value: players, loading: l2 } = useFirebaseValue('players');
  const { value: teams, loading: l3 } = useFirebaseValue('teams');

  if (l1 || l2 || l3) return <LoadingSpinner />;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const getWinnerDisplay = (awardKey, award) => {
    if (!award) return null;
    if (award.team_id) return getTeamLabel(award.team_id);
    if (award.player_id) return getPlayerName(award.player_id);
    if (award.name) return award.name;
    return null;
  };

  const awardKeys = Object.keys(AWARD_LABELS);

  return (
    <div style={styles.container}>
      <div style={styles.title}>Awards Ceremony</div>
      <div style={styles.grid}>
        {awardKeys.map((key) => {
          const label = AWARD_LABELS[key];
          const award = awards?.[key];
          const winnerDisplay = getWinnerDisplay(key, award);

          return (
            <div key={key} style={styles.awardCard}>
              <div style={styles.awardEmoji}>{label.emoji}</div>
              <div style={styles.awardName}>{label.name}</div>
              <div style={styles.awardDesc}>{label.desc}</div>
              {winnerDisplay ? (
                <div style={styles.winnerName}>{winnerDisplay}</div>
              ) : (
                <div style={styles.noWinner}>TBA</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
