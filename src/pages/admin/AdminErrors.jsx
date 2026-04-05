import { useState } from 'react';
import { remove } from 'firebase/database';
import { beerpongRef } from '../../config/firebase';
import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

export default function AdminErrors() {
  const { value: errors, loading } = useFirebaseValue('errors');
  const [clearing, setClearing] = useState(false);

  if (loading) return <LoadingSpinner />;

  const errorList = errors ? Object.entries(errors).sort((a, b) => (b[1].timestamp || 0) - (a[1].timestamp || 0)) : [];

  const handleClear = async () => {
    setClearing(true);
    try {
      await remove(beerpongRef('errors'));
    } catch (e) {
      console.warn('Failed to clear errors:', e);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div>
      <div className="admin-section-header">
        <h3>Error Log</h3>
        {errorList.length > 0 && (
          <button className="btn btn-small btn-danger" onClick={handleClear} disabled={clearing}>
            {clearing ? 'Clearing...' : 'Clear All'}
          </button>
        )}
      </div>

      {errorList.length === 0 ? (
        <p className="empty-state">No errors logged.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {errorList.map(([id, err]) => (
            <div key={id} style={{
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius)',
              padding: 12,
              borderLeft: '3px solid var(--loss-red)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-heading)', textTransform: 'uppercase' }}>
                  {err.context || 'unknown'}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {err.timestamp ? new Date(err.timestamp).toLocaleString() : '?'}
                </span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-primary)', margin: '4px 0', fontFamily: 'monospace' }}>
                {err.message}
              </p>
              {err.stack && (
                <details style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  <summary>Stack trace</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', marginTop: 4, fontSize: 10 }}>{err.stack}</pre>
                </details>
              )}
              {err.component_stack && (
                <details style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  <summary>Component stack</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', marginTop: 4, fontSize: 10 }}>{err.component_stack}</pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
