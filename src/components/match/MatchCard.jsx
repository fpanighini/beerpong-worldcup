import { Link } from 'react-router-dom';

/**
 * Match summary card for use in lists.
 */
export default function MatchCard({ matchId, match, teams, players }) {
  const team1 = teams?.[match.team1_id];
  const team2 = teams?.[match.team2_id];

  const getTeamLabel = (team) => {
    if (!team) return typeof match.label === 'string' ? match.label : '?';
    if (team.name && typeof team.name === 'string') return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const statusClass = `match-status-${match.status}`;
  const stageClass = match.stage === 'final' ? 'match-final' : '';

  const hasTeams = match.team1_id && match.team2_id;

  const stageLabel = match.stage === 'group'
    ? 'Group ' + (match.group_id === 'groupA' ? 'A' : 'B')
    : match.stage === 'round_robin'
    ? 'R' + (match.round || '')
    : (match.stage || '').replace(/_/g, ' ');

  const card = (
    <div className={`match-card ${statusClass} ${stageClass}`}>
      <div className="match-card-teams">
        <span className="match-card-team">{getTeamLabel(team1)}</span>
        <span className="match-card-score">
          {match.status === 'upcoming' ? 'vs' : `${match.score?.team1 || 0} - ${match.score?.team2 || 0}`}
        </span>
        <span className="match-card-team">{getTeamLabel(team2)}</span>
      </div>
      <div className="match-card-meta">
        <span className={`match-badge ${statusClass}`}>
          {match.status === 'live' ? '\u25cf ' : ''}
          {(match.status || 'upcoming').toUpperCase()}
        </span>
        <span className="match-card-stage">{stageLabel}</span>
      </div>
    </div>
  );

  if (!hasTeams) return <div className="match-card-link">{card}</div>;

  return (
    <Link to={`/matches/${matchId}`} className="match-card-link">
      {card}
    </Link>
  );
}
