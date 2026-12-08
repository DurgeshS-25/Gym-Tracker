import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { PublicOnly, RequireAuth } from './auth/guards'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'
import SetupPage from './pages/SetupPage'
import SetPasswordPage from './pages/SetPasswordPage'
import HomePage from './pages/HomePage'

// Temporary stand-in until each screen is built.
function ComingSoon({ title }: { title: string }) {
  return (
    <main className="page">
      <h1>{title}</h1>
      <p className="muted">Coming soon.</p>
    </main>
  )
}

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
              <Route path="/calendar" element={<ComingSoon title="Calendar" />} />
              <Route path="/progress" element={<ComingSoon title="Progress" />} />
              <Route path="/week" element={<ComingSoon title="Week" />} />
              <Route path="/feed" element={<ComingSoon title="Feed" />} />
              <Route path="/settings" element={<ComingSoon title="Settings" />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
