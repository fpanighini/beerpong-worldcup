import { useState } from 'react';
import { set, remove, update } from 'firebase/database';
import { beerpongRef } from '../../../config/firebase';
import { useFirebaseValue } from '../../../hooks/useFirebase';
import { drawTeams, writeTeamDraw } from '../../../utils/tournament';
import { getTeamPlayerIds } from '../../../utils/teamUtils';
import Modal from '../../../components/ui/Modal';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';

export default function StepTeams() {
  const { value: config, loading: configLoading } = useFirebaseValue('config');
  const { value: players, loading: playersLoading } = useFirebaseValue('players');
  const { value: teams } = useFirebaseValue('teams');

  const [confirmDraw, setConfirmDraw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (configLoading || playersLoading) return <LoadingSpinner />;

  const playerList = players ? Object.entries(players) : [];
  const teamList = teams ? Object.entries(teams) : [];
  const pastChampions = config?.features?.past_champions === true;

  const getPlayerName = (id) => players?.[id]?.nickname || players?.[id]?.name || '?';

  const updateConfig = (field, value) => {
    set(beerpongRef(`config/${field}`), value).catch(console.warn);
  };

  const updateTeamName = async (teamId, name) => {
    await update(beerpongRef(`teams/${teamId}`), { name });
  };

  const handleTeamDraw = async () => {
    setError('');
    setBusy(true);
    try {
      await remove(beerpongRef('teams'));
      await remove(beerpongRef('groups'));
      await remove(beerpongRef('matches'));
      await remove(beerpongRef('standings'));

      const championPair = pastChampions ? (config?.champion_pair || null) : null;
      const playerIds = Object.keys(players);
      const drawnTeams = drawTeams(playerIds, championPair);
      await writeTeamDraw(drawnTeams);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmDraw(false);
    }
  };

  return (
    <div>
      <h4 style={{ fontFamily: 'var(--font-heading)', textTransform: 'uppercase', marginBottom: 12 }}>
        {pastChampions ? 'Champion Pair & Team Draw' : 'Team Draw'}
      </h4>

      {pastChampions && (
        <>
          <div className="admin-section-row">
            <label>Champion 1</label>
            <select
              value={config?.champion_pair?.player1Id || ''}
              onChange={(e) => updateConfig('champion_pair', {
                ...config?.champion_pair,
                player1Id: e.target.value,
              })}
            >
              <option value="">— Select —</option>
              {playerList.map(([id, p]) => (
                <option key={id} value={id}>{p.nickname || p.name}</option>
              ))}
            </select>
          </div>

          <div className="admin-section-row">
            <label>Champion 2</label>
            <select
              value={config?.champion_pair?.player2Id || ''}
              onChange={(e) => updateConfig('champion_pair', {
                ...config?.champion_pair,
                player2Id: e.target.value,
              })}
            >
              <option value="">— Select —</option>
              {playerList.map(([id, p]) => (
                <option key={id} value={id}>{p.nickname || p.name}</option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="btn-row">
        <button
          className="btn btn-primary btn-small"
          onClick={() => setConfirmDraw(true)}
          disabled={playerList.length < 2 || busy}
        >
          {teamList.length > 0 ? 'Redraw Teams' : 'Draw Teams'}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      {teamList.length > 0 && (
        <div className="draw-result">
          {teamList.map(([id, team]) => (
            <div key={id} className="draw-team-pair">
              <span className="team-players">
                {getTeamPlayerIds(team).map((pid) => getPlayerName(pid)).join(' & ')}
                {pastChampions && team.is_champion_pair && <span className="champion-badge" style={{ marginLeft: 8 }}>CHAMPS</span>}
              </span>
              <input
                className="team-name-input"
                placeholder="Team name"
                defaultValue={team.name || ''}
                onBlur={(e) => updateTeamName(id, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      {confirmDraw && (
        <Modal onClose={() => setConfirmDraw(false)} title="Confirm Draw">
          <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
            This will clear existing teams, groups, and matches. Draw new teams?
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={busy} onClick={handleTeamDraw}>
              {busy ? 'Drawing...' : 'Confirm'}
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirmDraw(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
