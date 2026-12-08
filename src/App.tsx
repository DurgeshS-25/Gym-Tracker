import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { PublicOnly, RequireAuth } from './auth/guards'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'
import SetupPage from './pages/SetupPage'
import SetPasswordPage from './pages/SetPasswordPage'
import HomePage from './pages/HomePage'
import CalendarPage from './pages/CalendarPage'
import ProgressPage from './pages/ProgressPage'
import WeekPage from './pages/WeekPage'
import FeedPage from './pages/FeedPage'
import SettingsPage from './pages/SettingsPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/setup" element={<SetupPage />} />
          </Route>

          {/* Reachable by any logged-in user: first-time setup and password reset. */}
          <Route path="/set-password" element={<SetPasswordPage />} />

          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/week" element={<WeekPage />} />
              <Route path="/feed" element={<FeedPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
