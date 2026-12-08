# GymDuo (Gym Tracker)

A private gym consistency tracker for two people. Each of you checks in on the days you go,
with a photo as proof. The app shows weekly-goal streaks, consistency, and which days you went
together or solo.

React + Vite + TypeScript + Tailwind v4 + Supabase. Web app, deployed on Vercel.
The full spec is in [docs/SPEC.md](docs/SPEC.md).

```bash
cp .env.example .env.local   # fill in Supabase URL + anon key
npm install
npm run dev                  # http://localhost:5173
npm run build                # type-check + production build
```

There are no new env vars beyond `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Backend setup
Auth setup (auth hook, redirect URLs, SMTP) is in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

Run every migration **in order** in Supabase → SQL Editor. Each file is safe to re-run.

| File | What it does |
|---|---|
| `0001_auth_two_users.sql` | Email allow-list, signup hook + trigger, `profiles`, `is_member()` |
| `0002_ensure_profile.sql` | `ensure_my_profile()`: the app creates a missing profile row |
| `0003_profile_settings.sql` | `profiles.avatar_color`, `weekly_goal` (1–7, default 5), `timezone` (validated) |
| `0004_checkins.sql` | `checkins` table + RLS. Insert trigger: date must be today/yesterday in your timezone, and the photo must already be uploaded |
| `0005_day_status.sql` | `day_status(from, to)`: per day `me` / `partner` / `both` / `none` |
| `0006_checkin_photos.sql` | Private `checkin-photos` storage bucket + policies |
| `0007_chart_colors.sql` | Deeper default avatar colors that read well on the dark theme |

### Storage bucket: `checkin-photos`
Created by `0006`, so you don't have to set it up in the dashboard.
- Private, JPEG only, 5 MB max. Path: `{user_id}/{YYYY-MM-DD}.jpg`
- **Read:** both members (photos are shown through 30-minute signed URLs)
- **Upload:** only into your own folder
- **Replace/delete:** only your own photo, and only while no check-in uses it (retry and cleanup
  after a failed save). Proof can't be swapped after a check-in.

If `0006` fails with "must be owner of table objects", create the bucket in Storage and add the
same four policies under Storage → Policies.

## Screens
| Route | Screen |
|---|---|
| `/` | Today: partner status, "I'm at the gym 📸" check-in, today's workout (tick exercises off), this week |
| `/calendar` | Month view colored together / you / partner. Tap a day for photos + the planned workout |
| `/progress` | Weekly rings, weekly-goal streak, consistency %, daily streaks, together vs solo, 12-week trend |
| `/week` | The 7-day plan, today highlighted |
| `/feed` | Photo feed of both your check-ins |
| `/settings` | Display name, weekly goal, timezone, change password, log out |
| `/login`, `/setup`, `/set-password` | Auth (email link the first time, then email + password) |

## How things work
- **Workout plan:** `src/data/workoutPlan.ts`. Edit it and redeploy. Exercise ticks are kept per
  day in localStorage only.
- **Dates:** everything is a `'YYYY-MM-DD'` string in the user's timezone (`src/lib/dates.ts`).
  "Today" is the same in the app and in the database's check-in rule.
- **Stats:** pure functions in `src/lib/stats.ts`, with the definitions in comments. Weeks run
  Mon–Sun. A current week that hasn't hit its goal yet never breaks a streak.
- **Check-in save:** the photo is compressed in the browser (max 1600px, JPEG 0.8, HEIC
  converted), uploaded, then the row is inserted. If the insert fails the photo is deleted and an
  error is shown (`src/lib/checkins.ts`).
- **DB types:** `src/lib/database.types.ts` is hand-written to match the migrations. Update it
  when you add a migration, or generate it with
  `npx supabase gen types typescript --project-id <ref> --schema public`.
