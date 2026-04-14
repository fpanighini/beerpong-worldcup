import { useState } from 'react';
import { set, update } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { generatePreTournamentOdds } from '../../../utils/oddsEngine';
import { initializeBalances, writeOdds, writeEloRatings, lockPreTournament } from '../../../utils/bettingEngine';
import Modal from '../../../components/ui/Modal';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function StepBetting() {
  const { value: players, loading } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');
  const { value: groups } = useFirebaseValue('groups');
  const { value: elo } = useFirebaseValue('elo');
  const { value: balances } = useFirebaseValue('betting/balances');
  const { value: odds } = useFirebaseValue('betting/odds');
  const { value: locked } = useFirebaseValue('betting/locked');
  const { value: participants } = useFirebaseValue('betting/participants');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);

  if (loading) return <LoadingSpinner />;

  const playerList = players ? Object.entries(players) : [];
  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid]; if (!t) return '?';
    return t.name || (getPlayerName(t.player1_id) + ' & ' + getPlayerName(t.player2_id));
  };

  const activeCount = playerList.filter(([pid]) => participants?.[pid]).length;

  const toggleParticipant = async (pid) => {
    await set(beerpongRef(`betting/participants/${pid}`), !participants?.[pid] || null);
  };

  const toggleAll = async (on) => {
    const updates = {};
    for (const [pid] of playerList) updates[`betting/participants/${pid}`] = on || null;
    await update(beerpongRef(''), updates);
  };

  const handleInitBalances = async () => {
    setBusy(true); setError('');
    try { await initializeBalances(Object.keys(players || {}), participants); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); setConfirm(null); }
  };

  const handleInitElo = async () => {
    setBusy(true); setError('');
    try {
      const eloMap = {};
      for (const [pid] of playerList) eloMap[pid] = 1000;
      await writeEloRatings(eloMap);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const handleGenPreTournamentOdds = async () => {
    setBusy(true); setError('');
    try {
      const currentElo = elo || {};
      const ptOdds = generatePreTournamentOdds(currentElo, teams || {}, groups || {});
      await writeOdds('pre_tournament', ptOdds);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const balanceCount = balances ? Object.keys(balances).length : 0;
  const hasOdds = !!odds?.pre_tournament;

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        Betting Setup
      </h4>

      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      {/* Step 0: Participants */}
      <div className="admin-section">
        <h5 style={{ fontFamily: 'var(--font-heading)', fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
          Betting Participants ({activeCount}/{playerList.length})
        </h5>
        <div className="btn-row" style={{ marginBottom: 8 }}>
          <button className="btn btn-secondary btn-small" onClick={() => toggleAll(true)} disabled={busy}>Select All</button>
          <button className="btn btn-secondary btn-small" onClick={() => toggleAll(false)} disabled={busy}>Deselect All</button>
        </div>
        <div className="admin-table">
          {playerList.map(([pid, p]) => (
            <div key={pid} className="admin-table-row" style={{ cursor: 'pointer' }} onClick={() => toggleParticipant(pid)}>
              <span className="admin-table-name">{p.nickname || p.name}</span>
              <span style={{ color: participants?.[pid] ? 'var(--win-green)' : 'var(--text-muted)', fontFamily: 'var(--font-heading)', fontSize: 13 }}>
                {participants?.[pid] ? 'IN' : 'OUT'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Initialize */}
      <div className="admin-section">
        <h5 style={{ fontFamily: 'var(--font-heading)', fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
          1. Initialize Balances & Elo
        </h5>
        <div className="btn-row">
          <button className="btn btn-primary btn-small" onClick={() => setConfirm('balances')} disabled={busy}>
            {balances ? 'Reset Balances' : 'Initialize Balances'}
          </button>
          <button className="btn btn-secondary btn-small" onClick={handleInitElo} disabled={busy}>
            {elo ? 'Reset Elo' : 'Initialize Elo'}
          </button>
        </div>
        {balanceCount > 0 && (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
            {balanceCount} players with balances. Total: {Object.values(balances).reduce((s, b) => s + (b.balance || 0), 0).toLocaleString()} coins.
          </p>
        )}
      </div>

      {/* Step 2: Odds */}
      <div className="admin-section">
        <h5 style={{ fontFamily: 'var(--font-heading)', fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
          2. Generate Pre-Tournament Odds
        </h5>
        <div className="btn-row">
          <button className="btn btn-primary btn-small" onClick={handleGenPreTournamentOdds} disabled={busy}>
            {hasOdds ? 'Regenerate Odds' : 'Generate Odds'}
          </button>
          <button className="btn btn-danger btn-small" onClick={() => lockPreTournament()} disabled={locked?.pre_tournament}>
            {locked?.pre_tournament ? 'Locked' : 'Lock Pre-Tournament'}
          </button>
        </div>
        {odds?.pre_tournament?.champion && (
          <div style={{ marginTop: 12 }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>CHAMPION ODDS</p>
            {Object.entries(odds.pre_tournament.champion).map(([tid, o]) => (
              <div key={tid} className="admin-table-row" style={{ padding: '6px 12px' }}>
                <span style={{ fontSize: 13 }}>{getTeamLabel(tid)}</span>
                <span className="betting-odds-badge">{o}x</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Elo display */}
      {elo && (
        <div className="admin-section">
          <h5 style={{ fontFamily: 'var(--font-heading)', fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Current Elo Ratings
          </h5>
          <div className="admin-table">
            {playerList.sort((a, b) => (elo[b[0]] || 1000) - (elo[a[0]] || 1000)).map(([pid, p]) => (
              <div key={pid} className="admin-table-row">
                <span className="admin-table-name">{p.nickname || p.name}</span>
                <span style={{ fontFamily: 'var(--font-heading)', color: 'var(--gold)' }}>{elo[pid] || 1000}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirm === 'balances' && (
        <Modal onClose={() => setConfirm(null)} title="Initialize Balances">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            {balances
            ? `Reset balances for ${activeCount} participants to 10,000 coins? This cannot be undone.`
            : `Give ${activeCount} participants 10,000 coins each?`}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={handleInitBalances} disabled={busy}>Confirm</button>
            <button className="btn btn-secondary" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
