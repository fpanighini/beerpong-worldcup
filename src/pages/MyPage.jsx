import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useFirebaseValue } from '../hooks/useFirebase';
import MatchCard from '../components/match/MatchCard';
import BadgeDisplay from '../components/player/BadgeDisplay';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function MyPage() {
  const { user } = useAuth();
  const playerId = user?.playerId;
  const { value: player, loading } = useFirebaseValue(playerId ? 'players/' + playerId : null);
  const { value: matches } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: badges } = useFirebaseValue(playerId ? 'badges/' + playerId : null);
  const { value: streak } = useFirebaseValue(playerId ? 'streaks/' + playerId : null);
  const { value: balance } = useFirebaseValue(playerId ? 'betting/balances/' + playerId : null);

  if (loading) return <LoadingSpinner />;
  if (!player || !playerId) return <p className="empty-state">Please log in to see your page.</p>;

  // Find my team
  const myTeam = teams ? Object.entries(teams).find(([, t]) => t.player1_id === playerId || t.player2_id === playerId) : null;
  const myTeamId = myTeam?.[0];
  const myTeamData = myTeam?.[1];
  const partnerId = myTeamData ? (myTeamData.player1_id === playerId ? myTeamData.player2_id : myTeamData.player1_id) : null;

  // My matches
  const myMatches = matches && myTeamId
    ? Object.entries(matches).filter(([, m]) => m.team1_id === myTeamId || m.team2_id === myTeamId)
    : [];
  const upcomingMatches = myMatches.filter(([, m]) => m.status === 'upcoming');
  const liveMatches = myMatches.filter(([, m]) => m.status === 'live');
  const finishedMatches = myMatches.filter(([, m]) => m.status === 'finished');

  // Stats
  let totalCups = 0, wins = 0, draws = 0, losses = 0;
  for (const [, m] of finishedMatches) {
    totalCups += m.player_stats?.[playerId]?.cups_scored || 0;
    if (m.winner_id === myTeamId) wins++;
    else if (!m.winner_id) draws++;
    else losses++;
  }

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  return (
    <div className="page-my">
      <h2 className="page-title">MY PAGE</h2>

      {/* Profile summary */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {player.photo_url ? (
            <img src={player.photo_url} alt={player.nickname} className="profile-photo" style={{ width: 64, height: 64 }} />
          ) : null}
          <div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 24, color: 'var(--gold)', textTransform: 'uppercase' }}>
              {player.nickname || player.name}
            </h3>
            {myTeamData ? (
              <Link to={'/teams/' + myTeamId} style={{ fontSize: 13, color: 'var(--text-accent)' }}>
                Team: {myTeamData.name || (getPlayerName(playerId) + ' & ' + getPlayerName(partnerId))}
              </Link>
            ) : null}
            <Link to="/profile/setup" className="btn btn-secondary btn-small" style={{ marginTop: 8 }}>
              Edit Profile
            </Link>
          </div>
        </div>
      </Card>

      {/* Quick stats */}
      <Card style={{ marginBottom: 16 }}>
        <div className="profile-details">
          <div className="detail"><span>Cups Scored</span><span>{totalCups}</span></div>
          <div className="detail"><span>Record</span><span>{wins}W {draws}D {losses}L</span></div>
          <div className="detail"><span>Matches</span><span>{finishedMatches.length}</span></div>
          <div className="detail"><span>Betting Balance</span><span style={{ color: 'var(--gold)' }}>{(balance?.balance || 0).toLocaleString()}</span></div>
        </div>
      </Card>

      {/* Badges */}
      {badges ? (
        <Card style={{ marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 8 }}>Achievements</h3>
          <BadgeDisplay badges={badges} />
        </Card>
      ) : null}

      {/* On Fire */}
      {streak && streak.current_on_fire > 0 ? (
        <Card style={{ marginBottom: 16 }}>
          <span style={{ fontFamily: 'var(--font-heading)', fontSize: 16, color: 'var(--live-red)' }}>
            ON FIRE x{streak.current_on_fire}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
            consecutive matches with 3+ cups
          </span>
        </Card>
      ) : null}

      {/* Live matches */}
      {liveMatches.length > 0 ? (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--live-red)', marginBottom: 8 }}>
            LIVE NOW
          </h3>
          {liveMatches.map(([id, m]) => (
            <MatchCard key={id} matchId={id} match={m} teams={teams} players={players} />
          ))}
        </div>
      ) : null}

      {/* Upcoming matches */}
      {upcomingMatches.length > 0 ? (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 8 }}>
            UPCOMING
          </h3>
          {upcomingMatches.sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).map(([id, m]) => (
            <MatchCard key={id} matchId={id} match={m} teams={teams} players={players} />
          ))}
        </div>
      ) : null}

      {/* Match history */}
      {finishedMatches.length > 0 ? (
        <div>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 8 }}>
            MATCH HISTORY
          </h3>
          <div className="matches-list">
            {finishedMatches.sort((a, b) => (b[1].order || 0) - (a[1].order || 0)).map(([id, m]) => (
              <MatchCard key={id} matchId={id} match={m} teams={teams} players={players} />
            ))}
          </div>
        </div>
      ) : null}

      <div style={{ marginTop: 16, textAlign: 'center' }}>
        <Link to={'/players/' + playerId} className="btn btn-secondary">View Full Profile</Link>
      </div>
    </div>
  );
}
