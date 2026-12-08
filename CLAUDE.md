# GymDuo (Gym Tracker)

Private gym consistency tracker for exactly two users. Each person checks in with a photo on
gym days; the app shows streaks, weekly-goal progress, and together vs solo days.

**Read [docs/SPEC.md](docs/SPEC.md) before working.** It is the full feature spec.
Status (2026-12-07): every screen in the spec is built. It's a web app only: the user chose
to skip the PWA (manifest/service worker). The spec's "Later" items aren't built; ask first.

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

## Layout
- `src/lib/`: Supabase calls (`checkins.ts`, `profiles.ts`), `dates.ts`, `stats.ts` (pure, tested
  by hand), `photos.ts`, `confetti.ts`, `database.types.ts` (hand-written; update with each migration).
- `src/hooks/`: `useAsync` (loading/error/data for every fetch), `useMembers`/`useMe`, `useToday`, `usePhotoUrls`.
- `src/components/`: Today parts, `WeeklyBarChart` (SVG, no chart lib), `DayDetail`, `ui.tsx`.
- `src/pages/`: one per route. `src/data/workoutPlan.ts`: the plan.
- Chart colors: avatar green `#1fb257`, pink `#ec4899`, together violet `#8b5cf6` (validated on the dark card surface).
