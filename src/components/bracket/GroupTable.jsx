import { Link } from 'react-router-dom';

export default function GroupTable({ groupName, standings = [], teams, players }) {
  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return p1 + ' & ' + p2;
  };

  const sorted = [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.cup_diff !== a.cup_diff) return b.cup_diff - a.cup_diff;
    return b.cups_for - a.cups_for;
  });

  return (
    <div className="group-table">
      <h3 className="group-table-title">{groupName}</h3>
      <div className="standings-table">
        <div className="standings-header">
          <span className="st-pos">#</span>
          <span className="st-team">Team</span>
          <span className="st-num st-hide-mobile">P</span>
          <span className="st-num st-hide-mobile">W</span>
          <span className="st-num st-hide-mobile">D</span>
          <span className="st-num st-hide-mobile">L</span>
          <span className="st-num st-hide-mobile">GF</span>
          <span className="st-num st-hide-mobile">GA</span>
          <span className="st-num">GD</span>
          <span className="st-num st-pts">Pts</span>
        </div>
        {sorted.map((s, i) => (
          <div key={s.teamId} className={'standings-row' + (i < 2 ? ' standings-qualifying' : '')}>
            <span className="st-pos">{i + 1}</span>
            <span className="st-team">
              <Link to={'/teams/' + s.teamId}>{getTeamLabel(s.teamId)}</Link>
            </span>
            <span className="st-num st-hide-mobile">{s.played || 0}</span>
            <span className="st-num st-hide-mobile">{s.won || 0}</span>
            <span className="st-num st-hide-mobile">{s.drawn || 0}</span>
            <span className="st-num st-hide-mobile">{s.lost || 0}</span>
            <span className="st-num st-hide-mobile">{s.cups_for || 0}</span>
            <span className="st-num st-hide-mobile">{s.cups_against || 0}</span>
            <span className="st-num">{s.cup_diff > 0 ? '+' + s.cup_diff : s.cup_diff || 0}</span>
            <span className="st-num st-pts">{s.points || 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
