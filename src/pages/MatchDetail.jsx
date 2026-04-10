import { useParams, Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import ScoreDisplay from '../components/match/ScoreDisplay';
import CupLayout from '../components/match/CupLayout';
import MatchTimer from '../components/match/MatchTimer';
import BackButton from '../components/ui/BackButton';
import Card from '../components/ui/Card';
import PlayerAvatar from '../components/ui/PlayerAvatar';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function MatchDetail() {
  const { matchId } = useParams();
  const { value: match, loading } = useFirebaseValue(`matches/${matchId}`);
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');

  if (loading) return <LoadingSpinner />;
  if (!match) return <p className="empty-state">Match not found.</p>;

  const team1 = teams?.[match.team1_id];
  const team2 = teams?.[match.team2_id];

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (team, teamId) => {
    if (!team) return match.label || '?';
    if (team.name) return team.name;
    return `${getPlayerName(team.player1_id)} & ${getPlayerName(team.player2_id)}`;
  };

  // Collect per-player stats
  const playerStats = match.player_stats || {};
  const allPlayerIds = [
    ...(team1 ? [team1.player1_id, team1.player2_id] : []),
    ...(team2 ? [team2.player1_id, team2.player2_id] : []),
  ];

  const handleShare = async () => {
    const text = `${getTeamLabel(team1)} ${match.score?.team1 || 0} - ${match.score?.team2 || 0} ${getTeamLabel(team2)} | Farnet Beerpong World Cup 2026`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {}
    } else {
      await navigator.clipboard?.writeText(text);
    }
  };

  return (
    <div className="page-match-detail">
      <BackButton />
      <Card>
        <ScoreDisplay
          team1Name={getTeamLabel(team1)}
          team2Name={getTeamLabel(team2)}
          score={match.score}
          status={match.status}
        />

        {match.timer && match.status === 'live' && (
          <MatchTimer timer={match.timer} />
        )}

        <div className="match-detail-meta">
          <span className={'match-badge match-status-' + (match.status || 'upcoming')}>
            {match.status === 'live' ? '● ' : ''}
            {(match.status || 'upcoming').toUpperCase()}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
            {match.stage === 'group' ? 'Group ' + (match.group_id === 'groupA' ? 'A' : 'B') : (match.stage || '').replace(/_/g, ' ')}
          </span>
        </div>
      </Card>

      {/* Cup layouts (only if match was tracked live) */}
      {match.cups && !match.entered_retroactively && (
        <Card style={{ marginTop: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12, color: 'var(--text-primary)' }}>
            Cup Layout
          </h3>
          <div className="scoring-table">
            <div className="scoring-side">
              <span className="scoring-side-label">{getTeamLabel(team1)}</span>
              <CupLayout cups={match.cups?.team1} flipped formation={match.rerack?.team1?.formation || null} cupMap={match.rerack?.team1?.cupMap || null} />
            </div>
            <div className="scoring-side">
              <span className="scoring-side-label">{getTeamLabel(team2)}</span>
              <CupLayout cups={match.cups?.team2} formation={match.rerack?.team2?.formation || null} cupMap={match.rerack?.team2?.cupMap || null} />
            </div>
          </div>
        </Card>
      )}

      {/* Player stats */}
      <Card style={{ marginTop: 16 }}>
        <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12, color: 'var(--text-primary)' }}>
          Player Stats
        </h3>
        {[
          { team: team1, teamId: match.team1_id },
          { team: team2, teamId: match.team2_id },
        ].filter(t => t.team)
         .sort((a, b) => {
           // Winner always on top
           if (match.winner_id === a.teamId) return -1;
           if (match.winner_id === b.teamId) return 1;
           return 0;
         })
         .map(({ team, teamId }, idx) => {
          const isWinner = match.winner_id === teamId;
          const isLoser = match.winner_id && match.winner_id !== teamId;
          const headerColor = isWinner ? 'var(--win-green)' : isLoser ? 'var(--text-muted)' : 'var(--gold)';
          const cupsColor = isWinner ? 'var(--win-green)' : isLoser ? 'var(--text-muted)' : 'var(--text-primary)';
          const borderColor = isWinner ? 'var(--win-green)' : 'rgba(255,255,255,0.1)';

          return (
            <div key={teamId} style={{ marginBottom: idx === 0 ? 12 : 0 }}>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: headerColor, marginBottom: 6, paddingBottom: 4, borderBottom: '1px solid ' + borderColor }}>
                {getTeamLabel(team)}
              </div>
              <div className="admin-table">
                {[team.player1_id, team.player2_id].map((pid) => (
                  <div key={pid} className="admin-table-row">
                    <div className="admin-table-info" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PlayerAvatar player={players?.[pid]} size={36} />
                      <Link to={'/players/' + pid} className="admin-table-name" style={{ color: isWinner ? 'var(--win-green)' : 'var(--text-accent)' }}>
                        {getPlayerName(pid)}
                      </Link>
                    </div>
                    <span style={{ fontFamily: 'var(--font-heading)', fontSize: 18, color: cupsColor }}>
                      {playerStats[pid]?.cups_scored || 0} cups
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Card>

      {/* Share button */}
      {match.status === 'finished' && (
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <button className="btn btn-primary" onClick={handleShare}>
            Share Result
          </button>
        </div>
      )}
    </div>
  );
}
