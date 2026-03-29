import { useParams } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function PlayerProfile() {
  const { playerId } = useParams();
  const { value: player, loading } = useFirebaseValue(`players/${playerId}`);

  if (loading) return <LoadingSpinner />;
  if (!player) return <p className="empty-state">Player not found.</p>;

  return (
    <div className="page-player-profile">
      <Card className="profile-card">
        <div className="profile-header">
          {player.photo_url && (
            <img src={player.photo_url} alt={player.nickname} className="profile-photo" />
          )}
          <div className="profile-info">
            <h2>{player.nickname || player.name}</h2>
            <p className="profile-name">{player.name}</p>
          </div>
        </div>
        <div className="profile-details">
          {player.height && <div className="detail"><span>Height</span><span>{player.height} cm</span></div>}
          {player.weight && <div className="detail"><span>Weight</span><span>{player.weight} kg</span></div>}
          {player.dominant_hand && <div className="detail"><span>Hand</span><span>{player.dominant_hand}</span></div>}
          {player.nemesis && <div className="detail"><span>Nemesis</span><span>{player.nemesis}</span></div>}
        </div>
      </Card>

      <Card className="stats-card">
        <h3>Statistics</h3>
        <p className="coming-soon">Stats will appear once the tournament begins.</p>
      </Card>
    </div>
  );
}
