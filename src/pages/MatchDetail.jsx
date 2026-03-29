import { useParams } from 'react-router-dom';

export default function MatchDetail() {
  const { matchId } = useParams();

  return (
    <div className="page-match-detail">
      <h2 className="page-title">MATCH DETAIL</h2>
      <p className="coming-soon">Match detail view coming in Phase 4. (Match ID: {matchId})</p>
    </div>
  );
}
