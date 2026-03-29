import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Teams() {
  const { value: teams, loading: teamsLoading } = useFirebaseValue('teams');
  const { value: players, loading: playersLoading } = useFirebaseValue('players');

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
            const p1 = players?.[team.player1_id];
            const p2 = players?.[team.player2_id];
            return (
              <Link to={`/teams/${id}`} key={id} className="team-card-link">
                <Card className="team-card">
                  <h3>{team.name || `${p1?.nickname || '?'} & ${p2?.nickname || '?'}`}</h3>
                  {team.is_champion_pair && <span className="champion-badge">DEFENDING CHAMPIONS</span>}
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
