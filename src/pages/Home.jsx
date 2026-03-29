import { Link } from 'react-router-dom';
import { useFirebaseValue } from '../hooks/useFirebase';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const phaseLabels = {
  setup: 'Tournament Setup',
  ceremony: 'Opening Ceremony',
  group_stage: 'Group Stage',
  knockout: 'Knockout Stage',
  finished: 'Tournament Complete',
};

export default function Home() {
  const { value: config, loading } = useFirebaseValue('config');

  if (loading) return <LoadingSpinner />;

  const phase = config?.phase || 'setup';

  return (
    <div className="page-home">
      <div className="hero">
        <h2 className="hero-title">FARNET BEERPONG WORLD CUP</h2>
        <p className="hero-subtitle">2026 Edition</p>
        <div className="hero-phase">
          <span className="phase-label">Current Phase</span>
          <span className="phase-value">{phaseLabels[phase] || phase}</span>
        </div>
      </div>

      <div className="home-grid">
        <Link to="/players" className="home-card-link">
          <Card className="home-card">
            <h3>Players</h3>
            <p>View all registered players and their profiles</p>
          </Card>
        </Link>
        <Link to="/matches" className="home-card-link">
          <Card className="home-card">
            <h3>Matches</h3>
            <p>Live scores and match history</p>
          </Card>
        </Link>
        <Link to="/bracket" className="home-card-link">
          <Card className="home-card">
            <h3>Standings</h3>
            <p>Group tables and knockout bracket</p>
          </Card>
        </Link>
        <Link to="/betting" className="home-card-link">
          <Card className="home-card">
            <h3>Betting</h3>
            <p>Place your bets and track the leaderboard</p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
