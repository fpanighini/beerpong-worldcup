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

  const middleCols = [
    { key: 'played', label: 'P' },
    { key: 'won', label: 'W' },
    { key: 'drawn', label: 'D' },
    { key: 'lost', label: 'L' },
    { key: 'cups_for', label: 'GF' },
    { key: 'cups_against', label: 'GA' },
  ];

  return (
    <div className="group-table">
      <h3 className="group-table-title">{groupName}</h3>
      <div className="gt-wrapper">
        {/* Fixed left: # + Team */}
        <div className="gt-fixed-left">
          <div className="gt-header-cell gt-pos">#</div>
          {sorted.map((s, i) => (
            <div key={s.teamId} className={'gt-cell gt-pos' + (i < 2 ? ' gt-qualifying' : '')}>
              {i + 1}
            </div>
          ))}
        </div>
        <div className="gt-fixed-left gt-team-col">
          <div className="gt-header-cell">Team</div>
          {sorted.map((s, i) => (
            <div key={s.teamId} className={'gt-cell' + (i < 2 ? ' gt-qualifying' : '')}>
              <Link to={'/teams/' + s.teamId} className="gt-team-link">{getTeamLabel(s.teamId)}</Link>
            </div>
          ))}
        </div>

        {/* Scrollable middle: P W D L GF GA */}
        <div className="gt-scroll-middle">
          {middleCols.map((col) => (
            <div key={col.key} className="gt-scroll-col">
              <div className="gt-header-cell gt-num">{col.label}</div>
              {sorted.map((s, i) => (
                <div key={s.teamId} className={'gt-cell gt-num' + (i < 2 ? ' gt-qualifying' : '')}>
                  {s[col.key] || 0}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Fixed right: GD + Pts */}
        <div className="gt-fixed-right">
          <div className="gt-header-cell gt-num">GD</div>
          {sorted.map((s, i) => (
            <div key={s.teamId} className={'gt-cell gt-num' + (i < 2 ? ' gt-qualifying' : '')}>
              {s.cup_diff > 0 ? '+' + s.cup_diff : s.cup_diff || 0}
            </div>
          ))}
        </div>
        <div className="gt-fixed-right">
          <div className="gt-header-cell gt-num gt-pts">Pts</div>
          {sorted.map((s, i) => (
            <div key={s.teamId} className={'gt-cell gt-num gt-pts' + (i < 2 ? ' gt-qualifying' : '')}>
              {s.points || 0}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
