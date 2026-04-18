import { useState, useCallback, useRef } from 'react';
import { get } from 'firebase/database';
import { useFirebaseValue } from '../../hooks/useFirebase';
import { beerpongRef } from '../../config/firebase';
import { startMatch, sinkCup, undoLastCup, endMatch, pauseTimer, resumeTimer, retroactiveEntry, applyRerack } from '../../utils/matchEngine';
import { countRemaining } from '../../utils/cupLayout';
import { lockMatchBetting, lockPreTournament, resolveMatchBets, writeOdds, writeEloRatings, generateAllUpcomingOdds } from '../../utils/bettingEngine';
import { generateMatchOdds, getTeamElo, updateEloAfterMatch } from '../../utils/oddsEngine';
import { teamLabel, getTeamPlayerIds } from '../../utils/teamUtils';
import {
  recalculateAndWriteStandings, recalculateAndWriteRoundRobinStandings,
  populateKnockoutTeams, populateKnockoutFromSemis, populateKnockoutFromQuarters,
  areAllGroupMatchesFinished, areAllQuarterfinalsFinished,
} from '../../utils/tournament';
import { checkAndAwardBadges, updateStreaks } from '../../utils/badges';
import CupLayout from '../../components/match/CupLayout';
import MatchTimer from '../../components/match/MatchTimer';
import ScoreDisplay from '../../components/match/ScoreDisplay';
import FormationPicker from '../../components/match/FormationPicker';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

