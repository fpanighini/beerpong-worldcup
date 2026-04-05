import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const styles = {
  container: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0a',
    color: '#fff',
    fontFamily: 'Oswald, sans-serif',
    overflow: 'hidden',
    padding: 40,
    boxSizing: 'border-box',
  },
  title: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 6,
    color: '#d4af37',
    marginBottom: 40,
  },
  groupsRow: {
    display: 'flex',
    gap: 80,
    width: '100%',
    maxWidth: 1600,
    justifyContent: 'center',
  },
  groupCard: {
    flex: 1,
    maxWidth: 700,
  },
  groupName: {
    fontSize: 32,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#d4af37',
    marginBottom: 16,
    textAlign: 'center',
  },
  headerRow: {
    display: 'flex',
    padding: '8px 12px',
    borderBottom: '2px solid #d4af37',
    fontSize: 18,
    fontWeight: 700,
    color: '#aaa',
    textTransform: 'uppercase',
  },
  row: {
    display: 'flex',
    padding: '10px 12px',
    fontSize: 24,
    borderBottom: '1px solid #222',
    alignItems: 'center',
  },
  qualifying: {
    background: 'rgba(212, 175, 55, 0.12)',
    borderLeft: '4px solid #d4af37',
  },
  pos: { width: 40, textAlign: 'center', fontWeight: 700 },
  team: { flex: 1, fontWeight: 600, paddingLeft: 8 },
  num: { width: 50, textAlign: 'center' },
  pts: { width: 50, textAlign: 'center', fontWeight: 700, color: '#d4af37' },
};

function StandingsTable({ title, standingsData, teamIds, getTeamLabel, showQualifying }) {
  const standingsArr = (standingsData ? Object.values(standingsData) : (teamIds || []).map(tid => ({ teamId: tid })))
    .sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
      if ((b.cup_diff || 0) !== (a.cup_diff || 0)) return (b.cup_diff || 0) - (a.cup_diff || 0);
      return (b.cups_for || 0) - (a.cups_for || 0);
    });

  return (
    <div style={styles.groupCard}>
      <div style={styles.groupName}>{title}</div>
      <div style={styles.headerRow}>
        <span style={styles.pos}>#</span>
        <span style={styles.team}>Team</span>
        <span style={styles.num}>P</span>
        <span style={styles.num}>W</span>
        <span style={styles.num}>D</span>
        <span style={styles.num}>L</span>
        <span style={styles.num}>GF</span>
        <span style={styles.num}>GA</span>
        <span style={styles.num}>GD</span>
        <span style={styles.pts}>Pts</span>
      </div>
      {standingsArr.map((s, i) => (
        <div key={s.teamId} style={{ ...styles.row, ...(showQualifying && i < 2 ? styles.qualifying : {}) }}>
          <span style={styles.pos}>{i + 1}</span>
          <span style={styles.team}>{getTeamLabel(s.teamId)}</span>
          <span style={styles.num}>{s.played || 0}</span>
          <span style={styles.num}>{s.won || 0}</span>
          <span style={styles.num}>{s.drawn || 0}</span>
          <span style={styles.num}>{s.lost || 0}</span>
          <span style={styles.num}>{s.cups_for || 0}</span>
          <span style={styles.num}>{s.cups_against || 0}</span>
          <span style={styles.num}>{(s.cup_diff || 0) > 0 ? `+${s.cup_diff}` : s.cup_diff || 0}</span>
          <span style={styles.pts}>{s.points || 0}</span>
        </div>
      ))}
    </div>
  );
}

export default function TVStandings() {
  const { value: standings, loading: l1 } = useFirebaseValue('standings');
  const { value: groups, loading: l2 } = useFirebaseValue('groups');
  const { value: teams, loading: l3 } = useFirebaseValue('teams');
  const { value: players, loading: l4 } = useFirebaseValue('players');
  const { value: config, loading: l5 } = useFirebaseValue('config');

  if (l1 || l2 || l3 || l4 || l5) return <LoadingSpinner />;

  const format = config?.format || 'groups_knockout';

  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  // Round robin: single standings table
  if (format === 'round_robin') {
    const allTeamIds = teams ? Object.keys(teams) : [];
    return (
      <div style={styles.container}>
        <div style={styles.title}>Standings</div>
        <div style={styles.groupsRow}>
          <StandingsTable
            title="Round Robin"
            standingsData={standings?.overall}
            teamIds={allTeamIds}
            getTeamLabel={getTeamLabel}
            showQualifying={false}
          />
        </div>
      </div>
    );
  }

  // Groups (default)
  const groupEntries = groups ? Object.entries(groups) : [];

  return (
    <div style={styles.container}>
      <div style={styles.title}>Group Standings</div>
      <div style={styles.groupsRow}>
        {groupEntries.map(([groupId, group]) => (
          <StandingsTable
            key={groupId}
            title={group.name || groupId}
            standingsData={standings?.[groupId]}
            teamIds={group.team_ids}
            getTeamLabel={getTeamLabel}
            showQualifying={true}
          />
        ))}
      </div>
    </div>
  );
}
