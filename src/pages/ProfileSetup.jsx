import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { update } from 'firebase/database';
import { beerpongRef } from '../config/firebase';
import { useAuth } from '../hooks/useAuth';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function ProfileSetup() {
  const { user } = useAuth();
  const playerId = user?.playerId;
  const { value: player, loading } = useFirebaseValue(playerId ? 'players/' + playerId : null);

  const [form, setForm] = useState({
    name: '',
    nickname: '',
    height: '',
    weight: '',
    dominant_hand: 'right',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (player) {
      setForm({
        name: player.name || '',
        nickname: player.nickname || '',
        height: player.height || '',
        weight: player.weight || '',
        dominant_hand: player.dominant_hand || 'right',
      });
    }
  }, [player]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaved(false);

    if (!form.name || !form.nickname) {
      setError('Name and nickname are required.');
      return;
    }

    setSaving(true);
    try {
      await update(beerpongRef('players/' + playerId), {
        name: form.name,
        nickname: form.nickname,
        height: form.height ? Number(form.height) : null,
        weight: form.weight ? Number(form.weight) : null,
        dominant_hand: form.dominant_hand,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!player || !playerId) return <p className="empty-state">Player not found.</p>;

  return (
    <div className="page-profile-setup">
      <h2 className="page-title">EDIT PROFILE</h2>

      <Card>
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="admin-form-grid">
            <div className="form-group">
              <label htmlFor="name">Full Name *</label>
              <input id="name" name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label htmlFor="nickname">Nickname *</label>
              <input id="nickname" name="nickname" value={form.nickname} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label htmlFor="height">Height (cm)</label>
              <input id="height" name="height" type="number" value={form.height} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="weight">Weight (kg)</label>
              <input id="weight" name="weight" type="number" value={form.weight} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="dominant_hand">Dominant Hand</label>
              <select id="dominant_hand" name="dominant_hand" value={form.dominant_hand} onChange={handleChange}>
                <option value="right">Right</option>
                <option value="left">Left</option>
              </select>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}
          {saved && <p style={{ color: 'var(--green)', fontSize: 14, marginBottom: 8 }}>Profile saved!</p>}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </Card>

      <div style={{ marginTop: 16, textAlign: 'center' }}>
        <Link to="/me" className="btn btn-secondary">Back to My Page</Link>
      </div>
    </div>
  );
}
