import { useState } from 'react';
import { useFirebaseValue } from '../../hooks/useFirebase';
import { generatePreTournamentOdds, generateMatchOdds, getTeamElo } from '../../utils/oddsEngine';
import { initializeBalances, writeOdds, writeEloRatings, lockPreTournament, lockMatchBetting } from '../../utils/bettingEngine';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

export default function AdminBetting() {
  const { value: players, loading } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');
  const { value: groups } = useFirebaseValue('groups');
  const { value: elo } = useFirebaseValue('elo');
  const { value: balances } = useFirebaseValue('betting/balances');
  const { value: odds } = useFirebaseValue('betting/odds');
  const { value: bets } = useFirebaseValue('betting/bets');
  const { value: locked } = useFirebaseValue('betting/locked');
  const { value: matches } = useFirebaseValue('matches');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);

  if (loading) return <LoadingSpinner />;

  const playerList = players ? Object.entries(players) : [];
  const teamList = teams ? Object.entries(teams) : [];
  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid]; if (!t) return '?';
    return t.name || `${getPlayerName(t.player1_id)} & ${getPlayerName(t.player2_id)}`;
  };

  const handleInitBalances = async () => {
    setBusy(true); setError('');
    try {
      await initializeBalances(Object.keys(players || {}));
    } catch (e) { setError(e.message); }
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

  const handleGenMatchOdds = async (matchId) => {
    setBusy(true); setError('');
    try {
      const match = matches?.[matchId];
      const t1 = teams?.[match?.team1_id];
      const t2 = teams?.[match?.team2_id];
      if (!t1 || !t2) throw new Error('Teams not found');
      const currentElo = elo || {};
      const t1Elo = getTeamElo(currentElo[t1.player1_id] || 1000, currentElo[t1.player2_id] || 1000);
      const t2Elo = getTeamElo(currentElo[t2.player1_id] || 1000, currentElo[t2.player2_id] || 1000);
      const isGroup = match.stage === 'group';
      const t1Players = [t1.player1_id, t1.player2_id];
      const t2Players = [t2.player1_id, t2.player2_id];
      const mOdds = generateMatchOdds(t1Elo, t2Elo, isGroup, t1Players, t2Players, currentElo);
      await writeOdds(`match/${matchId}`, mOdds);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const upcomingMatches = matches
    ? Object.entries(matches).filter(([, m]) => m.status === 'upcoming' && m.team1_id && m.team2_id)
    : [];

  const betList = bets ? Object.entries(bets) : [];

  return (
    <div>
      <h3 style={{ marginBottom: 16, fontFamily: 'var(--font-heading)', textTransform: 'uppercase', letterSpacing: 1 }}>
        Betting Management
      </h3>
      {error && <p className="form-error" style={{ marginBottom: 12 }}>{error}</p>}

      {/* Initialize */}
      <div className="admin-section">
        <h4>Setup</h4>
        <div className="btn-row">
          <button className="btn btn-primary btn-small" onClick={() => setConfirm('balances')} disabled={busy}>
            {balances ? 'Reset Balances' : 'Initialize Balances'}
          </button>
          <button className="btn btn-secondary btn-small" onClick={handleInitElo} disabled={busy}>
            {elo ? 'Reset Elo' : 'Initialize Elo'}
          </button>
        </div>
        {balances && (
          <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
            {Object.keys(balances).length} players with balances. Total: {Object.values(balances).reduce((s, b) => s + (b.balance || 0), 0).toLocaleString()} coins.
          </div>
        )}
      </div>

      {/* Elo Ratings */}
      {elo && (
        <div className="admin-section">
          <h4>Elo Ratings</h4>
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

      {/* Pre-Tournament Odds */}
      <div className="admin-section">
        <h4>Pre-Tournament Odds</h4>
        <div className="btn-row">
          <button className="btn btn-primary btn-small" onClick={handleGenPreTournamentOdds} disabled={busy}>
            Generate Odds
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

      {/* Match Odds */}
      <div className="admin-section">
        <h4>Match Odds</h4>
        {upcomingMatches.length === 0 ? (
          <p className="empty-state">No upcoming matches.</p>
        ) : (
          <div className="admin-table">
            {upcomingMatches.map(([mid, m]) => (
              <div key={mid} className="admin-table-row">
                <span style={{ fontSize: 13 }}>{getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-small btn-secondary" onClick={() => handleGenMatchOdds(mid)} disabled={busy}>
                    Gen Odds
                  </button>
                  <button className="btn btn-small btn-danger" onClick={() => lockMatchBetting(mid)}
                    disabled={locked?.match?.[mid]}>
                    {locked?.match?.[mid] ? 'Locked' : 'Lock'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Bets */}
      <div className="admin-section">
        <h4>All Bets ({betList.length})</h4>
        {betList.length === 0 ? (
          <p className="empty-state">No bets placed yet.</p>
        ) : (
          <div className="admin-table">
            {betList.sort((a, b) => (b[1].placed_at || 0) - (a[1].placed_at || 0)).slice(0, 30).map(([bid, bet]) => (
              <div key={bid} className="admin-table-row">
                <div className="admin-table-info">
                  <span className="admin-table-name">{getPlayerName(bet.player_id)}</span>
                  <span className="admin-table-detail">
                    {bet.category} — {bet.selection} — {bet.amount} coins @ {bet.odds}x
                  </span>
                </div>
                <span className={`match-badge match-status-${bet.status === 'won' ? 'finished' : bet.status === 'lost' ? 'upcoming' : 'live'}`}>
                  {bet.status.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {confirm === 'balances' && (
        <Modal onClose={() => setConfirm(null)} title="Initialize Balances">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            {balances ? 'Reset all balances to 10,000 coins? This cannot be undone.' : 'Give each player 10,000 coins?'}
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
