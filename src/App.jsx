import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import AppShell from './components/layout/AppShell';
import TVLayout from './components/layout/TVLayout';
import ProtectedRoute from './components/auth/ProtectedRoute';

import Home from './pages/Home';
import Players from './pages/Players';
import PlayerProfile from './pages/PlayerProfile';
import Teams from './pages/Teams';
import TeamDetail from './pages/TeamDetail';
import Bracket from './pages/Bracket';
import Matches from './pages/Matches';
import MatchDetail from './pages/MatchDetail';
import Betting from './pages/Betting';
import Stats from './pages/Stats';
import Gallery from './pages/Gallery';
import MyPage from './pages/MyPage';
import ProfileSetup from './pages/ProfileSetup';
import NotFound from './pages/NotFound';

import AdminPanel from './pages/admin/AdminPanel';
import AdminPlayers from './pages/admin/AdminPlayers';
import AdminMatches from './pages/admin/AdminMatches';
import AdminErrors from './pages/admin/AdminErrors';

// Setup wizard steps
import SetupWizard from './pages/admin/setup/SetupWizard';
import StepFormat from './pages/admin/setup/StepFormat';
import StepPlayers from './pages/admin/setup/StepPlayers';
import StepTeams from './pages/admin/setup/StepTeams';
import StepFixtures from './pages/admin/setup/StepFixtures';
import StepBetting from './pages/admin/setup/StepBetting';

// Live tournament views
import LiveShell from './pages/admin/live/LiveShell';
import TVController from './pages/admin/live/TVController';
import TournamentProgress from './pages/admin/live/TournamentProgress';

import TVDisplay from './pages/tv/TVDisplay';

export default function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <HashRouter>
        <Routes>
          {/* TV routes — no nav/footer */}
          <Route element={<TVLayout />}>
            <Route path="/tv" element={<TVDisplay />} />
          </Route>

          {/* Main app routes */}
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="/players" element={<Players />} />
            <Route path="/players/:playerId" element={<PlayerProfile />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/teams/:teamId" element={<TeamDetail />} />
            <Route path="/bracket" element={<Bracket />} />
            <Route path="/matches" element={<ErrorBoundary><Matches /></ErrorBoundary>} />
            <Route path="/matches/:matchId" element={<ErrorBoundary><MatchDetail /></ErrorBoundary>} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/gallery" element={<Gallery />} />

            {/* Participant-only */}
            <Route path="/me" element={
              <ProtectedRoute requiredRole="participant">
                <MyPage />
              </ProtectedRoute>
            } />
            <Route path="/profile/setup" element={
              <ProtectedRoute requiredRole="participant">
                <ProfileSetup />
              </ProtectedRoute>
            } />
            <Route path="/betting" element={
              <ProtectedRoute requiredRole="participant">
                <Betting />
              </ProtectedRoute>
            } />

            {/* Admin-only */}
            <Route path="/admin" element={
              <ProtectedRoute requiredRole="admin">
                <AdminPanel />
              </ProtectedRoute>
            }>
              {/* Setup wizard */}
              <Route path="setup" element={<SetupWizard />}>
                <Route index element={<Navigate to="format" replace />} />
                <Route path="format" element={<StepFormat />} />
                <Route path="players" element={<StepPlayers />} />
                <Route path="teams" element={<StepTeams />} />
                <Route path="fixtures" element={<StepFixtures />} />
                <Route path="betting" element={<StepBetting />} />
              </Route>

              {/* Live tournament */}
              <Route path="live" element={<LiveShell />}>
                <Route index element={<Navigate to="matches" replace />} />
                <Route path="matches" element={<ErrorBoundary><AdminMatches /></ErrorBoundary>} />
                <Route path="tv" element={<TVController />} />
                <Route path="progress" element={<TournamentProgress />} />
                <Route path="players" element={<AdminPlayers />} />
                <Route path="errors" element={<AdminErrors />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}
