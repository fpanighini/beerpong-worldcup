import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useFirebaseValue } from '../hooks/useFirebase';
import { placeBet } from '../utils/bettingEngine';
import Card from '../components/ui/Card';
import PlayerAvatar from '../components/ui/PlayerAvatar';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Betting() {
  const { user } = useAuth();
  const playerId = user?.playerId;
  const { value: balances, loading } = useFirebaseValue('betting/balances');
  const { value: odds } = useFirebaseValue('betting/odds');
  const { value: bets } = useFirebaseValue('betting/bets');
  const { value: locked } = useFirebaseValue('betting/locked');
  const { value: config } = useFirebaseValue('config');
  const { value: matches } = useFirebaseValue('matches');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');

  const [tab, setTab] = useState('place');
  const [selectedBet, setSelectedBet] = useState(null); // {type, category, matchId, selection, odds}
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (loading) return <LoadingSpinner />;

  const balance = balances?.[playerId]?.balance || 0;
  const myBets = bets ? Object.entries(bets).filter(([, b]) => b.player_id === playerId) : [];
  const allBets = bets ? Object.entries(bets) : [];
  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (tid) => {
    const t = teams?.[tid]; if (!t) return '?';
    return t.name || `${getPlayerName(t.player1_id)} & ${getPlayerName(t.player2_id)}`;
  };

  // Resolve a bet selection ID to a human-readable name
  const resolveSelection = (bet) => {
    const sel = bet.selection;
    if (!sel) return '?';
    if (bet.category === 'champion' || bet.category === 'group_winner') return getTeamLabel(sel);
    if (bet.category === 'top_scorer' || bet.category === 'top_match_scorer') return getPlayerName(sel);
    if (bet.category === 'match_result') {
      if (sel === 'draw') return 'Draw';
      const match = matches?.[bet.match_id];
      if (sel === 'team1' && match) return getTeamLabel(match.team1_id);
      if (sel === 'team2' && match) return getTeamLabel(match.team2_id);
      return sel;
    }
    return sel;
  };

  const handlePlaceBet = async () => {
    if (!selectedBet || !amount) return;
    const amt = Number(amount);
    if (amt <= 0 || amt > balance) { setError('Invalid amount'); return; }
    setBusy(true); setError(''); setSuccess('');
    try {
      await placeBet(playerId, {
        type: selectedBet.type,
        category: selectedBet.category,
        matchId: selectedBet.matchId,
        selection: selectedBet.selection,
        amount: amt,
        odds: selectedBet.odds,
      });
      setSuccess(`Bet placed! ${amt} coins @ ${selectedBet.odds}x`);
      setSelectedBet(null);
      setAmount('');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const selectOdds = (type, category, matchId, selection, oddsVal) => {
    setSelectedBet({ type, category, matchId, selection, odds: oddsVal });
    setAmount('');
    setError('');
    setSuccess('');
  };

  // Leaderboard
  const leaderboard = balances
    ? Object.entries(balances).sort((a, b) => (b[1].balance || 0) - (a[1].balance || 0))
    : [];

  const upcomingMatches = matches
    ? Object.entries(matches).filter(([, m]) => m.status === 'upcoming' && m.team1_id)
    : [];

  return (
    <div className="page-betting">
      <h2 className="page-title">BETTING</h2>

      <div className="betting-balance">
        <span className="balance-label">Your Balance</span>
        <span className="balance-value">{balance.toLocaleString()}</span>
        <span className="balance-coins">coins</span>
      </div>

      <div className="tab-buttons">
        {['place', 'my', 'leaderboard', 'all'].map((t) => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'place' ? 'Place Bets' : t === 'my' ? 'My Bets' : t === 'leaderboard' ? 'Leaderboard' : 'All Bets'}
          </button>
        ))}
      </div>

      {error && <p className="form-error" style={{ marginBottom: 8 }}>{error}</p>}
      {success && <p style={{ color: 'var(--win-green)', fontSize: 13, marginBottom: 8 }}>{success}</p>}

      {tab === 'place' && (
        <div>
          {/* Bet slip */}
          {selectedBet && (
            <Card className="betting-slip" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {selectedBet.category.replace(/_/g, ' ')} — {selectedBet.selection}
                </span>
                <span className="betting-odds-badge">{selectedBet.odds}x</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="number"
                  min={1}
                  max={balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Amount"
                  style={{ background: 'var(--bg-tertiary)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 'var(--radius)', padding: '8px 12px', color: 'var(--text-primary)', fontSize: 14, width: 100 }}
                />
                {amount > 0 && (
                  <span style={{ fontSize: 13, color: 'var(--gold)' }}>
                    Payout: {Math.round(Number(amount) * selectedBet.odds)} coins
                  </span>
                )}
                <button className="btn btn-primary btn-small" onClick={handlePlaceBet} disabled={busy || !amount}>
                  {busy ? '...' : 'Place'}
                </button>
                <button className="btn btn-secondary btn-small" onClick={() => setSelectedBet(null)}>Cancel</button>
              </div>
            </Card>
          )}

          {/* Pre-tournament markets (hidden once tournament has started) */}
          {!locked?.pre_tournament && odds?.pre_tournament && (!config?.phase || config.phase === 'setup' || config.phase === 'ceremony') && (
            <Card style={{ marginBottom: 16 }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 16, marginBottom: 12, color: 'var(--gold)' }}>
                Pre-Tournament
              </h3>
              {odds.pre_tournament.champion && (
                <div className="betting-market">
                  <div className="betting-market-title">Tournament Champion</div>
                  <div className="betting-selections">
                    {Object.entries(odds.pre_tournament.champion).map(([tid, o]) => (
                      <button key={tid} className={`betting-selection ${selectedBet?.selection === tid && selectedBet?.category === 'champion' ? 'selected' : ''}`}
                        onClick={() => selectOdds('pre_tournament', 'champion', null, tid, o)}>
                        <span>{getTeamLabel(tid)}</span><span className="betting-odds-badge">{o}x</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {odds.pre_tournament.top_scorer && (
                <div className="betting-market">
                  <div className="betting-market-title">Top Scorer</div>
                  <div className="betting-selections">
                    {Object.entries(odds.pre_tournament.top_scorer).map(([pid, o]) => (
                      <button key={pid} className={`betting-selection ${selectedBet?.selection === pid && selectedBet?.category === 'top_scorer' ? 'selected' : ''}`}
                        onClick={() => selectOdds('pre_tournament', 'top_scorer', null, pid, o)}>
                        <span>{getPlayerName(pid)}</span><span className="betting-odds-badge">{o}x</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {(config?.format || 'groups_knockout') === 'groups_knockout' && odds.pre_tournament.group_winner && Object.entries(odds.pre_tournament.group_winner).map(([gid, groupOdds]) => (
                <div key={gid} className="betting-market">
                  <div className="betting-market-title">{gid === 'groupA' ? 'Group A' : 'Group B'} Winner</div>
                  <div className="betting-selections">
                    {Object.entries(groupOdds).map(([tid, o]) => (
                      <button key={tid} className={`betting-selection ${selectedBet?.selection === tid && selectedBet?.category === 'group_winner' ? 'selected' : ''}`}
                        onClick={() => selectOdds('pre_tournament', 'group_winner', null, tid, o)}>
                        <span>{getTeamLabel(tid)}</span><span className="betting-odds-badge">{o}x</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </Card>
          )}

          {/* Match markets */}
          {upcomingMatches.map(([mid, match]) => {
            const matchOdds = odds?.match?.[mid];
            const isLocked = locked?.match?.[mid];
            if (!matchOdds || isLocked) return null;

            return (
              <Card key={mid} style={{ marginBottom: 12 }}>
                <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', fontSize: 14, marginBottom: 12 }}>
                  {getTeamLabel(match.team1_id)} vs {getTeamLabel(match.team2_id)}
                </h4>

                {matchOdds.match_result && (
                  <div className="betting-market">
                    <div className="betting-market-title">Match Result</div>
                    <div className="betting-selections">
                      {Object.entries(matchOdds.match_result).map(([sel, o]) => (
                        <button key={sel} className={`betting-selection ${selectedBet?.selection === sel && selectedBet?.matchId === mid && selectedBet?.category === 'match_result' ? 'selected' : ''}`}
                          onClick={() => selectOdds('pre_match', 'match_result', mid, sel, o)}>
                          <span>{sel === 'team1' ? getTeamLabel(match.team1_id) : sel === 'team2' ? getTeamLabel(match.team2_id) : 'Draw'}</span>
                          <span className="betting-odds-badge">{o}x</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {matchOdds.cup_difference && (
                  <div className="betting-market">
                    <div className="betting-market-title">Cup Difference</div>
                    <div className="betting-selections">
                      {Object.entries(matchOdds.cup_difference).map(([sel, o]) => (
                        <button key={sel} className={`betting-selection ${selectedBet?.selection === sel && selectedBet?.matchId === mid && selectedBet?.category === 'cup_difference' ? 'selected' : ''}`}
                          onClick={() => selectOdds('pre_match', 'cup_difference', mid, sel, o)}>
                          <span>{sel}</span><span className="betting-odds-badge">{o}x</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {matchOdds.four_plus_cups && (
                  <div className="betting-market">
                    <div className="betting-market-title">Any Player 4+ Cups?</div>
                    <div className="betting-selections">
                      {Object.entries(matchOdds.four_plus_cups).map(([sel, o]) => (
                        <button key={sel} className={`betting-selection ${selectedBet?.selection === sel && selectedBet?.matchId === mid && selectedBet?.category === 'four_plus_cups' ? 'selected' : ''}`}
                          onClick={() => selectOdds('pre_match', 'four_plus_cups', mid, sel, o)}>
                          <span>{sel.toUpperCase()}</span><span className="betting-odds-badge">{o}x</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}

          {upcomingMatches.every(([mid]) => !odds?.match?.[mid] || locked?.match?.[mid]) && locked?.pre_tournament && (
            <p className="empty-state">No open betting markets right now.</p>
          )}
        </div>
      )}

      {tab === 'my' && (
        <div>
          {myBets.length === 0 ? (
            <p className="empty-state">You haven't placed any bets yet.</p>
          ) : (
            <div className="matches-list">
              {myBets.sort((a, b) => (b[1].placed_at || 0) - (a[1].placed_at || 0)).map(([bid, bet]) => (
                <div key={bid} className={`betting-bet-card betting-bet-${bet.status}`}>
                  <div className="betting-bet-info">
                    <span className="betting-bet-category">{(bet.category || '').replace(/_/g, ' ')}</span>
                    <span className="betting-bet-selection">{resolveSelection(bet)}</span>
                  </div>
                  <div className="betting-bet-numbers">
                    <span>{bet.amount} coins @ {Number(bet.odds || 0).toFixed(2)}x</span>
                    <span className={`match-badge match-status-${bet.status === 'won' ? 'finished' : bet.status === 'lost' ? 'upcoming' : 'live'}`}>
                      {bet.status === 'won' ? `WON +${bet.payout}` : (bet.status || 'pending').toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'leaderboard' && (
        <div>
          <div className="standings-table">
            <div className="standings-header">
              <span className="st-pos">#</span>
              <span className="st-team">Player</span>
              <span className="st-num st-wide">Balance</span>
              <span className="st-num">Bets</span>
              <span className="st-num st-wide">Share</span>
            </div>
            {leaderboard.map(([pid, bal], i) => {
              const totalCoins = leaderboard.reduce((s, [, b]) => s + (b.balance || 0), 0);
              const share = totalCoins > 0 ? ((bal.balance || 0) / totalCoins * 100).toFixed(1) : '0.0';
              return (
              <div key={pid} className={'standings-row' + (pid === playerId ? ' standings-qualifying' : '')}>
                <span className="st-pos">{i + 1}</span>
                <span className="st-team" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PlayerAvatar player={players?.[pid]} size={28} />
                  <Link to={'/players/' + pid}>{getPlayerName(pid)}</Link>
                </span>
                <span className="st-num st-pts st-wide">{(bal.balance || 0).toLocaleString()}</span>
                <span className="st-num">{bal.bets_placed || 0}</span>
                <span className="st-num st-wide">{share}%</span>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'all' && (
        <div>
          {allBets.length === 0 ? (
            <p className="empty-state">No bets placed yet.</p>
          ) : (
            <div className="matches-list">
              {allBets.sort((a, b) => (b[1].placed_at || 0) - (a[1].placed_at || 0)).slice(0, 50).map(([bid, bet]) => (
                <div key={bid} className={`betting-bet-card betting-bet-${bet.status}`}>
                  <div className="betting-bet-info">
                    <span className="admin-table-name" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <PlayerAvatar player={players?.[bet.player_id]} size={24} />
                      {getPlayerName(bet.player_id)}
                    </span>
                    <span className="betting-bet-category">{(bet.category || '').replace(/_/g, ' ')} — {resolveSelection(bet)}</span>
                  </div>
                  <div className="betting-bet-numbers">
                    <span>{bet.amount} @ {Number(bet.odds || 0).toFixed(2)}x</span>
                    <span className={`match-badge match-status-${bet.status === 'won' ? 'finished' : bet.status === 'lost' ? 'upcoming' : 'live'}`}>
                      {(bet.status || 'pending').toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
