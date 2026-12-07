# Gym Tracker

React + Vite + TypeScript + Supabase. Only two people can have an account.

```bash
cp .env.example .env.local   # fill in Supabase URL + anon key
npm install
npm run dev                  # http://localhost:5173
```

Backend setup (SQL, auth hook, redirect URLs, SMTP): see [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

## Auth flow
| Route | What it does |
|---|---|
| `/login` | Email + password, "Forgot password?" link, "First time?" link |
| `/setup` | Enter email → magic link → "Check your Gmail" |
| `/set-password` | Create or reset password (min 8). Logged-in users with `password_set = false` are always sent here |
| `/` | Home (requires login + password set) |

Sessions stay saved in localStorage and refresh automatically, so you stay logged in on your phone.
