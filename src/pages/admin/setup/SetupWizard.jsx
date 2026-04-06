import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { set, remove } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { getFormatConfig } from '../../../utils/formatConfig';
import Modal from '../../../components/ui/Modal';

const STEPS = [
  { path: 'format', label: 'Format', number: 1 },
  { path: 'players', label: 'Players', number: 2 },
  { path: 'teams', label: 'Teams', number: 3 },
  { path: 'fixtures', label: 'Fixtures', number: 4 },
  { path: 'betting', label: 'Betting', number: 5 },
];

function useStepCompletion() {
  const { value: config } = useFirebaseValue('config');
  const { value: players } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');
  const { value: matches } = useFirebaseValue('matches');
  const { value: balances } = useFirebaseValue('betting/balances');
  const { value: odds } = useFirebaseValue('betting/odds');

  const format = config?.format || 'groups_knockout';
  const formatConfig = getFormatConfig(format);

  return {
    format: !!config?.format,
    players: players && Object.keys(players).length >= 4,
    teams: teams && Object.keys(teams).length >= 2,
    fixtures: matches && Object.keys(matches).length > 0,
    betting: !!balances && !!odds?.pre_tournament,
    fixturesLabel: formatConfig.fixturesLabel,
  };
}

export default function SetupWizard() {
  const completion = useStepCompletion();
  const [showReset, setShowReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const stepsWithLabels = STEPS.map(s => ({
    ...s,
    label: s.path === 'fixtures' ? (completion.fixturesLabel || s.label) : s.label,
    complete: completion[s.path],
  }));

  const handleResetTournament = async () => {
    setResetting(true);
    try {
      // Clear all tournament data but keep players and admin config
      await Promise.all([
        remove(beerpongRef('teams')),
        remove(beerpongRef('groups')),
        remove(beerpongRef('matches')),
        remove(beerpongRef('standings')),
        remove(beerpongRef('elo')),
        remove(beerpongRef('betting')),
        remove(beerpongRef('awards')),
        remove(beerpongRef('badges')),
        remove(beerpongRef('streaks')),
        remove(beerpongRef('ceremony')),
        set(beerpongRef('config/phase'), 'setup'),
        set(beerpongRef('config/champion_pair'), null),
      ]);
    } catch (e) {
      console.warn('Reset error:', e);
    } finally {
      setResetting(false);
      setShowReset(false);
    }
  };

  return (
    <div>
      {/* Step indicator */}
      <div className="phase-stepper" style={{ marginBottom: 16 }}>
        {stepsWithLabels.map((step) => (
          <NavLink
            key={step.path}
            to={`/admin/setup/${step.path}`}
            className={({ isActive }) =>
              `phase-step ${isActive ? 'active' : ''} ${step.complete ? 'complete' : ''}`
            }
            style={{ textDecoration: 'none', cursor: 'pointer' }}
          >
            {step.number}. {step.label}
          </NavLink>
        ))}
      </div>

      {/* Step content */}
      <div className="admin-content">
        <Outlet />
      </div>

      {/* Bottom nav */}
      <div className="wizard-nav">
        <button className="btn btn-danger btn-small" onClick={() => setShowReset(true)}>
          Reset Tournament
        </button>
        <NavLink to="/admin/live" className="btn btn-secondary btn-small">
          Go to Live View
        </NavLink>
      </div>

      {showReset && (
        <Modal onClose={() => setShowReset(false)} title="Reset Tournament">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            This will clear ALL tournament data: teams, groups, matches, standings, betting, awards, badges, and streaks. Players will be kept. This cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-danger" onClick={handleResetTournament} disabled={resetting}>
              {resetting ? 'Resetting...' : 'Reset Everything'}
            </button>
            <button className="btn btn-secondary" onClick={() => setShowReset(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
