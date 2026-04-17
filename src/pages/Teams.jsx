import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import { getTeamPlayerIds } from '../utils/teamUtils';
import Card from '../components/ui/Card';
import PlayerAvatar from '../components/ui/PlayerAvatar';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Teams() {
  const { value: teams, loading: teamsLoading } = useFirebaseValue('teams');
  const { value: players, loading: playersLoading } = useFirebaseValue('players');
  const { value: features } = useFirebaseValue('config/features');

  if (teamsLoading || playersLoading) return <LoadingSpinner />;

  const teamList = teams ? Object.entries(teams) : [];

  return (
    <div className="page-teams">
      <h2 className="page-title">TEAMS</h2>
      {teamList.length === 0 ? (
        <p className="empty-state">Teams will be formed during the draw ceremony.</p>
      ) : (
        <div className="team-grid">
          {teamList.map(([id, team]) => {
            const pids = getTeamPlayerIds(team);
            return (
              <Link to={`/teams/${id}`} key={id} className="team-card-link">
                <Card className="team-card">
                  <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginBottom: 8 }}>
                    {pids.map((pid) => <PlayerAvatar key={pid} player={players?.[pid]} size={48} />)}
                  </div>
                  <h3>{team.name || pids.map((pid) => players?.[pid]?.nickname || '?').join(' & ')}</h3>
                  {features?.past_champions && team.is_champion_pair && <span className="champion-badge">DEFENDING CHAMPIONS</span>}
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
