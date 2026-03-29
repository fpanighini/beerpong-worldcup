import { useParams, Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import BadgeDisplay from '../components/player/BadgeDisplay';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function PlayerProfile() {
  const { playerId } = useParams();
  const { value: player, loading } = useFirebaseValue(`players/${playerId}`);
  const { value: badges } = useFirebaseValue(`badges/${playerId}`);
  const { value: streak } = useFirebaseValue(`streaks/${playerId}`);
  const { value: matches } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');

  if (loading) return <LoadingSpinner />;
  if (!player) return <p className="empty-state">Player not found.</p>;

  // Find player's team
  const playerTeam = teams
    ? Object.entries(teams).find(([, t]) => t.player1_id === playerId || t.player2_id === playerId)
    : null;
  const teamId = playerTeam?.[0];

  // Calculate stats from matches
  let totalCups = 0, matchesPlayed = 0, wins = 0, draws = 0, losses = 0;
  const matchList = matches ? Object.entries(matches) : [];

  for (const [, match] of matchList) {
    if (match.status !== 'finished') continue;
    if (!teamId || (match.team1_id !== teamId && match.team2_id !== teamId)) continue;

    matchesPlayed++;
    const playerCups = match.player_stats?.[playerId]?.cups_scored || 0;
    totalCups += playerCups;

    if (match.winner_id === teamId) wins++;
    else if (match.winner_id === null) draws++;
    else losses++;
  }

  const cupsPerMatch = matchesPlayed > 0 ? (totalCups / matchesPlayed).toFixed(1) : '0.0';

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
            {playerTeam && (
              <Link to={`/teams/${teamId}`} style={{ fontSize: 13, color: 'var(--text-accent)' }}>
                {playerTeam[1].name || 'View Team'}
              </Link>
            )}
          </div>
        </div>
        <div className="profile-details">
          {player.height && <div className="detail"><span>Height</span><span>{player.height} cm</span></div>}
          {player.weight && <div className="detail"><span>Weight</span><span>{player.weight} kg</span></div>}
          {player.dominant_hand && <div className="detail"><span>Hand</span><span>{player.dominant_hand}</span></div>}
          {player.nemesis && <div className="detail"><span>Nemesis</span><span>{player.nemesis}</span></div>}
        </div>
      </Card>

      {/* Tournament Stats */}
      <Card>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>
          Tournament Stats
        </h3>
        {matchesPlayed === 0 ? (
          <p className="coming-soon">Stats will appear once the tournament begins.</p>
        ) : (
          <div className="profile-details">
            <div className="detail"><span>Cups Scored</span><span>{totalCups}</span></div>
            <div className="detail"><span>Cups / Match</span><span>{cupsPerMatch}</span></div>
            <div className="detail"><span>Matches</span><span>{matchesPlayed}</span></div>
            <div className="detail"><span>Record</span><span>{wins}W {draws}D {losses}L</span></div>
          </div>
        )}
      </Card>

      {/* On Fire Streak */}
      {streak && (streak.current_on_fire > 0 || streak.best_on_fire > 0) && (
        <Card>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>
            On Fire Streak
          </h3>
          <div className="profile-details">
            {streak.current_on_fire > 0 && (
              <div className="detail">
                <span>Current</span>
                <span style={{ color: 'var(--live-red)' }}>On Fire x{streak.current_on_fire}</span>
              </div>
            )}
            <div className="detail">
              <span>Best Streak</span>
              <span>{streak.best_on_fire || 0} matches</span>
            </div>
          </div>
        </Card>
      )}

      {/* Badges */}
      <Card>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>
          Achievements
        </h3>
        <BadgeDisplay badges={badges || {}} />
      </Card>
    </div>
  );
}
