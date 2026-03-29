import { useFirebaseValue } from '../../hooks/useFirebase';
import TVMatch from '../../components/tv/TVMatch';
import TVStandings from '../../components/tv/TVStandings';
import TVBracket from '../../components/tv/TVBracket';
import TVScorers from '../../components/tv/TVScorers';
import TVBetting from '../../components/tv/TVBetting';
import TVUpcoming from '../../components/tv/TVUpcoming';
import TVTaleOfTape from '../../components/tv/TVTaleOfTape';
import TVCeremony from '../../components/tv/TVCeremony';
import TVAwards from '../../components/tv/TVAwards';

export default function TVDisplay() {
  const { value: ceremony } = useFirebaseValue('ceremony');
  const currentView = ceremony?.tv_current_view || 'welcome';

  return (
    <div className="tv-display">
      {currentView === 'welcome' && (
        <div className="tv-welcome">
          <h1 className="tv-title">FARNET</h1>
          <h2 className="tv-subtitle">BEERPONG WORLD CUP</h2>
          <p className="tv-year">2026</p>
        </div>
      )}
      {currentView === 'match' && <TVMatch matchId={ceremony?.tv_match_id} />}
      {currentView === 'standings' && <TVStandings />}
      {currentView === 'bracket' && <TVBracket />}
      {currentView === 'scorers' && <TVScorers />}
      {currentView === 'betting' && <TVBetting />}
      {currentView === 'upcoming' && <TVUpcoming />}
      {currentView === 'tale_of_tape' && <TVTaleOfTape team1Id={ceremony?.tv_tale_team1_id} team2Id={ceremony?.tv_tale_team2_id} />}
      {currentView === 'ceremony' && <TVCeremony step={ceremony?.step || 0} />}
      {currentView === 'awards' && <TVAwards />}
    </div>
  );
}
