import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Players() {
  const { value: players, loading } = useFirebaseValue('players');

  if (loading) return <LoadingSpinner />;

  const playerList = players ? Object.entries(players) : [];

  return (
    <div className="page-players">
      <h2 className="page-title">PLAYERS</h2>
      {playerList.length === 0 ? (
        <p className="empty-state">No players registered yet. Admin can add players from the Admin Panel.</p>
      ) : (
        <div className="player-grid">
          {playerList.map(([id, player]) => (
            <Link to={`/players/${id}`} key={id} className="player-card-link">
              <Card className="player-card">
                {player.photo_url && (
                  <img src={player.photo_url} alt={player.nickname} className="player-photo" />
                )}
                <h3>{player.nickname || player.name}</h3>
                <p className="player-name">{player.name}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
