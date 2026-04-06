import { useState } from 'react';
import { set, get } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { getPhasesForFormat, getNextPhase, PHASE_LABELS } from '../../../utils/formatConfig';
import { populateKnockoutTeams, populateKnockoutFromSemis, populateKnockoutFromQuarters, recalculateAndWriteStandings, recalculateAndWriteRoundRobinStandings } from '../../../utils/tournament';
import { lockPreTournament, resolvePreTournamentBets } from '../../../utils/bettingEngine';
import { calculateAwards } from '../../../utils/awards';
import Modal from '../../../components/ui/Modal';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function TournamentProgress() {
  const { value: config, loading } = useFirebaseValue('config');
  const { value: players } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');

  const [confirmAdvance, setConfirmAdvance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (loading) return <LoadingSpinner />;

  const format = config?.format || 'groups_knockout';
  const phases = getPhasesForFormat(format);
  const currentPhase = config?.phase || 'setup';
  const phaseIndex = phases.indexOf(currentPhase);
  const nextPhase = getNextPhase(format, currentPhase);

  const advancePhase = async () => {
    if (!nextPhase) return;
    setError('');
    setBusy(true);

    try {
      await set(beerpongRef('config/phase'), nextPhase);

      // Phase-specific triggers
      if (nextPhase === 'group_stage' || nextPhase === 'knockout' || nextPhase === 'round_robin') {
        await lockPreTournament().catch(console.warn);
      }

      if (nextPhase === 'finished') {
        const [standingsSnap, matchesSnap, balsSnap] = await Promise.all([
          get(beerpongRef('standings')),
          get(beerpongRef('matches')),
          get(beerpongRef('betting/balances')),
        ]);
        const standingsData = standingsSnap.val();
        const matchesData = matchesSnap.val() || {};
        const bettingBalances = balsSnap.val();

        // Resolve champion bets
        const finalMatch = Object.values(matchesData).find(m => m.stage === 'final' && m.status === 'finished');
        if (finalMatch?.winner_id) {
          await resolvePreTournamentBets('champion', finalMatch.winner_id).catch(console.warn);
        }

        // Resolve top scorer bets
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

        // Resolve group winner bets (only for formats with groups)
        if (format === 'groups_knockout' && standingsData) {
          for (const groupId of ['groupA', 'groupB']) {
            const gs = standingsData[groupId];
            if (gs) {
              const sorted = Object.values(gs).sort((a, b) => (b.points || 0) - (a.points || 0));
              if (sorted[0]) {
                await resolvePreTournamentBets('group_winner', sorted[0].teamId).catch(console.warn);
              }
            }
          }
        }

        // Calculate awards
        await calculateAwards(matchesData, players, teams, bettingBalances).catch(console.warn);
      }
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
      setConfirmAdvance(false);
    }
  };

  const handleRecalculateStandings = async () => {
    setBusy(true);
    setError('');
    try {
      const [matchesSnap, groupsSnap, teamsSnap] = await Promise.all([
        get(beerpongRef('matches')),
        get(beerpongRef('groups')),
        get(beerpongRef('teams')),
      ]);
      const allMatches = matchesSnap.val() || {};
      const freshGroups = groupsSnap.val();
      const freshTeams = teamsSnap.val();
      const allMatchesArr = Object.values(allMatches);

      if (format === 'groups_knockout' && freshGroups) {
        for (const [groupId, group] of Object.entries(freshGroups)) {
          const teamIds = group.team_ids || [];
          await recalculateAndWriteStandings(groupId, allMatchesArr, teamIds);
        }
      } else if (format === 'round_robin' && freshTeams) {
        await recalculateAndWriteRoundRobinStandings(allMatches, Object.keys(freshTeams));
      }
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const handlePopulateKnockout = async () => {
    setBusy(true);
    setError('');
    try {
      const [standingsSnap, matchesSnap] = await Promise.all([
        get(beerpongRef('standings')),
        get(beerpongRef('matches')),
      ]);
      const s = standingsSnap.val();
      const m = matchesSnap.val();
      if (format === 'groups_knockout' && s) {
        await populateKnockoutTeams(s, m);
      }
      await populateKnockoutFromQuarters(m);
      await populateKnockoutFromSemis(m);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        Tournament Progress
      </h4>

      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      <div className="phase-stepper">
        {phases.map((phase, i) => (
          <span
            key={phase}
            className={`phase-step ${phase === currentPhase ? 'active' : ''} ${i < phaseIndex ? 'complete' : ''}`}
          >
            {PHASE_LABELS[phase] || phase}
          </span>
        ))}
      </div>

      <div className="btn-row">
        {nextPhase && (
          <button
            className="btn btn-primary btn-small"
            onClick={() => setConfirmAdvance(true)}
            disabled={busy}
          >
            Advance to {PHASE_LABELS[nextPhase] || nextPhase}
          </button>
        )}

        <button
          className="btn btn-secondary btn-small"
          onClick={handleRecalculateStandings}
          disabled={busy}
        >
          Recalculate Standings
        </button>

        {(format === 'groups_knockout' || format === 'single_elimination') && (
          <button
            className="btn btn-secondary btn-small"
            onClick={handlePopulateKnockout}
            disabled={busy}
          >
            Populate Knockout Teams
          </button>
        )}
      </div>

      {!nextPhase && (
        <p style={{ fontSize: 13, color: 'var(--gold)', marginTop: 8, fontFamily: 'var(--font-heading)' }}>
          Tournament is finished!
        </p>
      )}

      {confirmAdvance && (
        <Modal onClose={() => setConfirmAdvance(false)} title="Advance Phase">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            Advance tournament to "{PHASE_LABELS[nextPhase] || nextPhase}" phase?
            {nextPhase === 'finished' && ' This will resolve all remaining bets and calculate awards.'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={busy} onClick={advancePhase}>
              {busy ? 'Processing...' : 'Confirm'}
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirmAdvance(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