function safeStr(val) {
  if (val === null || val === undefined) return '?';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export default function AdminMatches() {
  const { value: matches, loading: matchesLoading } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: config } = useFirebaseValue('config');
  const { value: elo } = useFirebaseValue('elo');
  const { value: groups } = useFirebaseValue('groups');

  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [activeTab, setActiveTab] = useState('live');
  const [pendingCup, setPendingCup] = useState(null);
  const [showRerack, setShowRerack] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [retroMatchId, setRetroMatchId] = useState(null);
  const [retroScore, setRetroScore] = useState({ team1: 0, team2: 0 });
  const [retroStats, setRetroStats] = useState({});

  // Ref to hold post-match processing function (set after early return, called from useCallback)
  const postMatchRef = useRef(null);

  // useCallback MUST be before any early returns (Rules of Hooks)
  const handleTimeUp = useCallback(async () => {
    if (!selectedMatchId) return;
    try {
      await endMatch(selectedMatchId);
      if (postMatchRef.current) await postMatchRef.current(selectedMatchId);
      setSelectedMatchId(null);
    } catch (e) { console.warn('TimeUp error:', e); }
  }, [selectedMatchId]);

  if (matchesLoading) return <LoadingSpinner />;

  const matchList = matches ? Object.entries(matches) : [];
  const selectedMatch = selectedMatchId ? matches?.[selectedMatchId] : null;

  const getPlayerName = (id) => {
    const p = players?.[id];
    return safeStr(p?.nickname || p?.name);
  };

  const getTeamLabel = (teamId) => {
    if (!teamId) return '?';
    return teamLabel(teams?.[teamId], players);
  };

  const upcomingMatches = matchList.filter(([, m]) => m.status === 'upcoming' && m.team1_id && m.team2_id);
  const liveMatches = matchList.filter(([, m]) => m.status === 'live');
  const finishedMatches = matchList.filter(([, m]) => m.status === 'finished').sort((a, b) => (b[1].order || 0) - (a[1].order || 0));

  // Auto-select the live match when there's exactly one
  if (liveMatches.length === 1 && selectedMatchId !== liveMatches[0][0] && !selectedMatch) {
    setSelectedMatchId(liveMatches[0][0]);
  }

  const handleStartMatch = async (matchId) => {
    setError('');
    setBusy(true);
    try {
      const match = matches[matchId];
      const hasTimer = match.stage === 'group' || match.stage === 'round_robin';
      const timerMin = hasTimer ? (config?.timer_default_minutes || 20) : null;
      try {
        // Refresh odds for all upcoming matches (Elo may have changed)
        await generateAllUpcomingOdds(matches, teams, elo);
        await lockMatchBetting(matchId);
        await lockPreTournament(); // Always lock pre-tournament when any match starts
      } catch (e) { console.warn('Betting setup error:', e); }
      await startMatch(matchId, timerMin);
      setSelectedMatchId(matchId);
    } catch (err) {
      setError(safeStr(err?.message || err));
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
        if (postMatchRef.current) await postMatchRef.current(selectedMatchId);
      }
    } catch (err) {
      setError(safeStr(err?.message || err));
    }
  };

  const handleUndo = async () => {
    if (!selectedMatchId) return;
    try {
      await undoLastCup(selectedMatchId);
    } catch (err) {
      setError(safeStr(err?.message || err));
    }
  };

  const postMatchProcessing = postMatchRef.current = async (matchId) => {
    try {
      // Read fresh data from Firebase (not stale React state)
      const [matchSnap, allMatchesSnap, groupsSnap, teamsSnap, eloSnap, configSnap] = await Promise.all([
        get(beerpongRef('matches/' + matchId)),
        get(beerpongRef('matches')),
        get(beerpongRef('groups')),
        get(beerpongRef('teams')),
        get(beerpongRef('elo')),
        get(beerpongRef('config')),
      ]);
      const finishedMatch = matchSnap.val();
      const allMatchesObj = allMatchesSnap.val() || {};
      const freshGroups = groupsSnap.val();
      const freshTeams = teamsSnap.val();
      const freshElo = eloSnap.val();
      const freshConfig = configSnap.val();
      const format = freshConfig?.format || 'groups_knockout';

      if (!finishedMatch || !freshTeams) return;

      // Resolve bets
      await resolveMatchBets(matchId, finishedMatch, freshTeams, players).catch(e => console.warn('Bet resolution error:', e));

      // Update Elo and refresh odds for upcoming matches
      if (freshElo) {
        const newElo = updateEloAfterMatch(freshElo, finishedMatch, freshTeams);
        await writeEloRatings(newElo).catch(e => console.warn('Elo update error:', e));
        await generateAllUpcomingOdds(allMatchesObj, freshTeams, newElo).catch(e => console.warn('Odds refresh error:', e));
      }

      // Recalculate standings for group matches
      if (finishedMatch.group_id && freshGroups) {
        const groupTeamIds = freshGroups[finishedMatch.group_id]?.team_ids || [];
        const allMatchesArr = Object.values(allMatchesObj);
        await recalculateAndWriteStandings(finishedMatch.group_id, allMatchesArr, groupTeamIds)
          .catch(e => console.warn('Standings error:', e));

        // Auto-populate knockout teams when all group matches are done
        if (areAllGroupMatchesFinished(allMatchesObj)) {
          const standingsSnap = await get(beerpongRef('standings'));
          const freshStandings = standingsSnap.val();
          if (freshStandings) {
            await populateKnockoutTeams(freshStandings, allMatchesObj)
              .catch(e => console.warn('Knockout population error:', e));
          }
        }
      }

      // Recalculate standings for round-robin matches
      if (finishedMatch.stage === 'round_robin') {
        const allTeamIds = Object.keys(freshTeams);
        await recalculateAndWriteRoundRobinStandings(allMatchesObj, allTeamIds)
          .catch(e => console.warn('RR standings error:', e));
      }

      // Auto-populate semis after quarterfinals
      if (finishedMatch.stage === 'quarterfinal' && areAllQuarterfinalsFinished(allMatchesObj)) {
        await populateKnockoutFromQuarters(allMatchesObj)
          .catch(e => console.warn('QF→Semi population error:', e));
      }

      // Auto-populate final/3rd after semifinals
      if (finishedMatch.stage === 'semifinal') {
        await populateKnockoutFromSemis(allMatchesObj)
          .catch(e => console.warn('Semi→Final population error:', e));
      }

      // Badges and streaks
      await checkAndAwardBadges(matchId, finishedMatch, freshTeams, config).catch(e => console.warn('Badge error:', e));
      await updateStreaks(finishedMatch).catch(e => console.warn('Streak error:', e));
    } catch (e) {
      console.warn('Post-match processing error:', e);
    }
  };

  const handleEndMatch = async () => {
    if (!selectedMatchId) return;
    try {
      await endMatch(selectedMatchId);
      await postMatchProcessing(selectedMatchId);
      setConfirmEnd(false);
      setSelectedMatchId(null);
    } catch (err) {
      setError(safeStr(err?.message || err));
    }
  };

  const handleRerack = async (formationKey) => {
    if (!showRerack || !selectedMatchId) return;
    try {
      await applyRerack(selectedMatchId, showRerack, formationKey);
    } catch (err) {
      setError(safeStr(err?.message || err));
    }
  };

  const handleRetroSubmit = async () => {
    if (!retroMatchId) return;
    setError('');
    setBusy(true);
    try {
      await retroactiveEntry(retroMatchId, retroScore, retroStats);
      await postMatchProcessing(retroMatchId);
      setRetroMatchId(null);
      setRetroScore({ team1: 0, team2: 0 });
      setRetroStats({});
    } catch (err) {
      setError(safeStr(err?.message || err));
    } finally {
      setBusy(false);
    }
  };

  const getAttackingPlayers = (side) => {
    if (!selectedMatch) return [];
    const attackingTeamId = side === 'team1' ? selectedMatch.team2_id : selectedMatch.team1_id;
    const team = teams?.[attackingTeamId];
    if (!team) return [];
    return getTeamPlayerIds(team).map((pid) => ({ id: pid, name: getPlayerName(pid) }));
  };

  return (
    <div>
      <h3 style={{ marginBottom: 16, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1 }}>
        Match Scoring
      </h3>

      {error ? <p className="form-error" style={{ marginBottom: 12 }}>{String(error)}</p> : null}

      <div className="tab-buttons">
        <button className={'tab-btn' + (activeTab === 'live' ? ' active' : '')} onClick={() => setActiveTab('live')}>
          Live Scoring
        </button>
        <button className={'tab-btn' + (activeTab === 'retro' ? ' active' : '')} onClick={() => setActiveTab('retro')}>
          Retroactive Entry
        </button>
      </div>

      {activeTab === 'live' ? (
        selectedMatch && selectedMatch.status === 'live' ? (
          <div className="scoring-interface">
            <ScoreDisplay
              team1Name={getTeamLabel(selectedMatch.team1_id)}
              team2Name={getTeamLabel(selectedMatch.team2_id)}
              score={selectedMatch.score}
              status="live"
            />

            {selectedMatch.timer ? (
              <MatchTimer
                timer={selectedMatch.timer}
                isAdmin={true}
                onPause={() => pauseTimer(selectedMatchId)}
                onResume={() => resumeTimer(selectedMatchId)}
                onTimeUp={handleTimeUp}
              />
            ) : null}

            <div className="scoring-table">
              <div className="scoring-side">
                <span className="scoring-side-label">{getTeamLabel(selectedMatch.team1_id) + "'s cups"}</span>
                <CupLayout
                  cups={selectedMatch.cups?.team1}
                  onCupTap={(idx) => handleCupTap('team1', idx)}
                  interactive={true}
                  flipped={true}
                  activeCup={pendingCup?.side === 'team1' ? pendingCup.cupIndex : null}
                  formation={selectedMatch.rerack?.team1?.formation || null}
                  cupMap={selectedMatch.rerack?.team1?.cupMap || null}
                />
                <button className="btn btn-small btn-secondary" onClick={() => setShowRerack('team1')}>
                  {'Re-rack (' + countRemaining(selectedMatch.cups?.team1) + ' left)'}
                </button>
              </div>

              <div className="scoring-side">
                <span className="scoring-side-label">{getTeamLabel(selectedMatch.team2_id) + "'s cups"}</span>
                <CupLayout
                  cups={selectedMatch.cups?.team2}
                  onCupTap={(idx) => handleCupTap('team2', idx)}
                  interactive={true}
                  activeCup={pendingCup?.side === 'team2' ? pendingCup.cupIndex : null}
                  formation={selectedMatch.rerack?.team2?.formation || null}
                  cupMap={selectedMatch.rerack?.team2?.cupMap || null}
                />
                <button className="btn btn-small btn-secondary" onClick={() => setShowRerack('team2')}>
                  {'Re-rack (' + countRemaining(selectedMatch.cups?.team2) + ' left)'}
                </button>
              </div>
            </div>

            {pendingCup ? (
              <div className="player-selector-overlay">
                <div className="player-selector-prompt">Who scored?</div>
                <div className="player-selector-buttons">
                  {getAttackingPlayers(pendingCup.side).map((p) => (
                    <button key={p.id} className="player-selector-btn" onClick={() => handlePlayerSelect(p.id)}>
                      {String(p.name)}
                    </button>
                  ))}
                </div>
                <button className="player-selector-cancel" onClick={() => setPendingCup(null)}>Cancel</button>
              </div>
            ) : null}

            {!pendingCup && selectedMatch.player_stats && (
              <div style={{ display: 'flex', gap: 24, justifyContent: 'center', margin: '12px 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                {Object.entries(selectedMatch.player_stats)
                  .filter(([, s]) => s.cups_scored > 0)
                  .sort((a, b) => b[1].cups_scored - a[1].cups_scored)
                  .map(([pid, s]) => (
                    <span key={pid}>{getPlayerName(pid)}: <strong style={{ color: 'var(--gold)' }}>{s.cups_scored}</strong></span>
                  ))}
              </div>
            )}

            {!pendingCup && (
              <div className="scoring-footer">
                <button className="btn btn-secondary" onClick={handleUndo}>Undo</button>
                <button className="btn btn-danger" onClick={() => setConfirmEnd(true)}>End Match</button>
              </div>
            )}
          </div>
        ) : (
          <div>
            {liveMatches.length > 0 ? (
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>LIVE MATCHES</p>
                <div className="match-selector">
                  {liveMatches.map(([id, m]) => (
                    <div
                      key={id}
                      className={'match-selector-item' + (selectedMatchId === id ? ' selected' : '')}
                      onClick={() => setSelectedMatchId(id)}
                    >
                      <span className="match-selector-teams">
                        {getTeamLabel(m.team1_id) + ' vs ' + getTeamLabel(m.team2_id)}
                      </span>
                      <span className="match-badge match-status-live">LIVE</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>UPCOMING MATCHES</p>
            {upcomingMatches.length === 0 ? (
              <p className="empty-state">No upcoming matches. Generate fixtures in Tournament config.</p>
            ) : (
              <div className="match-selector">
                {upcomingMatches.sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).map(([id, m]) => (
                  <div key={id} className="match-selector-item">
                    <span className="match-selector-teams">
                      {getTeamLabel(m.team1_id) + ' vs ' + getTeamLabel(m.team2_id)}
                    </span>
                    <button className="btn btn-small btn-primary" onClick={() => handleStartMatch(id)} disabled={busy}>
                      Start
                    </button>
                  </div>
                ))}
              </div>
            )}

          {finishedMatches.length > 0 ? (
            <div style={{ marginTop: 20 }}>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>FINISHED MATCHES ({finishedMatches.length})</p>
              <div className="match-selector">
                {finishedMatches.slice(0, 10).map(([id, m]) => (
                  <div key={id} className="match-selector-item" style={{ opacity: 0.6 }}>
                    <span className="match-selector-teams">
                      {getTeamLabel(m.team1_id) + ' ' + (m.score?.team1 || 0) + '-' + (m.score?.team2 || 0) + ' ' + getTeamLabel(m.team2_id)}
                    </span>
                    <span className="match-badge match-status-finished">DONE</span>
                  </div>
                ))}
                {finishedMatches.length > 10 ? (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    ...and {finishedMatches.length - 10} more
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
          </div>
        )
      ) : null}

      {activeTab === 'retro' ? (
        <div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            Enter results for matches not tracked live.
          </p>
          <div className="match-selector" style={{ marginBottom: 16 }}>
            {upcomingMatches.map(([id, m]) => (
              <div
                key={id}
                className={'match-selector-item' + (retroMatchId === id ? ' selected' : '')}
                onClick={() => {
                  setRetroMatchId(id);
                  const t1 = teams?.[m.team1_id];
                  const t2 = teams?.[m.team2_id];
                  const stats = {};
                  for (const pid of getTeamPlayerIds(t1)) stats[pid] = { cups_scored: 0 };
                  for (const pid of getTeamPlayerIds(t2)) stats[pid] = { cups_scored: 0 };
                  setRetroStats(stats);
                }}
              >
                <span className="match-selector-teams">
                  {getTeamLabel(m.team1_id) + ' vs ' + getTeamLabel(m.team2_id)}
                </span>
              </div>
            ))}
          </div>

          {retroMatchId && matches[retroMatchId] ? (
            <div className="retro-form">
              <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)' }}>
                Score
              </h4>
              <div className="form-row">
                <label>{getTeamLabel(matches[retroMatchId].team1_id)}</label>
                <input type="number" min={0} max={6} value={retroScore.team1}
                  onChange={(e) => setRetroScore((s) => ({ ...s, team1: Number(e.target.value) }))} />
              </div>
              <div className="form-row">
                <label>{getTeamLabel(matches[retroMatchId].team2_id)}</label>
                <input type="number" min={0} max={6} value={retroScore.team2}
                  onChange={(e) => setRetroScore((s) => ({ ...s, team2: Number(e.target.value) }))} />
              </div>

              <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, color: 'var(--text-secondary)', marginTop: 12 }}>
                Individual Cups
              </h4>
              {Object.keys(retroStats).map((playerId) => (
                <div key={playerId} className="form-row">
                  <label>{getPlayerName(playerId)}</label>
                  <input type="number" min={0} max={6}
                    value={retroStats[playerId]?.cups_scored || 0}
                    onChange={(e) => setRetroStats((s) => ({
                      ...s,
                      [playerId]: { cups_scored: Number(e.target.value) },
                    }))} />
                </div>
              ))}

              <button className="btn btn-primary" onClick={handleRetroSubmit} disabled={busy} style={{ marginTop: 12 }}>
                {busy ? 'Saving...' : 'Save Result'}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showRerack && selectedMatch ? (
        <FormationPicker
          remainingCups={countRemaining(selectedMatch.cups?.[showRerack])}
          onSelect={handleRerack}
          onClose={() => setShowRerack(null)}
        />
      ) : null}

      {confirmEnd ? (
        <Modal onClose={() => setConfirmEnd(false)} title="End Match">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            End this match with the current score?
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-danger" onClick={handleEndMatch}>End Match</button>
            <button className="btn btn-secondary" onClick={() => setConfirmEnd(false)}>Cancel</button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
