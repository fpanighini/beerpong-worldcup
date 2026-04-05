import { Link } from 'react-router-dom';

const SOURCE_LABELS = {
  groupA_1: '1st Group A',
  groupA_2: '2nd Group A',
  groupB_1: '1st Group B',
  groupB_2: '2nd Group B',
  semi1_winner: 'Winner Semi 1',
  semi2_winner: 'Winner Semi 2',
  semi1_loser: 'Loser Semi 1',
  semi2_loser: 'Loser Semi 2',
  qf1_winner: 'Winner QF 1',
  qf2_winner: 'Winner QF 2',
  qf3_winner: 'Winner QF 3',
  qf4_winner: 'Winner QF 4',
  seed_1: 'Seed 1',
  seed_2: 'Seed 2',
  seed_3: 'Seed 3',
  seed_4: 'Seed 4',
  seed_5: 'Seed 5',
  seed_6: 'Seed 6',
  seed_7: 'Seed 7',
  seed_8: 'Seed 8',
};

export default function KnockoutBracket({ matches = {}, teams, players }) {
  const matchList = Object.entries(matches);
  const quarters = matchList.filter(([, m]) => m.stage === 'quarterfinal').sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const semis = matchList.filter(([, m]) => m.stage === 'semifinal').sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const thirdPlace = matchList.find(([, m]) => m.stage === 'third_place');
  const final = matchList.find(([, m]) => m.stage === 'final');

  const hasQuarters = quarters.length > 0;

  const getTeamLabel = (teamId, fallback = 'TBD') => {
    if (!teamId) return fallback;
    const team = teams?.[teamId];
    if (!team) return fallback;
    if (team.name && typeof team.name === 'string' && team.name.length > 0) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return p1 + ' & ' + p2;
  };

  const getSourceLabel = (source) => SOURCE_LABELS[source] || 'TBD';

  const renderMatch = (entry, label) => {
    if (!entry) return null;
    const [id, match] = entry;
    const team1Display = match.team1_id ? getTeamLabel(match.team1_id) : getSourceLabel(match.team1_source);
    const team2Display = match.team2_id ? getTeamLabel(match.team2_id) : getSourceLabel(match.team2_source);
    const hasTeams = match.team1_id || match.team2_id;

    const stageClass = match.stage === 'final' ? ' bracket-final' : '';

    const content = (
      <div className={'bracket-match' + (match.status === 'live' ? ' bracket-live' : '') + stageClass}>
        <div className="bracket-label">{label}</div>
        <div className="bracket-team">
          <span>{team1Display}</span>
          <span className="bracket-score">{match.status !== 'upcoming' ? (match.score?.team1 || 0) : ''}</span>
        </div>
        <div className="bracket-team">
          <span>{team2Display}</span>
          <span className="bracket-score">{match.status !== 'upcoming' ? (match.score?.team2 || 0) : ''}</span>
        </div>
        {match.status === 'live' ? <span className="bracket-live-badge">LIVE</span> : null}
      </div>
    );

    return hasTeams ? (
      <Link to={'/matches/' + id} className="bracket-match-link">{content}</Link>
    ) : (
      <div className="bracket-match-link">{content}</div>
    );
  };

  return (
    <div className="knockout-bracket">
      {hasQuarters && (
        <div className="bracket-column bracket-quarters">
          <h4 className="bracket-round-title">Quarterfinals</h4>
          {quarters.map((entry, i) => renderMatch(entry, 'QF ' + (i + 1)))}
        </div>
      )}

      <div className="bracket-column bracket-semis">
        <h4 className="bracket-round-title">Semifinals</h4>
        {semis[0] ? renderMatch(semis[0], 'Semi 1') : null}
        {semis[1] ? renderMatch(semis[1], 'Semi 2') : null}
      </div>

      <div className="bracket-column bracket-finals">
        <h4 className="bracket-round-title">Final</h4>
        {renderMatch(final, 'Final')}
        <div style={{ marginTop: 16 }}>
          <h4 className="bracket-round-title">3rd Place</h4>
          {renderMatch(thirdPlace, '3rd Place')}
        </div>
      </div>
    </div>
  );
}
