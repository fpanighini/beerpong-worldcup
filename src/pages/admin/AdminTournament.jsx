import { useState } from 'react';
import { set, update, remove } from 'firebase/database';
import { beerpongRef } from '../../config/firebase';
import { useFirebaseValue } from '../../hooks/useFirebase';
import { get } from 'firebase/database';
import {
  drawTeams, drawGroups, generateGroupFixtures, generateKnockoutFixtures,
  writeTeamDraw, writeGroupDraw, writeFixtures, populateKnockoutTeams, populateKnockoutFromSemis,
} from '../../utils/tournament';
import { lockPreTournament, resolvePreTournamentBets } from '../../utils/bettingEngine';
import { calculateAwards } from '../../utils/awards';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const PHASES = ['setup', 'ceremony', 'group_stage', 'knockout', 'finished'];
const PHASE_LABELS = {
  setup: 'Setup',
  ceremony: 'Ceremony',
  group_stage: 'Group Stage',
  knockout: 'Knockout',
  finished: 'Finished',
};

export default function AdminTournament() {
  const { value: config, loading: configLoading } = useFirebaseValue('config');
  const { value: players, loading: playersLoading } = useFirebaseValue('players');
  const { value: teams, loading: teamsLoading } = useFirebaseValue('teams');
  const { value: groups } = useFirebaseValue('groups');
  const { value: matches } = useFirebaseValue('matches');

  const [confirmAction, setConfirmAction] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState({});

  const toggleSection = (key) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  if (configLoading || playersLoading || teamsLoading) return <LoadingSpinner />;

  const currentPhase = config?.phase || 'setup';
  const phaseIndex = PHASES.indexOf(currentPhase);
  const playerList = players ? Object.entries(players) : [];
  const teamList = teams ? Object.entries(teams) : [];
  const matchList = matches ? Object.entries(matches) : [];

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    return `${getPlayerName(team.player1_id)} & ${getPlayerName(team.player2_id)}`;
  };

  // ---- Config handlers ----
  const updateConfig = async (field, value) => {
    try {
      await set(beerpongRef(`config/${field}`), value);
    } catch (err) {
      setError(err.message);
    }
  };

  const advancePhase = async () => {
    const nextPhase = PHASES[phaseIndex + 1];
    if (!nextPhase) return;

    await updateConfig('phase', nextPhase);

    // Phase-specific triggers
    try {
      if (nextPhase === 'group_stage') {
        await lockPreTournament();
      }
      if (nextPhase === 'finished') {
        // Resolve pre-tournament bets
        const standingsSnap = await get(beerpongRef('standings'));
        const standingsData = standingsSnap.val();
        const matchesSnap = await get(beerpongRef('matches'));
        const matchesData = matchesSnap.val() || {};
        const balsSnap = await get(beerpongRef('betting/balances'));
        const bettingBalances = balsSnap.val();

        // Find winners for each pre-tournament bet type
        const finalMatch = Object.values(matchesData).find(m => m.stage === 'final' && m.status === 'finished');
        if (finalMatch?.winner_id) {
          await resolvePreTournamentBets('champion', finalMatch.winner_id).catch(console.warn);
        }
        // Top scorer
        const playerCups = {};
        for (const m of Object.values(matchesData)) {
          if (m.status !== 'finished') continue;
          for (const [pid, stats] of Object.entries(m.player_stats || {})) {
            playerCups[pid] = (playerCups[pid] || 0) + (stats.cups_scored || 0);
          }
        }
        const topScorer = Object.entries(playerCups).sort((a, b) => b[1] - a[1])[0];
        if (topScorer) {
          await resolvePreTournamentBets('top_scorer', topScorer[0]).catch(console.warn);
        }
        // Group winners
        for (const groupId of ['groupA', 'groupB']) {
          const gs = standingsData?.[groupId];
          if (gs) {
            const sorted = Object.values(gs).sort((a, b) => (b.points || 0) - (a.points || 0));
            if (sorted[0]) {
              await resolvePreTournamentBets('group_winner', sorted[0].teamId).catch(console.warn);
            }
          }
        }
        // Calculate awards
        await calculateAwards(matchesData, players, teams, bettingBalances).catch(console.warn);
      }
    } catch (e) {
      console.warn('Phase advance trigger error:', e);
    }

    setConfirmAction(null);
  };

  // ---- Team Draw ----
  const handleTeamDraw = async () => {
    setError('');
    setBusy(true);
    try {
      // Clear existing teams, groups, matches
      await remove(beerpongRef('teams'));
      await remove(beerpongRef('groups'));
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));

      const championPair = config?.champion_pair || null;
      const playerIds = Object.keys(players);
      const drawnTeams = drawTeams(playerIds, championPair);
      await writeTeamDraw(drawnTeams);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  // ---- Group Draw ----
  const handleGroupDraw = async () => {
    setError('');
    setBusy(true);
    try {
      await remove(beerpongRef('groups'));
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));

      const teamsForDraw = teamList.map(([id, t]) => ({ id, is_champion_pair: t.is_champion_pair }));
      const { groupA, groupB } = drawGroups(teamsForDraw);
      await writeGroupDraw(groupA, groupB);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  // ---- Move team between groups ----
  const moveTeam = async (teamId, fromGroup, toGroup) => {
    if (!groups) return;
    const from = groups[fromGroup]?.team_ids ? [...groups[fromGroup].team_ids] : [];
    const to = groups[toGroup]?.team_ids ? [...groups[toGroup].team_ids] : [];

    const idx = from.indexOf(teamId);
    if (idx === -1) return;
    from.splice(idx, 1);
    to.push(teamId);

    await update(beerpongRef(''), {
      [`groups/${fromGroup}/team_ids`]: from,
      [`groups/${toGroup}/team_ids`]: to,
      [`teams/${teamId}/group_id`]: toGroup,
    });
  };

  // ---- Generate Fixtures ----
  const handleGenerateFixtures = async () => {
    setError('');
    setBusy(true);
    try {
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));

      const groupATeams = groups?.groupA?.team_ids || [];
      const groupBTeams = groups?.groupB?.team_ids || [];

      const fixturesA = generateGroupFixtures(groupATeams, 'groupA', 1);
      const fixturesB = generateGroupFixtures(groupBTeams, 'groupB', fixturesA.length + 1);
      const knockout = generateKnockoutFixtures(fixturesA.length + fixturesB.length + 1);

      await writeFixtures([...fixturesA, ...fixturesB, ...knockout]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  // ---- Reorder fixtures ----
  const swapMatchOrder = async (matchId1, order1, matchId2, order2) => {
    await update(beerpongRef(''), {
      [`matches/${matchId1}/order`]: order2,
      [`matches/${matchId2}/order`]: order1,
    });
  };

  // ---- Update team name ----
  const updateTeamName = async (teamId, name) => {
    await update(beerpongRef(`teams/${teamId}`), { name });
  };

  // ---- Sorted matches ----
  const sortedMatches = matchList
    .filter(([, m]) => m.stage === 'group')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  const knockoutMatches = matchList.filter(([, m]) => m.stage !== 'group');

  return (
    <div>
      <h3 style={{ marginBottom: 16, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1 }}>
        Tournament Configuration
      </h3>

      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      {/* Section 1: Format & Config */}
      <div className="admin-section">
        <h4 className="collapsible" onClick={() => toggleSection('format')}>
          Format & Settings
          <span className={'collapse-arrow' + (collapsed.format ? ' collapsed' : '')}>▼</span>
        </h4>
        {collapsed.format ? null : <>
        <div className="admin-section-row">
          <label>Format</label>
          <select
            value={config?.format || 'groups_knockout'}
            onChange={(e) => updateConfig('format', e.target.value)}
          >
            <option value="groups_knockout">2 Groups + Knockout</option>
            <option value="round_robin">Full Round Robin</option>
            <option value="single_elimination">Single Elimination</option>
          </select>
        </div>
        <div className="admin-section-row">
          <label>Timer (min)</label>
          <input
            type="number"
            value={config?.timer_default_minutes || 20}
            onChange={(e) => updateConfig('timer_default_minutes', Number(e.target.value))}
            min={5}
            max={60}
            style={{ width: 80 }}
          />
        </div>
        </>}
      </div>

      {/* Section 2: Phase Control */}
      <div className="admin-section">
        <h4 className="collapsible" onClick={() => toggleSection('phase')}>
          Tournament Phase
          <span className={'collapse-arrow' + (collapsed.phase ? ' collapsed' : '')}>▼</span>
        </h4>
        {collapsed.phase ? null : <>
        <div className="phase-stepper">
          {PHASES.map((phase, i) => (
            <span
              key={phase}
              className={`phase-step ${phase === currentPhase ? 'active' : ''} ${i < phaseIndex ? 'complete' : ''}`}
            >
              {PHASE_LABELS[phase]}
            </span>
          ))}
        </div>
        <div className="btn-row">
          <button
            className="btn btn-primary btn-small"
            disabled={phaseIndex >= PHASES.length - 1}
            onClick={() => setConfirmAction('advance_phase')}
          >
            Advance to {PHASE_LABELS[PHASES[phaseIndex + 1]] || '—'}
          </button>
        </div>
        </>}
      </div>

      {/* Section 3: Champion Pair & Team Draw */}
      <div className="admin-section">
        <h4 className="collapsible" onClick={() => toggleSection('draw')}>
          Team Draw {teamList.length > 0 ? '(' + teamList.length + ' teams)' : ''}
          <span className={'collapse-arrow' + (collapsed.draw ? ' collapsed' : '')}>▼</span>
        </h4>
        {collapsed.draw ? null : <>
        <div className="admin-section-row">
          <label>Champion 1</label>
          <select
            value={config?.champion_pair?.player1Id || ''}
            onChange={(e) => updateConfig('champion_pair', {
              ...config?.champion_pair,
              player1Id: e.target.value,
            })}
          >
            <option value="">— Select —</option>
            {playerList.map(([id, p]) => (
              <option key={id} value={id}>{p.nickname || p.name}</option>
            ))}
          </select>
        </div>
        <div className="admin-section-row">
          <label>Champion 2</label>
          <select
            value={config?.champion_pair?.player2Id || ''}
            onChange={(e) => updateConfig('champion_pair', {
              ...config?.champion_pair,
              player2Id: e.target.value,
            })}
          >
            <option value="">— Select —</option>
            {playerList.map(([id, p]) => (
              <option key={id} value={id}>{p.nickname || p.name}</option>
            ))}
          </select>
        </div>
        <div className="btn-row">
          <button
            className="btn btn-primary btn-small"
            onClick={() => setConfirmAction('team_draw')}
            disabled={playerList.length < 2 || busy}
          >
            {teamList.length > 0 ? 'Redraw Teams' : 'Draw Teams'}
          </button>
        </div>

        {teamList.length > 0 && (
          <div className="draw-result">
            {teamList.map(([id, team]) => (
              <div key={id} className="draw-team-pair">
                <span className="team-players">
                  {getPlayerName(team.player1_id)} & {getPlayerName(team.player2_id)}
                  {team.is_champion_pair && <span className="champion-badge" style={{ marginLeft: 8 }}>CHAMPS</span>}
                </span>
                <input
                  className="team-name-input"
                  placeholder="Team name"
                  defaultValue={team.name || ''}
                  onBlur={(e) => updateTeamName(id, e.target.value)}
                />
              </div>
            ))}
          </div>
        )}
        </>}
      </div>

      {/* Section 4: Group Draw & Fixtures */}
      {teamList.length > 0 && (
        <div className="admin-section">
          <h4 className="collapsible" onClick={() => toggleSection('groups')}>
            Groups & Fixtures
            <span className={'collapse-arrow' + (collapsed.groups ? ' collapsed' : '')}>▼</span>
          </h4>
          {collapsed.groups ? null : <>
          <div className="btn-row">
            <button
              className="btn btn-primary btn-small"
              onClick={() => setConfirmAction('group_draw')}
              disabled={busy}
            >
              {groups ? 'Redraw Groups' : 'Draw Groups'}
            </button>
            {groups && (
              <button
                className="btn btn-secondary btn-small"
                onClick={() => setConfirmAction('generate_fixtures')}
                disabled={busy}
              >
                {matchList.length > 0 ? 'Regenerate Fixtures' : 'Generate Fixtures'}
              </button>
            )}
          </div>

          {groups && (
            <div className="group-columns">
              {['groupA', 'groupB'].map((groupId) => (
                <div key={groupId} className="group-column">
                  <h5>{groups[groupId]?.name || groupId}</h5>
                  {(groups[groupId]?.team_ids || []).map((teamId) => (
                    <div key={teamId} className="group-team-item">
                      <span>{getTeamLabel(teamId)}</span>
                      <button
                        onClick={() => moveTeam(teamId, groupId, groupId === 'groupA' ? 'groupB' : 'groupA')}
                        title={`Move to ${groupId === 'groupA' ? 'Group B' : 'Group A'}`}
                      >
                        {groupId === 'groupA' ? '→' : '←'}
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {sortedMatches.length > 0 && (
            <>
              <h5 style={{ marginTop: 20, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', color: 'var(--text-secondary)', fontSize: 13 }}>
                Group Fixtures ({sortedMatches.length} matches)
              </h5>
              <div className="fixture-list">
                {sortedMatches.map(([id, match], index) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {getTeamLabel(match.team1_id)} vs {getTeamLabel(match.team2_id)}
                    </span>
                    <span className="fixture-round">R{match.round} &middot; {match.group_id === 'groupA' ? 'A' : 'B'}</span>
                    <div className="fixture-controls">
                      {index > 0 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedMatches[index - 1][0], sortedMatches[index - 1][1].order)}>
                          ↑
                        </button>
                      )}
                      {index < sortedMatches.length - 1 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedMatches[index + 1][0], sortedMatches[index + 1][1].order)}>
                          ↓
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {knockoutMatches.length > 0 && (
            <>
              <h5 style={{ marginTop: 20, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', color: 'var(--text-secondary)', fontSize: 13 }}>
                Knockout Fixtures
              </h5>
              <div className="btn-row">
                <button className="btn btn-small btn-primary" onClick={async () => {
                  setBusy(true);
                  try {
                    const [standingsSnap, matchesSnap] = await Promise.all([
                      get(beerpongRef('standings')),
                      get(beerpongRef('matches')),
                    ]);
                    const s = standingsSnap.val();
                    const m = matchesSnap.val();
                    if (s) await populateKnockoutTeams(s, m);
                    await populateKnockoutFromSemis(m);
                  } catch (e) { setError(String(e?.message || e)); }
                  finally { setBusy(false); }
                }} disabled={busy}>
                  Populate Knockout Teams
                </button>
              </div>
              <div className="fixture-list">
                {knockoutMatches.map(([id, match]) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {match.label || `${match.team1_id ? getTeamLabel(match.team1_id) : match.team1_source} vs ${match.team2_id ? getTeamLabel(match.team2_id) : match.team2_source}`}
                    </span>
                    <span className="fixture-round">{match.stage}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          </>}
        </div>
      )}

      {/* TV Controller */}
      <div className="admin-section">
        <h4 className="collapsible" onClick={() => toggleSection('tv')}>
          TV Controller
          <span className={'collapse-arrow' + (collapsed.tv ? ' collapsed' : '')}>▼</span>
        </h4>
        {collapsed.tv ? null : <>
        <div className="admin-section-row">
          <label>View</label>
          <select
            value={config?.tv_current_view || 'welcome'}
            onChange={(e) => set(beerpongRef('ceremony/tv_current_view'), e.target.value)}
          >
            <option value="welcome">— Welcome Screen</option>
            <option value="ceremony">1. Ceremony (Draw Reveal)</option>
            <option value="tale_of_tape">2. Tale of the Tape (Pre-Match)</option>
            <option value="upcoming">3. Up Next (Next Match)</option>
            <option value="match">4. Live Match</option>
            <option value="standings">5. Group Standings</option>
            <option value="bracket">6. Knockout Bracket</option>
            <option value="scorers">7. Top Scorers</option>
            <option value="betting">8. Betting Leaderboard</option>
            <option value="awards">9. Awards Ceremony</option>
          </select>
        </div>
        <div className="admin-section-row">
          <label>Match</label>
          <select onChange={(e) => set(beerpongRef('ceremony/tv_match_id'), e.target.value || null)}>
            <option value="">— Select match —</option>
            {matchList.filter(([, m]) => m.status === 'live' || m.status === 'upcoming').map(([id, m]) => (
              <option key={id} value={id}>
                {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)} ({m.status})
              </option>
            ))}
          </select>
        </div>
        <div className="admin-section-row">
          <label>Tape Team 1</label>
          <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team1_id'), e.target.value || null)}>
            <option value="">— Select —</option>
            {teamList.map(([id]) => (
              <option key={id} value={id}>{getTeamLabel(id)}</option>
            ))}
          </select>
        </div>
        <div className="admin-section-row">
          <label>Tape Team 2</label>
          <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team2_id'), e.target.value || null)}>
            <option value="">— Select —</option>
            {teamList.map(([id]) => (
              <option key={id} value={id}>{getTeamLabel(id)}</option>
            ))}
          </select>
        </div>
        <div className="admin-section-row">
          <label>Ceremony Step</label>
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button className="btn btn-small btn-secondary" onClick={() => {
              const snap = config?.ceremony_step || 0;
              set(beerpongRef('ceremony/step'), Math.max(0, snap - 1));
            }}>Prev</button>
            <span style={{ padding: '6px 12px', fontFamily: 'var(--font-heading)', color: 'var(--gold)' }}>
              Step {config?.ceremony_step || 0}
            </span>
            <button className="btn btn-small btn-primary" onClick={() => {
              const snap = config?.ceremony_step || 0;
              set(beerpongRef('ceremony/step'), Math.min(6, snap + 1));
            }}>Next</button>
            <button className="btn btn-small btn-secondary" onClick={() => {
              const idx = config?.ceremony_player_index || 0;
              set(beerpongRef('ceremony/current_player_index'), idx + 1);
            }}>Next Player</button>
            <button className="btn btn-small btn-secondary" onClick={() => {
              const idx = config?.ceremony_pair_index || 0;
              set(beerpongRef('ceremony/current_pair_index'), idx + 1);
            }}>Next Pair</button>
            <button className="btn btn-small btn-secondary" onClick={() => {
              const idx = config?.ceremony_group_index || 0;
              set(beerpongRef('ceremony/current_group_reveal_index'), idx + 1);
            }}>Next Group Team</button>
          </div>
        </div>
        </>}
      </div>

      {/* Confirm Modal */}
      {confirmAction && (
        <Modal
          onClose={() => setConfirmAction(null)}
          title="Confirm Action"
        >
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            {confirmAction === 'advance_phase' && `Advance tournament to "${PHASE_LABELS[PHASES[phaseIndex + 1]]}" phase?`}
            {confirmAction === 'team_draw' && 'This will clear existing teams, groups, and matches. Draw new teams?'}
            {confirmAction === 'group_draw' && 'This will clear existing groups and matches. Draw new groups?'}
            {confirmAction === 'generate_fixtures' && 'This will clear existing matches. Generate new fixtures?'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => {
                if (confirmAction === 'advance_phase') advancePhase();
                if (confirmAction === 'team_draw') handleTeamDraw();
                if (confirmAction === 'group_draw') handleGroupDraw();
                if (confirmAction === 'generate_fixtures') handleGenerateFixtures();
              }}
            >
              {busy ? 'Processing...' : 'Confirm'}
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirmAction(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
