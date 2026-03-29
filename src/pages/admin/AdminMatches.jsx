import { useState, useCallback } from 'react';
import { get } from 'firebase/database';
import { useFirebaseValue } from '../../hooks/useFirebase';
import { beerpongRef } from '../../config/firebase';
import { startMatch, sinkCup, undoLastCup, endMatch, pauseTimer, resumeTimer, retroactiveEntry, applyRerack } from '../../utils/matchEngine';
import { countRemaining } from '../../utils/cupLayout';
import { lockMatchBetting, resolveMatchBets, writeOdds, writeEloRatings } from '../../utils/bettingEngine';
import { generateMatchOdds, getTeamElo, updateEloAfterMatch } from '../../utils/oddsEngine';
import { recalculateAndWriteStandings } from '../../utils/tournament';
import { checkAndAwardBadges, updateStreaks } from '../../utils/badges';
import CupLayout from '../../components/match/CupLayout';
import MatchTimer from '../../components/match/MatchTimer';
import ScoreDisplay from '../../components/match/ScoreDisplay';
import FormationPicker from '../../components/match/FormationPicker';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

export default function AdminMatches() {
  const { value: matches, loading: matchesLoading } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: config } = useFirebaseValue('config');
  const { value: elo } = useFirebaseValue('elo');
  const { value: groups } = useFirebaseValue('groups');

  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [activeTab, setActiveTab] = useState('live');
  const [pendingCup, setPendingCup] = useState(null); // {side, cupIndex}
  const [showRerack, setShowRerack] = useState(null); // 'team1' or 'team2'
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Retro entry state
  const [retroMatchId, setRetroMatchId] = useState(null);
  const [retroScore, setRetroScore] = useState({ team1: 0, team2: 0 });
  const [retroStats, setRetroStats] = useState({});

  if (matchesLoading) return <LoadingSpinner />;

  const matchList = matches ? Object.entries(matches) : [];
  const selectedMatch = selectedMatchId && matches?.[selectedMatchId];

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    return `${getPlayerName(team.player1_id)} & ${getPlayerName(team.player2_id)}`;
  };

  const upcomingMatches = matchList.filter(([, m]) => m.status === 'upcoming' && m.team1_id && m.team2_id);
  const liveMatches = matchList.filter(([, m]) => m.status === 'live');

  // ---- Match actions ----
  const handleStartMatch = async (matchId) => {
    setError('');
    setBusy(true);
    try {
      const match = matches[matchId];
      const timerMin = match.stage === 'group' ? (config?.timer_default_minutes || 20) : null;

      // Generate and write match odds, then lock betting
      try {
        const t1 = teams?.[match.team1_id];
        const t2 = teams?.[match.team2_id];
        if (t1 && t2 && elo) {
          const t1Elo = getTeamElo(elo[t1.player1_id] || 1000, elo[t1.player2_id] || 1000);
          const t2Elo = getTeamElo(elo[t2.player1_id] || 1000, elo[t2.player2_id] || 1000);
          const mOdds = generateMatchOdds(t1Elo, t2Elo, match.stage === 'group',
            [t1.player1_id, t1.player2_id], [t2.player1_id, t2.player2_id], elo);
          await writeOdds(`match/${matchId}`, mOdds);
        }
        await lockMatchBetting(matchId);
      } catch {}

      await startMatch(matchId, timerMin);
      setSelectedMatchId(matchId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCupTap = (side, cupIndex) => {
    setPendingCup({ side, cupIndex });
  };

  const handlePlayerSelect = async (playerId) => {
    if (!pendingCup || !selectedMatchId) return;
    setError('');
    try {
      const allSunk = await sinkCup(selectedMatchId, pendingCup.side, pendingCup.cupIndex, playerId);
      setPendingCup(null);
      if (allSunk) {
        await endMatch(selectedMatchId);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUndo = async () => {
    if (!selectedMatchId) return;
    try {
      await undoLastCup(selectedMatchId);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEndMatch = async () => {
    if (!selectedMatchId) return;
    try {
      await endMatch(selectedMatchId);

      // Post-match processing: resolve bets, update Elo, standings, badges
      try {
        const finishedMatch = (await get(beerpongRef(`matches/${selectedMatchId}`))).val();
        if (finishedMatch && teams) {
          await resolveMatchBets(selectedMatchId, finishedMatch, teams, players);
          if (elo) {
            const newElo = updateEloAfterMatch(elo, finishedMatch, teams);
            await writeEloRatings(newElo);
          }
          if (finishedMatch.group_id && groups) {
            const groupTeamIds = groups[finishedMatch.group_id]?.team_ids || [];
            const allMatches = Object.values(matches || {});
            await recalculateAndWriteStandings(finishedMatch.group_id, allMatches, groupTeamIds);
          }
          await checkAndAwardBadges(selectedMatchId, finishedMatch, teams, config);
          await updateStreaks(finishedMatch);
        }
      } catch {}

      setConfirmEnd(false);
      setSelectedMatchId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTimeUp = useCallback(async () => {
    if (!selectedMatchId) return;
    try {
      await endMatch(selectedMatchId);
      // Post-match processing (best-effort)
      try {
        const finishedMatch = (await get(beerpongRef(`matches/${selectedMatchId}`))).val();
        if (finishedMatch && teams) {
          await resolveMatchBets(selectedMatchId, finishedMatch, teams, players);
          if (elo) {
            const newElo = updateEloAfterMatch(elo, finishedMatch, teams);
            await writeEloRatings(newElo);
          }
          if (finishedMatch.group_id && groups) {
            const groupTeamIds = groups[finishedMatch.group_id]?.team_ids || [];
            await recalculateAndWriteStandings(finishedMatch.group_id, Object.values(matches || {}), groupTeamIds);
          }
          await checkAndAwardBadges(selectedMatchId, finishedMatch, teams, config);
          await updateStreaks(finishedMatch);
        }
      } catch {}
      setSelectedMatchId(null);
    } catch {}
  }, [selectedMatchId, teams, players, elo, groups, matches, config]);

  const handleRerack = async (formationKey) => {
    if (!showRerack || !selectedMatchId) return;
    try {
      await applyRerack(selectedMatchId, showRerack, formationKey);
    } catch (err) {
      setError(err.message);
    }
  };

  // ---- Retroactive entry ----
  const handleRetroSubmit = async () => {
    if (!retroMatchId) return;
    setError('');
    setBusy(true);
    try {
      await retroactiveEntry(retroMatchId, retroScore, retroStats);
      setRetroMatchId(null);
      setRetroScore({ team1: 0, team2: 0 });
      setRetroStats({});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ---- Get attacking team's players ----
  const getAttackingPlayers = (side) => {
    if (!selectedMatch) return [];
    // side = whose cups were tapped (defending side)
    // attacking team = the other team
    const attackingTeamId = side === 'team1' ? selectedMatch.team2_id : selectedMatch.team1_id;
    const team = teams?.[attackingTeamId];
    if (!team) return [];
    return [
      { id: team.player1_id, name: getPlayerName(team.player1_id) },
      { id: team.player2_id, name: getPlayerName(team.player2_id) },
    ];
  };

  return (
    <div>
      <h3 style={{ marginBottom: 16, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1 }}>
        Match Scoring
      </h3>

      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      <div className="tab-buttons">
        <button className={`tab-btn ${activeTab === 'live' ? 'active' : ''}`} onClick={() => setActiveTab('live')}>
          Live Scoring
        </button>
        <button className={`tab-btn ${activeTab === 'retro' ? 'active' : ''}`} onClick={() => setActiveTab('retro')}>
          Retroactive Entry
        </button>
      </div>

      {activeTab === 'live' && (
        <>
          {/* Live match scoring */}
          {selectedMatch?.status === 'live' ? (
            <div className="scoring-interface">
              <ScoreDisplay
                team1Name={getTeamLabel(selectedMatch.team1_id)}
                team2Name={getTeamLabel(selectedMatch.team2_id)}
                score={selectedMatch.score}
                status="live"
              />

              {selectedMatch.timer && (
                <MatchTimer
                  timer={selectedMatch.timer}
                  isAdmin
                  onPause={() => pauseTimer(selectedMatchId)}
                  onResume={() => resumeTimer(selectedMatchId)}
                  onTimeUp={handleTimeUp}
                />
              )}

              <div className="scoring-table">
                <div className="scoring-side">
                  <span className="scoring-side-label">{getTeamLabel(selectedMatch.team1_id)}'s cups</span>
                  <CupLayout
                    cups={selectedMatch.cups?.team1}
                    onCupTap={(idx) => handleCupTap('team1', idx)}
                    interactive
                    flipped
                    activeCup={pendingCup?.side === 'team1' ? pendingCup.cupIndex : null}
                  />
                  <button className="btn btn-small btn-secondary" onClick={() => setShowRerack('team1')}>
                    Re-rack ({countRemaining(selectedMatch.cups?.team1)} left)
                  </button>
                </div>

                <div className="scoring-side">
                  <span className="scoring-side-label">{getTeamLabel(selectedMatch.team2_id)}'s cups</span>
                  <CupLayout
                    cups={selectedMatch.cups?.team2}
                    onCupTap={(idx) => handleCupTap('team2', idx)}
                    interactive
                    activeCup={pendingCup?.side === 'team2' ? pendingCup.cupIndex : null}
                  />
                  <button className="btn btn-small btn-secondary" onClick={() => setShowRerack('team2')}>
                    Re-rack ({countRemaining(selectedMatch.cups?.team2)} left)
                  </button>
                </div>
              </div>

              {/* Player selector when cup is tapped */}
              {pendingCup && (
                <div className="player-selector">
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 8 }}>Who scored?</span>
                  {getAttackingPlayers(pendingCup.side).map((p) => (
                    <button key={p.id} onClick={() => handlePlayerSelect(p.id)}>
                      {p.name}
                    </button>
                  ))}
                  <button onClick={() => setPendingCup(null)} style={{ color: 'var(--text-muted)' }}>Cancel</button>
                </div>
              )}

              <div className="scoring-footer">
                <button className="btn btn-secondary" onClick={handleUndo}>Undo</button>
                <button className="btn btn-danger" onClick={() => setConfirmEnd(true)}>End Match</button>
              </div>
            </div>
          ) : (
            <>
              {/* Match selector */}
              {liveMatches.length > 0 && (
                <>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>LIVE MATCHES</p>
                  <div className="match-selector">
                    {liveMatches.map(([id, m]) => (
                      <div
                        key={id}
                        className={`match-selector-item ${selectedMatchId === id ? 'selected' : ''}`}
                        onClick={() => setSelectedMatchId(id)}
                      >
                        <span className="match-selector-teams">
                          {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)}
                        </span>
                        <span className="match-badge match-status-live">LIVE</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>UPCOMING MATCHES</p>
              {upcomingMatches.length === 0 ? (
                <p className="empty-state">No upcoming matches. Generate fixtures in Tournament config.</p>
              ) : (
                <div className="match-selector">
                  {upcomingMatches.sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).map(([id, m]) => (
                    <div key={id} className="match-selector-item">
                      <span className="match-selector-teams">
                        {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)}
                      </span>
                      <button className="btn btn-small btn-primary" onClick={() => handleStartMatch(id)} disabled={busy}>
                        Start
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {activeTab === 'retro' && (
        <div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            Enter results for matches not tracked live.
          </p>
          <div className="match-selector" style={{ marginBottom: 16 }}>
            {upcomingMatches.map(([id, m]) => (
              <div
                key={id}
                className={`match-selector-item ${retroMatchId === id ? 'selected' : ''}`}
                onClick={() => {
                  setRetroMatchId(id);
                  const t1 = teams?.[m.team1_id];
                  const t2 = teams?.[m.team2_id];
                  setRetroStats({
                    ...(t1 && { [t1.player1_id]: { cups_scored: 0 }, [t1.player2_id]: { cups_scored: 0 } }),
                    ...(t2 && { [t2.player1_id]: { cups_scored: 0 }, [t2.player2_id]: { cups_scored: 0 } }),
                  });
                }}
              >
                <span className="match-selector-teams">
                  {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)}
                </span>
              </div>
            ))}
          </div>

          {retroMatchId && matches[retroMatchId] && (
            <div className="retro-form">
              <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)' }}>
                Score
              </h4>
              <div className="form-row">
                <label>{getTeamLabel(matches[retroMatchId].team1_id)}</label>
                <input
                  type="number" min={0} max={6}
                  value={retroScore.team1}
                  onChange={(e) => setRetroScore((s) => ({ ...s, team1: Number(e.target.value) }))}
                />
              </div>
              <div className="form-row">
                <label>{getTeamLabel(matches[retroMatchId].team2_id)}</label>
                <input
                  type="number" min={0} max={6}
                  value={retroScore.team2}
                  onChange={(e) => setRetroScore((s) => ({ ...s, team2: Number(e.target.value) }))}
                />
              </div>

              <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)', marginTop: 12 }}>
                Individual Cups
              </h4>
              {Object.keys(retroStats).map((playerId) => (
                <div key={playerId} className="form-row">
                  <label>{getPlayerName(playerId)}</label>
                  <input
                    type="number" min={0} max={6}
                    value={retroStats[playerId]?.cups_scored || 0}
                    onChange={(e) => setRetroStats((s) => ({
                      ...s,
                      [playerId]: { cups_scored: Number(e.target.value) },
                    }))}
                  />
                </div>
              ))}

              <button className="btn btn-primary" onClick={handleRetroSubmit} disabled={busy} style={{ marginTop: 12 }}>
                {busy ? 'Saving...' : 'Save Result'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Formation picker modal */}
      {showRerack && selectedMatch && (
        <FormationPicker
          remainingCups={countRemaining(selectedMatch.cups?.[showRerack])}
          onSelect={handleRerack}
          onClose={() => setShowRerack(null)}
        />
      )}

      {/* End match confirmation */}
      {confirmEnd && (
        <Modal onClose={() => setConfirmEnd(false)} title="End Match">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            End this match with the current score?
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-danger" onClick={handleEndMatch}>End Match</button>
            <button className="btn btn-secondary" onClick={() => setConfirmEnd(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
