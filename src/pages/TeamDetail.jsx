import { useParams, Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import MatchCard from '../components/match/MatchCard';
import BackButton from '../components/ui/BackButton';
import Card from '../components/ui/Card';
import PlayerAvatar from '../components/ui/PlayerAvatar';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import { getTeamPlayerIds, teamLabel } from '../utils/teamUtils';

export default function TeamDetail() {
  const { teamId } = useParams();
  const { value: team, loading } = useFirebaseValue(`teams/${teamId}`);
  const { value: matches } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: features } = useFirebaseValue('config/features');

  if (loading) return <LoadingSpinner />;
  if (!team) return <p className="empty-state">Team not found.</p>;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const label = teamLabel(team, players);

  // Team's matches
  const teamMatches = matches
    ? Object.entries(matches).filter(([, m]) => m.team1_id === teamId || m.team2_id === teamId)
    : [];
  const finishedMatches = teamMatches.filter(([, m]) => m.status === 'finished');

  // Aggregate stats
  let wins = 0, draws = 0, losses = 0, cupsFor = 0, cupsAgainst = 0;
  for (const [, match] of finishedMatches) {
    const isTeam1 = match.team1_id === teamId;
    const scored = isTeam1 ? (match.score?.team1 || 0) : (match.score?.team2 || 0);
    const conceded = isTeam1 ? (match.score?.team2 || 0) : (match.score?.team1 || 0);
    cupsFor += scored;
    cupsAgainst += conceded;
    if (match.winner_id === teamId) wins++;
    else if (!match.winner_id) draws++;
    else losses++;
  }

  return (
    <div className="page-team-detail">
      <BackButton />
      <h2 className="page-title">{label}</h2>
      {features?.past_champions && team.is_champion_pair && <span className="champion-badge" style={{ marginBottom: 16, display: 'inline-block' }}>DEFENDING CHAMPIONS</span>}

      <Card>
        <div style={{ display: 'flex', gap: 32, justifyContent: 'center' }}>
          {getTeamPlayerIds(team).map((pid) => (
            <Link key={pid} to={`/players/${pid}`} style={{ color: 'var(--text-accent)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
              <PlayerAvatar player={players?.[pid]} size={64} />
              <span>{getPlayerName(pid)}</span>
            </Link>
          ))}
        </div>
      </Card>

      <Card style={{ marginTop: 16 }}>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>Stats</h3>
        <div className="profile-details">
          <div className="detail"><span>Played</span><span>{finishedMatches.length}</span></div>
          <div className="detail"><span>Record</span><span>{wins}W {draws}D {losses}L</span></div>
          <div className="detail"><span>Cups Scored</span><span>{cupsFor}</span></div>
          <div className="detail"><span>Cups Conceded</span><span>{cupsAgainst}</span></div>
        </div>
      </Card>

      {teamMatches.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12 }}>
            Match History
          </h3>
          <div className="matches-list">
            {teamMatches.sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).map(([id, match]) => (
              <MatchCard key={id} matchId={id} match={match} teams={teams} players={players} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
