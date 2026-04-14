import { set } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { FORMATS } from '../../../utils/formatConfig';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function StepFormat() {
  const { value: config, loading } = useFirebaseValue('config');

  if (loading) return <LoadingSpinner />;

  const updateConfig = (field, value) => {
    set(beerpongRef(`config/${field}`), value).catch(console.warn);
  };

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        Tournament Format
      </h4>

      <div className="admin-section-row">
        <label>Format</label>
        <select
          value={config?.format || 'groups_knockout'}
          onChange={(e) => updateConfig('format', e.target.value)}
        >
          {Object.entries(FORMATS).map(([key, f]) => (
            <option key={key} value={key}>{f.label}</option>
          ))}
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

      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12 }}>
        {config?.format === 'single_elimination' && 'Teams play in a direct knockout bracket. No group stage.'}
        {config?.format === 'round_robin' && 'All teams play each other once. No knockout stage.'}
        {(!config?.format || config?.format === 'groups_knockout') && 'Teams are split into 2 groups, play round-robin, then top 2 from each group advance to knockout.'}
      </p>

      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginTop: 24, marginBottom: 12 }}>
        Features
      </h4>

      <div className="admin-section-row" style={{ cursor: 'pointer' }} onClick={() => updateConfig('features/past_champions', !config?.features?.past_champions)}>
        <label style={{ cursor: 'pointer' }}>Past Champions</label>
        <span style={{ fontFamily: 'var(--font-heading)', fontSize: 13, color: config?.features?.past_champions ? 'var(--win-green)' : 'var(--text-muted)' }}>
          {config?.features?.past_champions ? 'ON' : 'OFF'}
        </span>
      </div>
      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        Enables defending champions pair, throwback photos in ceremony, and champion badges on teams.
      </p>
    </div>
  );
}
