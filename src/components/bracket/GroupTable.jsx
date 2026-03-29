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
      <div className="gt-scroll-container">
        <table className="gt-table">
          <thead>
            <tr>
              <th className="gt-th gt-sticky-left gt-col-pos">#</th>
              <th className="gt-th gt-sticky-left gt-col-team" style={{ left: 32 }}>Team</th>
              <th className="gt-th gt-col-num">P</th>
              <th className="gt-th gt-col-num">W</th>
              <th className="gt-th gt-col-num">D</th>
              <th className="gt-th gt-col-num">L</th>
              <th className="gt-th gt-col-num">GF</th>
              <th className="gt-th gt-col-num">GA</th>
              <th className="gt-th gt-sticky-right gt-col-num" style={{ right: 44 }}>GD</th>
              <th className="gt-th gt-sticky-right gt-col-pts" style={{ right: 0 }}>Pts</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((s, i) => (
              <tr key={s.teamId} className={i < 2 ? 'gt-qualifying-row' : ''}>
                <td className="gt-td gt-sticky-left gt-col-pos">{i + 1}</td>
                <td className="gt-td gt-sticky-left gt-col-team" style={{ left: 32 }}>
                  <Link to={'/teams/' + s.teamId} className="gt-team-link">{getTeamLabel(s.teamId)}</Link>
                </td>
                <td className="gt-td gt-col-num">{s.played || 0}</td>
                <td className="gt-td gt-col-num">{s.won || 0}</td>
                <td className="gt-td gt-col-num">{s.drawn || 0}</td>
                <td className="gt-td gt-col-num">{s.lost || 0}</td>
                <td className="gt-td gt-col-num">{s.cups_for || 0}</td>
                <td className="gt-td gt-col-num">{s.cups_against || 0}</td>
                <td className="gt-td gt-sticky-right gt-col-num" style={{ right: 44 }}>
                  {s.cup_diff > 0 ? '+' + s.cup_diff : s.cup_diff || 0}
                </td>
                <td className="gt-td gt-sticky-right gt-col-pts" style={{ right: 0 }}>
                  {s.points || 0}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
