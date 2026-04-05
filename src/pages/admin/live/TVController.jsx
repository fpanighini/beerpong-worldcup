import { set } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function TVController() {
  const { value: config, loading } = useFirebaseValue('config');
  const { value: teams } = useFirebaseValue('teams');
  const { value: players } = useFirebaseValue('players');
  const { value: matches } = useFirebaseValue('matches');

  if (loading) return <LoadingSpinner />;

  const teamList = teams ? Object.entries(teams) : [];
  const matchList = matches ? Object.entries(matches) : [];

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';
  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    return getPlayerName(team.player1_id) + ' & ' + getPlayerName(team.player2_id);
  };

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        TV Controller
      </h4>

      <div className="admin-section-row">
        <label>View</label>
        <select
          value={config?.tv_current_view || 'welcome'}
          onChange={(e) => set(beerpongRef('ceremony/tv_current_view'), e.target.value)}
        >
          <option value="welcome">-- Welcome Screen</option>
          <option value="ceremony">1. Ceremony (Draw Reveal)</option>
          <option value="tale_of_tape">2. Tale of the Tape (Pre-Match)</option>
          <option value="upcoming">3. Up Next (Next Match)</option>
          <option value="match">4. Live Match</option>
          <option value="standings">5. Group Standings</option>
          <option value="bracket">6. Knockout Bracket</option>
          <option value="scorers">7. Top Scorers</option>
          <option value="betting">8. Betting Leaderboard</option>
          <option value="awards">9. Awards Ceremony</option>
        </select>
      </div>

      <div className="admin-section-row">
        <label>Match</label>
        <select onChange={(e) => set(beerpongRef('ceremony/tv_match_id'), e.target.value || null)}>
          <option value="">-- Select match --</option>
          {matchList.filter(([, m]) => m.status === 'live' || m.status === 'upcoming').map(([id, m]) => (
            <option key={id} value={id}>
              {getTeamLabel(m.team1_id)} vs {getTeamLabel(m.team2_id)} ({m.status})
            </option>
          ))}
        </select>
      </div>

      <div className="admin-section-row">
        <label>Tape Team 1</label>
        <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team1_id'), e.target.value || null)}>
          <option value="">-- Select --</option>
          {teamList.map(([id]) => (
            <option key={id} value={id}>{getTeamLabel(id)}</option>
          ))}
        </select>
      </div>

      <div className="admin-section-row">
        <label>Tape Team 2</label>
        <select onChange={(e) => set(beerpongRef('ceremony/tv_tale_team2_id'), e.target.value || null)}>
          <option value="">-- Select --</option>
          {teamList.map(([id]) => (
            <option key={id} value={id}>{getTeamLabel(id)}</option>
          ))}
        </select>
      </div>

      <div className="admin-section-row">
        <label>Ceremony Step</label>
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button className="btn btn-small btn-secondary" onClick={() => {
            const snap = config?.ceremony_step || 0;
            set(beerpongRef('ceremony/step'), Math.max(0, snap - 1));
          }}>Prev</button>
          <span style={{ padding: '6px 12px', fontFamily: 'var(--font-heading)', color: 'var(--gold)' }}>
            Step {config?.ceremony_step || 0}
          </span>
          <button className="btn btn-small btn-primary" onClick={() => {
            const snap = config?.ceremony_step || 0;
            set(beerpongRef('ceremony/step'), Math.min(6, snap + 1));
          }}>Next</button>
          <button className="btn btn-small btn-secondary" onClick={() => {
            const idx = config?.ceremony_player_index || 0;
            set(beerpongRef('ceremony/current_player_index'), idx + 1);
          }}>Next Player</button>
          <button className="btn btn-small btn-secondary" onClick={() => {
            const idx = config?.ceremony_pair_index || 0;
            set(beerpongRef('ceremony/current_pair_index'), idx + 1);
          }}>Next Pair</button>
          <button className="btn btn-small btn-secondary" onClick={() => {
            const idx = config?.ceremony_group_index || 0;
            set(beerpongRef('ceremony/current_group_reveal_index'), idx + 1);
          }}>Next Group Team</button>
        </div>
      </div>
    </div>
  );
}
