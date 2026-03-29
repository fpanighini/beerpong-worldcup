/**
 * Large score display: TEAM1  3 - 2  TEAM2
 */
export default function ScoreDisplay({ team1Name, team2Name, score, status }) {
  const s1 = score?.team1 || 0;
  const s2 = score?.team2 || 0;

  return (
    <div className="score-display">
      <div className={`score-team ${s1 > s2 ? 'score-leading' : ''}`}>
        <span className="score-team-name">{team1Name}</span>
      </div>
      <div className="score-values">
        <span className="score-value">{s1}</span>
        <span className="score-separator">-</span>
        <span className="score-value">{s2}</span>
      </div>
      <div className={`score-team ${s2 > s1 ? 'score-leading' : ''}`}>
        <span className="score-team-name">{team2Name}</span>
      </div>
      {status === 'live' && <span className="live-badge">LIVE</span>}
    </div>
  );
}
