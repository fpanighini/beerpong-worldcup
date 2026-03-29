import { Link } from 'react-router-dom';

export default function KnockoutBracket({ matches = {}, teams, players }) {
  const matchList = Object.entries(matches);
  const semis = matchList.filter(([, m]) => m.stage === 'semifinal').sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const thirdPlace = matchList.find(([, m]) => m.stage === 'third_place');
  const final = matchList.find(([, m]) => m.stage === 'final');

  const getTeamLabel = (teamId, fallback = 'TBD') => {
    if (!teamId) return fallback;
    const team = teams?.[teamId];
    if (!team) return fallback;
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const renderMatch = (entry, label) => {
    if (!entry) return null;
    const [id, match] = entry;
    return (
      <Link to={`/matches/${id}`} className="bracket-match-link">
        <div className={`bracket-match ${match.status === 'live' ? 'bracket-live' : ''}`}>
          <div className="bracket-label">{label}</div>
          <div className="bracket-team">
            <span>{getTeamLabel(match.team1_id, match.team1_source || 'TBD')}</span>
            <span className="bracket-score">{match.status !== 'upcoming' ? (match.score?.team1 || 0) : ''}</span>
          </div>
          <div className="bracket-team">
            <span>{getTeamLabel(match.team2_id, match.team2_source || 'TBD')}</span>
            <span className="bracket-score">{match.status !== 'upcoming' ? (match.score?.team2 || 0) : ''}</span>
          </div>
          {match.status === 'live' && <span className="bracket-live-badge">LIVE</span>}
        </div>
      </Link>
    );
  };

  return (
    <div className="knockout-bracket">
      <div className="bracket-round">
        <h4 className="bracket-round-title">Semifinals</h4>
        {semis.map(([id, m], i) => renderMatch([id, m], `Semi ${i + 1}`))}
      </div>
      <div className="bracket-round">
        <h4 className="bracket-round-title">Final</h4>
        {renderMatch(final, 'Final')}
        {renderMatch(thirdPlace, '3rd Place')}
      </div>
    </div>
  );
}
