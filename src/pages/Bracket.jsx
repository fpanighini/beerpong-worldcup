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

  return (
    <div className="page-bracket">
      <h2 className="page-title">BRACKET</h2>

      {(groupAStandings.length > 0 || groupBStandings.length > 0) ? (
        <div className="bracket-groups">
          {groupAStandings.length > 0 && (
            <GroupTable
              groupName={groups?.groupA?.name || 'Group A'}
              standings={groupAStandings}
              teams={teams}
              players={players}
            />
          )}
          {groupBStandings.length > 0 && (
            <GroupTable
              groupName={groups?.groupB?.name || 'Group B'}
              standings={groupBStandings}
              teams={teams}
              players={players}
            />
          )}
        </div>
      ) : (
        <p className="empty-state">Group standings will appear once matches are played.</p>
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
