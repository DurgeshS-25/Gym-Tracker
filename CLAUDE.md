# GymDuo (Gym Tracker)

Private gym consistency tracker for exactly two users. Each person checks in with a photo on
gym days; the app shows streaks, weekly-goal progress, and together vs solo days.

**Read [docs/SPEC.md](docs/SPEC.md) before working.** It is the full feature spec and the
working agreement (one file or function per step, then wait for "next").

## Stack
- Vite + React 19 + TypeScript, React Router (`react-router`), Tailwind v4 via `@tailwindcss/vite`.
  Use Tailwind for new UI. Theme colors in `src/index.css` are available as classes
  (`bg-card`, `text-muted`, `border-border`, `bg-accent`, `text-error`...). The older auth-screen
  CSS lives in `@layer components` so utilities override it.
- Supabase (auth, Postgres, Storage); client in `src/lib/supabase.ts`. Deployed on Vercel (SPA rewrite in `vercel.json`).

## Conventions
- DB changes: new numbered files in `supabase/migrations/`, run by hand in the Supabase SQL Editor.
  Never edit an applied migration.
- Every new table is gated by RLS with `public.is_member()` (see 0001).
- Auth state comes from `useAuth()` (`src/auth/AuthProvider.tsx`); logged-in routes go inside
  `<RequireAuth />` in `src/App.tsx`.
- Checks: `npm run build` (runs `tsc -b` then vite build).
