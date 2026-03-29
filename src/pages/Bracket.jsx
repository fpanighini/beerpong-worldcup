import { useFirebaseValue } from '../hooks/useFirebase';
import GroupTable from '../components/bracket/GroupTable';
import KnockoutBracket from '../components/bracket/KnockoutBracket';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Bracket() {
  const { value: standings, loading: standingsLoading } = useFirebaseValue('standings');
  const { value: matches } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: groups } = useFirebaseValue('groups');

  if (standingsLoading) return <LoadingSpinner />;

  const knockoutMatches = matches
    ? Object.fromEntries(Object.entries(matches).filter(([, m]) => m.stage !== 'group'))
    : {};

  const groupAStandings = standings?.groupA ? Object.values(standings.groupA) : [];
  const groupBStandings = standings?.groupB ? Object.values(standings.groupB) : [];

  // Build standings from groups even if no matches played yet
  const groupATeams = groups?.groupA?.team_ids || [];
  const groupBTeams = groups?.groupB?.team_ids || [];

  const buildEmptyStandings = (teamIds) => teamIds.map((tid) => ({
    teamId: tid, played: 0, won: 0, drawn: 0, lost: 0,
    cups_for: 0, cups_against: 0, cup_diff: 0, points: 0,
  }));

  const displayStandingsA = groupAStandings.length > 0 ? groupAStandings : buildEmptyStandings(groupATeams);
  const displayStandingsB = groupBStandings.length > 0 ? groupBStandings : buildEmptyStandings(groupBTeams);

  const hasGroups = groupATeams.length > 0 || groupBTeams.length > 0;

  return (
    <div className="page-bracket">
      <h2 className="page-title">BRACKET</h2>

      {hasGroups ? (
        <div className="bracket-groups">
          {displayStandingsA.length > 0 && (
            <GroupTable
              groupName={groups?.groupA?.name || 'Group A'}
              standings={displayStandingsA}
              teams={teams}
              players={players}
            />
          )}
          {displayStandingsB.length > 0 && (
            <GroupTable
              groupName={groups?.groupB?.name || 'Group B'}
              standings={displayStandingsB}
              teams={teams}
              players={players}
            />
          )}
        </div>
      ) : (
        <p className="empty-state">Groups will appear once the draw is complete.</p>
      )}

      {Object.keys(knockoutMatches).length > 0 && (
        <>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1, marginTop: 32, marginBottom: 16, color: 'var(--text-primary)' }}>
            Knockout Stage
          </h3>
          <KnockoutBracket matches={knockoutMatches} teams={teams} players={players} />
        </>
      )}
    </div>
  );
}
