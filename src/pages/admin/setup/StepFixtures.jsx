import { useState } from 'react';
import { get, remove, update } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import {
  drawGroups, generateGroupFixtures, generateKnockoutFixtures,
  writeGroupDraw, writeFixtures,
  generateRoundRobinFixtures, generateSingleEliminationBracket,
} from '../../../utils/tournament';
import { generateAllUpcomingOdds } from '../../../utils/bettingEngine';
import { getFormatConfig } from '../../../utils/formatConfig';
import { teamLabel } from '../../../utils/teamUtils';
import Modal from '../../../components/ui/Modal';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function StepFixtures() {
  const { value: config, loading: configLoading } = useFirebaseValue('config');
  const { value: teams, loading: teamsLoading } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: groups } = useFirebaseValue('groups');
  const { value: matches } = useFirebaseValue('matches');

  const [confirmAction, setConfirmAction] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // For single elimination seeding, track ordered team IDs
  const [seedOrder, setSeedOrder] = useState(null);

  if (configLoading || teamsLoading) return <LoadingSpinner />;

  const format = config?.format || 'groups_knockout';
  const formatConfig = getFormatConfig(format);
  const teamList = teams ? Object.entries(teams) : [];
  const matchList = matches ? Object.entries(matches) : [];

  const getTeamLabel = (teamId) => {
    return teamLabel(teams?.[teamId], players);
  };

  // ---- Groups+Knockout handlers ----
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

  const handleGenerateGroupsKnockout = async () => {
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
      // Generate odds for all matches with known teams
      const [matchSnap, eloSnap] = await Promise.all([get(beerpongRef('matches')), get(beerpongRef('elo'))]);
      await generateAllUpcomingOdds(matchSnap.val(), teams, eloSnap.val());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  // ---- Single Elimination handler ----
  const handleGenerateSingleElimination = async () => {
    setError('');
    setBusy(true);
    try {
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));
      await remove(beerpongRef('groups'));
      const orderedTeamIds = seedOrder || teamList.map(([id]) => id);
      const bracket = generateSingleEliminationBracket(orderedTeamIds, 1);
      await writeFixtures(bracket);
      const [matchSnap, eloSnap] = await Promise.all([get(beerpongRef('matches')), get(beerpongRef('elo'))]);
      await generateAllUpcomingOdds(matchSnap.val(), teams, eloSnap.val());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  // ---- Round Robin handler ----
  const handleGenerateRoundRobin = async () => {
    setError('');
    setBusy(true);
    try {
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));
      await remove(beerpongRef('groups'));
      const allTeamIds = teamList.map(([id]) => id);
      const fixtures = generateRoundRobinFixtures(allTeamIds, 1);
      await writeFixtures(fixtures);
      const [matchSnap, eloSnap] = await Promise.all([get(beerpongRef('matches')), get(beerpongRef('elo'))]);
      await generateAllUpcomingOdds(matchSnap.val(), teams, eloSnap.val());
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

  const sortedGroupMatches = matchList
    .filter(([, m]) => m.stage === 'group')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  const sortedRRMatches = matchList
    .filter(([, m]) => m.stage === 'round_robin')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  const knockoutMatches = matchList
    .filter(([, m]) => m.stage !== 'group' && m.stage !== 'round_robin')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  // Initialize seed order from team list if not set
  const currentSeedOrder = seedOrder || teamList.map(([id]) => id);

  const moveSeed = (index, direction) => {
    const arr = [...currentSeedOrder];
    const target = index + direction;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    setSeedOrder(arr);
  };

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        {formatConfig.fixturesLabel}
      </h4>

      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      {/* ============ GROUPS + KNOCKOUT ============ */}
      {format === 'groups_knockout' && (
        <>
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
                        {groupId === 'groupA' ? '\u2192' : '\u2190'}
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {sortedGroupMatches.length > 0 && (
            <>
              <h5 style={{ marginTop: 20, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', color: 'var(--text-secondary)', fontSize: 13 }}>
                Group Fixtures ({sortedGroupMatches.length} matches)
              </h5>
              <div className="fixture-list">
                {sortedGroupMatches.map(([id, match], index) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {getTeamLabel(match.team1_id)} vs {getTeamLabel(match.team2_id)}
                    </span>
                    <span className="fixture-round">R{match.round} &middot; {match.group_id === 'groupA' ? 'A' : 'B'}</span>
                    <div className="fixture-controls">
                      {index > 0 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedGroupMatches[index - 1][0], sortedGroupMatches[index - 1][1].order)}>
                          &uarr;
                        </button>
                      )}
                      {index < sortedGroupMatches.length - 1 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedGroupMatches[index + 1][0], sortedGroupMatches[index + 1][1].order)}>
                          &darr;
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
              <div className="fixture-list">
                {knockoutMatches.map(([id, match]) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {match.team1_id ? getTeamLabel(match.team1_id) : match.team1_source} vs {match.team2_id ? getTeamLabel(match.team2_id) : match.team2_source}
                    </span>
                    <span className="fixture-round">{match.stage}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* ============ SINGLE ELIMINATION ============ */}
      {format === 'single_elimination' && (
        <>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            Order teams by seed (1 = strongest). Seed 1 plays the lowest seed, etc.
          </p>
          <div className="fixture-list">
            {currentSeedOrder.map((teamId, index) => (
              <div key={teamId} className="fixture-item">
                <span className="fixture-order">#{index + 1}</span>
                <span className="fixture-teams">{getTeamLabel(teamId)}</span>
                <div className="fixture-controls">
                  {index > 0 && <button onClick={() => moveSeed(index, -1)}>&uarr;</button>}
                  {index < currentSeedOrder.length - 1 && <button onClick={() => moveSeed(index, 1)}>&darr;</button>}
                </div>
              </div>
            ))}
          </div>
          <div className="btn-row">
            <button
              className="btn btn-primary btn-small"
              onClick={() => setConfirmAction('generate_fixtures')}
              disabled={busy || teamList.length < 2}
            >
              {matchList.length > 0 ? 'Regenerate Bracket' : 'Generate Bracket'}
            </button>
          </div>

          {knockoutMatches.length > 0 && (
            <>
              <h5 style={{ marginTop: 20, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', color: 'var(--text-secondary)', fontSize: 13 }}>
                Bracket ({knockoutMatches.length} matches)
              </h5>
              <div className="fixture-list">
                {knockoutMatches.map(([id, match]) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {match.team1_id ? getTeamLabel(match.team1_id) : (match.team1_source || 'TBD')} vs {match.team2_id ? getTeamLabel(match.team2_id) : (match.team2_source || 'TBD')}
                    </span>
                    <span className="fixture-round">{match.stage}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* ============ ROUND ROBIN ============ */}
      {format === 'round_robin' && (
        <>
          <div className="btn-row">
            <button
              className="btn btn-primary btn-small"
              onClick={() => setConfirmAction('generate_fixtures')}
              disabled={busy || teamList.length < 2}
            >
              {matchList.length > 0 ? 'Regenerate Fixtures' : 'Generate Fixtures'}
            </button>
          </div>

          {sortedRRMatches.length > 0 && (
            <>
              <h5 style={{ marginTop: 12, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', color: 'var(--text-secondary)', fontSize: 13 }}>
                Fixtures ({sortedRRMatches.length} matches)
              </h5>
              <div className="fixture-list">
                {sortedRRMatches.map(([id, match], index) => (
                  <div key={id} className="fixture-item">
                    <span className="fixture-order">#{match.order}</span>
                    <span className="fixture-teams">
                      {getTeamLabel(match.team1_id)} vs {getTeamLabel(match.team2_id)}
                    </span>
                    <span className="fixture-round">R{match.round}</span>
                    <div className="fixture-controls">
                      {index > 0 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedRRMatches[index - 1][0], sortedRRMatches[index - 1][1].order)}>
                          &uarr;
                        </button>
                      )}
                      {index < sortedRRMatches.length - 1 && (
                        <button onClick={() => swapMatchOrder(id, match.order, sortedRRMatches[index + 1][0], sortedRRMatches[index + 1][1].order)}>
                          &darr;
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Confirm Modal */}
      {confirmAction && (
        <Modal onClose={() => setConfirmAction(null)} title="Confirm Action">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            {confirmAction === 'group_draw' && 'This will clear existing groups and matches. Draw new groups?'}
            {confirmAction === 'generate_fixtures' && 'This will clear existing matches. Generate new fixtures?'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => {
                if (confirmAction === 'group_draw') handleGroupDraw();
                if (confirmAction === 'generate_fixtures') {
                  if (format === 'groups_knockout') handleGenerateGroupsKnockout();
                  else if (format === 'single_elimination') handleGenerateSingleElimination();
                  else if (format === 'round_robin') handleGenerateRoundRobin();
                }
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
