import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const AWARD_CONFIG = [
  { key: 'champions', name: 'Champions', type: 'team' },
  { key: 'golden_boot', name: 'Golden Boot', type: 'player' },
  { key: 'mvp', name: 'MVP', type: 'player' },
  { key: 'clutch_player', name: 'Clutch Player', type: 'player' },
  { key: 'top_scoring_team', name: 'Top Scoring Team', type: 'team' },
  { key: 'the_wall', name: 'The Wall', type: 'team' },
  { key: 'best_bettor', name: 'Best Bettor', type: 'player' },
];

const STAT_LABELS = {
  golden_boot: (a) => a.cups_scored ? a.cups_scored + ' cups scored' : '',
  clutch_player: (a) => a.knockout_cups ? a.knockout_cups + ' knockout cups' : '',
  the_wall: (a) => a.cups_conceded != null ? a.cups_conceded + ' cups conceded' : '',
  top_scoring_team: (a) => a.cups_scored ? a.cups_scored + ' cups scored' : '',
  mvp: (a) => a.score ? 'Score: ' + a.score.toFixed(1) : '',
  best_bettor: (a) => a.final_balance ? a.final_balance.toLocaleString() + ' coins' : '',
};

export default function TVAwards() {
  const { value: awards, loading: l1 } = useFirebaseValue('awards');
  const { value: players, loading: l2 } = useFirebaseValue('players');
  const { value: teams, loading: l3 } = useFirebaseValue('teams');

  if (l1 || l2 || l3) return <LoadingSpinner />;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid];
    if (!t) return '?';
    if (t.name) return t.name;
    return (players?.[t.player1_id]?.nickname || '?') + ' & ' + (players?.[t.player2_id]?.nickname || '?');
  };

  const activeAwards = AWARD_CONFIG.filter(a => awards?.[a.key]);

  return (
    <div style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a', color: '#fff', fontFamily: 'Oswald, sans-serif', padding: 40, boxSizing: 'border-box' }}>
      <div style={{ fontSize: 'clamp(36px, 5vw, 64px)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: 8, color: '#d4af37', marginBottom: 40, textShadow: '0 0 40px rgba(212,175,55,0.3)' }}>
        Awards Ceremony
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, width: '100%', maxWidth: 1200 }}>
        {activeAwards.map(({ key, name, type }) => {
          const award = awards[key];
          const winner = type === 'team' ? getTeamLabel(award.team_id) : getPlayerName(award.player_id);
          const stat = STAT_LABELS[key] ? STAT_LABELS[key](award) : '';

          return (
            <div key={key} style={{ background: '#14141f', border: key === 'champions' ? '2px solid #d4af37' : '1px solid #333', borderRadius: 12, padding: 24, textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, color: '#d4af37', marginBottom: 8 }}>
                {name}
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 4 }}>
                {winner}
              </div>
              {stat ? (
                <div style={{ fontSize: 14, color: '#888' }}>{stat}</div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
