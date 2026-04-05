import { useState } from 'react';
import { push, update, remove } from 'firebase/database';
import { beerpongRef } from '../../config/firebase';
import { useFirebaseValue } from '../../hooks/useFirebase';
import { sha256 } from '../../utils/hash';
import { removeBadge } from '../../utils/badges';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const EMPTY_FORM = {
  name: '',
  nickname: '',
  username: '',
  pin: '',
  height: '',
  weight: '',
  dominant_hand: 'right',
  nemesis: '',
  photo_url: '',
  video_url: '',
  is_admin: false,
  is_new: false,
};

export default function AdminPlayers() {
  const { value: players, loading } = useFirebaseValue('players');
  const { value: allBadges } = useFirebaseValue('badges');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const playerList = players ? Object.entries(players) : [];

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
    setError('');
  };

  const openEdit = (id, player) => {
    setForm({
      name: player.name || '',
      nickname: player.nickname || '',
      username: player.username || '',
      pin: '', // don't show existing PIN
      height: player.height || '',
      weight: player.weight || '',
      dominant_hand: player.dominant_hand || 'right',
      nemesis: player.nemesis || '',
      photo_url: player.photo_url || '',
      video_url: player.video_url || '',
      is_admin: player.is_admin || false,
      is_new: player.is_new || false,
    });
    setEditingId(id);
    setShowForm(true);
    setError('');
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name || !form.nickname || !form.username) {
      setError('Name, nickname, and username are required.');
      return;
    }

    if (!editingId && !form.pin) {
      setError('PIN is required for new players.');
      return;
    }

    if (form.pin && form.pin.length !== 4) {
      setError('PIN must be exactly 4 digits.');
      return;
    }

    setSaving(true);
    try {
      const data = {
        name: form.name,
        nickname: form.nickname,
        username: form.username.toLowerCase(),
        height: form.height ? Number(form.height) : null,
        weight: form.weight ? Number(form.weight) : null,
        dominant_hand: form.dominant_hand,
        nemesis: form.nemesis || null,
        photo_url: form.photo_url || null,
        video_url: form.video_url || null,
        is_admin: form.is_admin,
        is_new: form.is_new,
      };

      if (form.pin) {
        data.pin_hash = await sha256(form.pin);
      }

      if (editingId) {
        await update(beerpongRef(`players/${editingId}`), data);
      } else {
        data.elo_rating = 1000;
        data.created_at = Date.now();
        await push(beerpongRef('players'), data);
      }

      setShowForm(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await remove(beerpongRef(`players/${id}`));
      setDeleteConfirm(null);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="admin-section-header">
        <h3>Player Management</h3>
        <button className="btn btn-primary btn-small" onClick={openCreate}>
          + Add Player
        </button>
      </div>

      {playerList.length === 0 ? (
        <p className="empty-state">No players registered yet.</p>
      ) : (
        <div className="admin-table">
          {playerList.map(([id, player]) => (
            <div key={id} className="admin-table-row">
              <div className="admin-table-info">
                <span className="admin-table-name">{player.nickname || player.name}</span>
                <span className="admin-table-detail">
                  @{player.username} &middot; {player.dominant_hand} hand
                  {player.is_admin && <span className="admin-badge">ADMIN</span>}
                  {player.is_new && <span className="admin-badge" style={{ background: 'var(--green, #4caf50)', color: '#fff' }}>NEW</span>}
                </span>
                {allBadges?.[id] && (
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    {Object.entries(allBadges[id]).filter(([k, v]) => v && v.count > 0).map(([badgeType, badge]) => (
                      <span key={badgeType} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, background: 'var(--gold-muted)', padding: '2px 6px', borderRadius: 3, color: 'var(--gold)' }}>
                        {badgeType.replace(/_/g, ' ')} x{badge.count}
                        <button onClick={() => removeBadge(id, badgeType)} style={{ background: 'none', border: 'none', color: 'var(--loss-red)', cursor: 'pointer', fontSize: 14, padding: 0, lineHeight: 1 }}>&times;</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="admin-table-actions">
                <button className="btn btn-small btn-secondary" onClick={() => openEdit(id, player)}>
                  Edit
                </button>
                <button className="btn btn-small btn-danger" onClick={() => setDeleteConfirm(id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <Modal onClose={() => setShowForm(false)} title={editingId ? 'Edit Player' : 'Add Player'}>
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
                <label htmlFor="username">Username *</label>
                <input id="username" name="username" value={form.username} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label htmlFor="pin">{editingId ? 'New PIN (leave blank to keep)' : 'PIN (4 digits) *'}</label>
                <input
                  id="pin"
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  value={form.pin}
                  onChange={handleChange}
                />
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
              <div className="form-group">
                <label htmlFor="nemesis">Nemesis</label>
                <input id="nemesis" name="nemesis" value={form.nemesis} onChange={handleChange} placeholder="Free text" />
              </div>
              <div className="form-group">
                <label htmlFor="photo_url">Photo Path</label>
                <input id="photo_url" name="photo_url" value={form.photo_url} onChange={handleChange} placeholder="/media/players/name.jpg" />
              </div>
              <div className="form-group">
                <label htmlFor="video_url">Video Path</label>
                <input id="video_url" name="video_url" value={form.video_url} onChange={handleChange} placeholder="/media/players/name.mp4" />
              </div>
            </div>
            <div className="form-group form-checkbox">
              <label>
                <input type="checkbox" name="is_admin" checked={form.is_admin} onChange={handleChange} />
                Admin access
              </label>
            </div>
            <div className="form-group form-checkbox">
              <label>
                <input type="checkbox" name="is_new" checked={form.is_new} onChange={handleChange} />
                New to tournament
              </label>
            </div>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Player' : 'Create Player'}
            </button>
          </form>
        </Modal>
      )}

      {deleteConfirm && (
        <Modal onClose={() => setDeleteConfirm(null)} title="Confirm Delete">
          <p style={{ marginBottom: 16 }}>Are you sure you want to delete this player?</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm)}>Delete</button>
            <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
