import { useParams } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function TeamDetail() {
  const { teamId } = useParams();
  const { value: team, loading } = useFirebaseValue(`teams/${teamId}`);

  if (loading) return <LoadingSpinner />;
  if (!team) return <p className="empty-state">Team not found.</p>;

  return (
    <div className="page-team-detail">
      <h2 className="page-title">{team.name || 'Team'}</h2>
      <Card>
        <p className="coming-soon">Team details, match history, and stats coming in Phase 4.</p>
      </Card>
    </div>
  );
}
