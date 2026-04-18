import { useState } from 'react';
import { set } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { teamLabel } from '../../../utils/teamUtils';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

const CEREMONY_STEPS = [
  { key: 0, label: 'Throwback', type: 'static' },
  { key: 1, label: 'Players', type: 'indexed', indexPath: 'ceremony/current_player_index', indexKey: 'current_player_index' },
  { key: 2, label: 'Champions', type: 'static' },
  { key: 3, label: 'Team Draw', type: 'indexed', indexPath: 'ceremony/current_pair_index', indexKey: 'current_pair_index' },
  { key: 4, label: 'Group Draw', type: 'indexed', indexPath: 'ceremony/current_group_reveal_index', indexKey: 'current_group_reveal_index' },
  { key: 5, label: 'Betting Open', type: 'static' },
  { key: 6, label: 'Games Begin', type: 'static' },
];

const MATCHDAY_VIEWS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'match', label: 'Live Match' },
  { value: 'standings', label: 'Standings' },
  { value: 'bracket', label: 'Bracket' },
  { value: 'scorers', label: 'Scorers' },
  { value: 'betting', label: 'Betting' },
];

export default function TVController() {
  const { value: ceremony, loading: l1 } = useFirebaseValue('ceremony');
  const { value: teams, loading: l2 } = useFirebaseValue('teams');
  const { value: players, loading: l3 } = useFirebaseValue('players');
  const { value: matches, loading: l4 } = useFirebaseValue('matches');
  const { value: groups, loading: l5 } = useFirebaseValue('groups');

  const [section, setSection] = useState('matchday');
  const [showTapeOverride, setShowTapeOverride] = useState(false);

  if (l1 || l2 || l3 || l4 || l5) return <LoadingSpinner />;

  const teamList = teams ? Object.entries(teams) : [];
  const matchList = matches ? Object.entries(matches) : [];
  const currentView = ceremony?.tv_current_view || 'welcome';

  const getTeamLabel = (teamId) => {
    return teamLabel(teams?.[teamId], players);
  };

  // ---- Ceremony logic ----
  const currentStep = ceremony?.step || 0;
  const stepDef = CEREMONY_STEPS[currentStep] || CEREMONY_STEPS[0];

  const getCeremonyCount = (step) => {
    if (step === 1) return players ? Object.keys(players).length : 0;
    if (step === 3) return teams ? Object.keys(teams).length : 0;
    if (step === 4) return (groups?.groupA?.team_ids?.length || 0) + (groups?.groupB?.team_ids?.length || 0);
    return 0;
  };

  const getCurrentIndex = (step) => {
    if (step === 1) return ceremony?.current_player_index || 0;
    if (step === 3) return ceremony?.current_pair_index || 0;
    if (step === 4) return ceremony?.current_group_reveal_index || 0;
    return 0;
  };

  const handleCeremonyNext = () => {
    const step = CEREMONY_STEPS[currentStep];
    if (step.type === 'indexed') {
      const count = getCeremonyCount(currentStep);
      const idx = getCurrentIndex(currentStep);
      if (count > 0 && idx < count - 1) {
        set(beerpongRef(step.indexPath), idx + 1);
        return;
      }
    }
    // Advance to next step
    if (currentStep < 6) {
      const nextStepNum = currentStep + 1;
      set(beerpongRef('ceremony/step'), nextStepNum);
      // Reset next step's index to 0 if it's indexed
      const nextStep = CEREMONY_STEPS[nextStepNum];
      if (nextStep?.type === 'indexed') {
        set(beerpongRef(nextStep.indexPath), 0);
      }
    }
  };

  const handleCeremonyBack = () => {
    if (currentStep > 0) {
      const step = CEREMONY_STEPS[currentStep];
      if (step.type === 'indexed') {
        const idx = ceremony?.[step.indexKey] || 0;
        if (idx > 0) {
          // Go to previous item within this step
          set(beerpongRef(step.indexPath), idx - 1);
          return;
        }
        // At first item — go back to previous step
        set(beerpongRef(step.indexPath), 0);
      }
      set(beerpongRef('ceremony/step'), currentStep - 1);
    }
  };

  const handleSectionChange = (newSection) => {
    setSection(newSection);
    if (newSection === 'ceremony') {
      set(beerpongRef('ceremony/tv_current_view'), 'ceremony');
    } else if (newSection === 'awards') {
      set(beerpongRef('ceremony/tv_current_view'), 'awards');
    }
  };

  // ---- Match Day logic ----
  const liveMatch = matchList.find(([, m]) => m.status === 'live');

  const handleViewPill = (view) => {
    set(beerpongRef('ceremony/tv_current_view'), view);
    // Auto-select the live match when switching to match view
    if (view === 'match' && liveMatch) {
      set(beerpongRef('ceremony/tv_match_id'), liveMatch[0]);
    }
  };

  const handlePreMatchHype = () => {
    const upcoming = matchList
      .filter(([, m]) => m.status === 'upcoming' && m.team1_id && m.team2_id)
      .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
    const next = upcoming[0];
    if (next) {
      const [, match] = next;
      set(beerpongRef('ceremony/tv_tale_team1_id'), match.team1_id);
      set(beerpongRef('ceremony/tv_tale_team2_id'), match.team2_id);
    }
    set(beerpongRef('ceremony/tv_current_view'), 'tale_of_tape');
  };

  // ---- Ceremony status text ----
  const getCeremonyStatus = () => {
    if (stepDef.type === 'indexed') {
      const count = getCeremonyCount(currentStep);
      const idx = getCurrentIndex(currentStep);
      return `${stepDef.label} \u2014 ${Math.min(idx + 1, count)} of ${count}`;
    }
    return stepDef.label;
  };

  const isCeremonyDone = currentStep >= 6;
  const upcomingForHype = matchList
    .filter(([, m]) => m.status === 'upcoming' && m.team1_id && m.team2_id)
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        TV Controller
      </h4>

      {/* Section selector */}
      <div className="phase-stepper" style={{ marginBottom: 16 }}>
        {['ceremony', 'matchday', 'awards'].map((s) => (
          <button
            key={s}
            className={`phase-step ${section === s ? 'active' : ''}`}
            onClick={() => handleSectionChange(s)}
            style={{ cursor: 'pointer', border: 'none' }}
          >
            {s === 'ceremony' ? 'Ceremony' : s === 'matchday' ? 'Match Day' : 'Awards'}
          </button>
        ))}
      </div>

      {/* ============ CEREMONY SECTION ============ */}
      {section === 'ceremony' && (
        <div className="admin-section">
          {/* Step progress indicator */}
          <div className="phase-stepper" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            {CEREMONY_STEPS.map((s) => (
              <span
                key={s.key}
                className={`phase-step ${s.key === currentStep ? 'active' : ''} ${s.key < currentStep ? 'complete' : ''}`}
                style={{ fontSize: 10, padding: '4px 8px' }}
              >
                {s.label}
              </span>
            ))}
          </div>

          {/* Status */}
          <p style={{ fontFamily: 'var(--font-heading)', fontSize: 14, color: 'var(--text-primary)', marginBottom: 12, textAlign: 'center' }}>
            {isCeremonyDone ? 'Ceremony Complete' : getCeremonyStatus()}
          </p>

          {/* Controls */}
          <div className="btn-row" style={{ justifyContent: 'center' }}>
            <button
              className="btn btn-secondary"
              onClick={handleCeremonyBack}
              disabled={currentStep === 0}
            >
              &larr; Back
            </button>
            <button
              className="btn btn-primary"
              onClick={handleCeremonyNext}
              disabled={isCeremonyDone}
            >
              Next &rarr;
            </button>
          </div>
        </div>
      )}

      {/* ============ MATCH DAY SECTION ============ */}
      {section === 'matchday' && (
        <div className="admin-section">
          {/* View pills */}
          <div className="phase-stepper" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            {MATCHDAY_VIEWS.map((v) => (
              <button
                key={v.value}
                className={`phase-step ${currentView === v.value ? 'active' : ''}`}
                onClick={() => handleViewPill(v.value)}
                style={{ cursor: 'pointer', border: 'none' }}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Pre-match Hype */}
          <div className="btn-row">
            <button
              className="btn btn-secondary btn-small"
              onClick={handlePreMatchHype}
              disabled={upcomingForHype.length === 0}
            >
              Pre-match Hype
            </button>
            {currentView === 'tale_of_tape' && (
              <button
                className="btn btn-small"
                style={{ fontSize: 11, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
                onClick={() => setShowTapeOverride(!showTapeOverride)}
              >
                {showTapeOverride ? 'Hide override' : 'Override teams'}
              </button>
            )}
          </div>

          {/* Tale of Tape override (collapsed by default) */}
          {currentView === 'tale_of_tape' && showTapeOverride && (
            <>
              <div className="admin-section-row">
                <label>Team 1</label>
                <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team1_id'), e.target.value || null)}>
                  <option value="">-- Select --</option>
                  {teamList.map(([id]) => (
                    <option key={id} value={id}>{getTeamLabel(id)}</option>
                  ))}
                </select>
              </div>
              <div className="admin-section-row">
                <label>Team 2</label>
                <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team2_id'), e.target.value || null)}>
                  <option value="">-- Select --</option>
                  {teamList.map(([id]) => (
                    <option key={id} value={id}>{getTeamLabel(id)}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Match selector (only when Live Match is active) */}
          {currentView === 'match' && (
            <div className="admin-section-row" style={{ marginTop: 8 }}>
              <label>Match</label>
              <select
                value={ceremony?.tv_match_id || ''}
                onChange={(e) => set(beerpongRef('ceremony/tv_match_id'), e.target.value || null)}
              >
                <option value="">-- Select match --</option>
                {matchList.filter(([, m]) => m.status === 'live' || m.status === 'upcoming').map(([id, m]) => (
                  <option key={id} value={id}>
                    {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)} ({m.status})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* ============ AWARDS SECTION ============ */}
      {section === 'awards' && (
        <div className="admin-section" style={{ textAlign: 'center', padding: 24 }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            {currentView === 'awards' ? 'Awards ceremony is live on TV.' : 'Show the awards ceremony on TV.'}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => set(beerpongRef('ceremony/tv_current_view'), 'awards')}
            disabled={currentView === 'awards'}
          >
            {currentView === 'awards' ? 'Showing Awards' : 'Show Awards'}
          </button>
        </div>
      )}
    </div>
  );
}
