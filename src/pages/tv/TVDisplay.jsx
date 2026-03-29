import { useFirebaseValue } from '../../hooks/useFirebase';

export default function TVDisplay() {
  const { value: ceremony } = useFirebaseValue('ceremony');
  const currentView = ceremony?.tv_current_view || 'welcome';

  return (
    <div className="tv-display">
      {currentView === 'welcome' && (
        <div className="tv-welcome">
          <h1 className="tv-title">FARNET</h1>
          <h2 className="tv-subtitle">BEERPONG WORLD CUP</h2>
          <p className="tv-year">2026</p>
        </div>
      )}
      {currentView !== 'welcome' && (
        <div className="tv-placeholder">
          <p>TV View: {currentView}</p>
          <p className="coming-soon">Full TV dashboard coming in Phase 6.</p>
        </div>
      )}
    </div>
  );
}
