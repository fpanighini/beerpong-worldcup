import { HashRouter, Routes, Route } from 'react-router-dom';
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
import AdminTournament from './pages/admin/AdminTournament';
import AdminMatches from './pages/admin/AdminMatches';
import AdminBetting from './pages/admin/AdminBetting';
import AdminErrors from './pages/admin/AdminErrors';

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
              <Route index element={<AdminPlayers />} />
              <Route path="players" element={<AdminPlayers />} />
              <Route path="tournament" element={<AdminTournament />} />
              <Route path="matches" element={<ErrorBoundary><AdminMatches /></ErrorBoundary>} />
              <Route path="betting" element={<AdminBetting />} />
              <Route path="errors" element={<AdminErrors />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}
