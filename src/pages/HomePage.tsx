import { useAuth } from '../auth/AuthProvider'

export default function HomePage() {
  const { profile, signOut } = useAuth()
  return (
    <main className="page">
      <header className="topbar">
        <h1>Hi, {profile?.display_name}</h1>
        <button type="button" className="link" onClick={signOut}>Log out</button>
      </header>
      <p className="muted">You’re in. Workouts go here.</p>
    </main>
  )
}
