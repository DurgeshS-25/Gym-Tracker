# GymDuo: continue development (auth is DONE; build everything else)

## What already exists (don't rebuild it)
This repo is "GymDuo", a private gym consistency tracker for exactly two users:
me and my girlfriend. Already built and committed:
- Vite + React + TypeScript + Tailwind + React Router, Supabase client, deployed on Vercel
- Auth: first-time email link → /set-password → afterwards email + password login,
  forgot password, "Account not ready" screen, profile creation fix, two-email allowlist
- PWA icons
- HomePage.tsx is a placeholder ("You're in. Workouts go here.")

## Step 0 (do this first)
1. Read the existing code, supabase migrations and README. Summarize back to me in a few
   bullets: the current schema (especially `profiles`), routing, auth guard, and folder structure.
2. Save this entire prompt as `docs/SPEC.md` and create/update `CLAUDE.md` with a short
   project summary + "read docs/SPEC.md before working". That way future sessions keep the context.
3. Then show me the numbered build plan for the remaining features and wait for "next".

## How I want you to work
- One file or one function per step. For each, briefly explain what it does and why,
  then stop and wait for me to say "next".
- Reuse what exists (Supabase client, auth guard, profiles table). Extend; don't replace.
- New DB changes go in new migration files in supabase/migrations/. Regenerate TS types.
- Short, practical explanations. Explain any non-obvious logic (streak/consistency math).

## Core idea
The main goal is to **improve our gym consistency**. Each of us checks in on the days we
go to the gym, with a **photo as proof**. It doesn't matter whether we go together or
separately: each person checks in individually. The app shows progress, including which
days we went **together** and which days each of us went **solo**.

## Data model (new migrations)
- Extend `profiles` (if missing): display_name, avatar_color, weekly_goal (int, default 5),
  timezone (text, default 'America/Chicago').
- `checkins`: id, user_id (fk profiles), checkin_date (date, the LOCAL date in the user's
  timezone), photo_path (text, not null), note (text, nullable), created_at
  - unique (user_id, checkin_date): one check-in per person per day
- A view or SQL function returning, for a date range, per day: me / her / both / nobody.
  "Together" = both have a check-in on the same date. It's derived automatically; nobody marks it.
- RLS: both users can SELECT all check-ins and profiles; users can INSERT/UPDATE/DELETE
  only their own check-ins and update only their own profile. Keep existing allowlist/profile rules.

## Photo proof
- Private Supabase Storage bucket `checkin-photos`, path `{user_id}/{checkin_date}.jpg`.
- Storage policies: upload only into your own folder; both users can read all.
- Show photos via short-lived signed URLs.
- Client: compress/resize before upload (max ~1600px, JPEG ~0.8), handle iPhone HEIC if
  possible, `<input type="file" accept="image/*" capture="environment">`.
- Anti-cheat: check in only for *today* (user's timezone), plus logging *yesterday* once if
  forgotten. No further backdating. No photo = no check-in.
- Compute "today" in the user's timezone, not UTC (an 11pm workout counts for that day).
- Clear error states; a failed upload must never look like success.

## Workout plan
We follow the same weekly plan. Store it as a typed config `src/data/workoutPlan.ts`
(not in the DB), easy to edit.

Types:
- Day: { weekday: 'mon'..'sun', title, type: 'workout' | 'rest', blocks: Block[], finisher?: string }
- Block: { name, format?: string, exercises: Exercise[] }
- Exercise: { name, sets?: number, reps?: string }

Plan:
- Mon: Legs + cardio. Goblet squat 4×12 · Walking lunges 3×12 per leg · Leg press 3×15 ·
  Kettlebell swings 3×20. Finisher: 15 min incline walk (incline 10–12, ~3 mph)
- Tue: Upper circuit (4 rounds, 60–90s rest between rounds). Dumbbell bench press 12 ·
  Lat pulldown 12 · Dumbbell shoulder press 12 · Seated cable row 12. Finisher: 10 min bike or rower
- Wed: Cardio + core. Intervals 30s hard / 60s easy ×10 · Plank 3×45s ·
  Hanging knee raises 3×12 · Mountain climbers 3×30s
- Thu: Rest
- Fri: Legs + glutes. Romanian deadlift 4×10–12 · Hip thrust 3×12 ·
  Bulgarian split squat 3×10 per leg · Dumbbell step-ups 3×12 per leg. Finisher: 15 min stair climber
- Sat: Full-body circuit (4–5 rounds, 90s rest between rounds). Dumbbell thrusters 12 ·
  Push-ups 10–15 · Dumbbell rows 10 per arm · Squats or jump squats 15
- Sun: Rest

Rules: the plan is a guide; a check-in on ANY day (rest days too) counts toward consistency.
Exercise ticks during a session live in localStorage keyed by date (no DB) and reset daily.

## Screens (bottom tab nav, mobile-first)
1. **Home / Today** (replace the placeholder in HomePage.tsx):
   - Today's workout card with tickable exercises, or a "Rest day 😌" card
   - Big "I'm at the gym 📸" button → photo → optional note → save
   - Partner status: "She's checked in today 💪 your turn" / "You both went today 🔥"
   - This week: X / weekly_goal for both of us
2. **Calendar**: month view; days colored me only / her only / together / nobody.
   Tap a day → both photos (if any) + the planned workout for that weekday.
3. **Progress** (most important screen):
   - This week's progress rings for both
   - **Weekly-goal streak** (consecutive weeks hitting the goal): main metric
   - Current and best daily streak (secondary)
   - Consistency % over the last 4 and 12 weeks (days attended ÷ goal days)
   - Together vs solo counts + chart, together streak
   - Sessions-per-week trend for the last 12 weeks, both users
4. **Week**: the 7-day plan with today highlighted.
5. **Feed**: reverse-chronological photo feed of both our check-ins.
6. **Settings**: display name, weekly goal, timezone, logout.

## Quality bar
- Loading/error/empty states on every fetch. Small, readable components.
- Dark-mode friendly, big tap targets, a small celebration (confetti) when a weekly goal is hit.
- PWA: service worker must not cache Supabase API/auth/storage requests.
- Update the README at the end: new migrations, storage bucket + policies, and any new env vars.

## Later (don't build, ask me first)
- Reminder nudges (scheduled function emailing if someone is behind their weekly goal)
- Logging actual weights/reps per exercise for strength progress
- Edit/delete a check-in

Start with Step 0.
