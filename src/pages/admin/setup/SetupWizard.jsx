import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { getFormatConfig } from '../../../utils/formatConfig';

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
  const navigate = useNavigate();

  const stepsWithLabels = STEPS.map(s => ({
    ...s,
    label: s.path === 'fixtures' ? (completion.fixturesLabel || s.label) : s.label,
    complete: completion[s.path],
  }));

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
        <NavLink to="/admin/live" className="btn btn-secondary btn-small">
          Go to Live View
        </NavLink>
      </div>
    </div>
  );
}
