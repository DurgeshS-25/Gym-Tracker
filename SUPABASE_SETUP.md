# Supabase setup (auth for two users)

Do these steps in order. Change `<project>` / `<team>` to your own values.

## 1. Run the SQL
1. Open `supabase/migrations/0001_auth_two_users.sql` and **replace the two placeholder emails**
   with our real Gmail addresses (lowercase).
2. Supabase Dashboard → **SQL Editor** → paste the file → Run.

This creates:
- `allowed_emails`: the allow-list. The API can't read it (RLS on, no policies).
- `hook_before_user_created`: the signup hook (enabled in step 2).
- `block_non_allowed_signup`: a backup `before insert` trigger on `auth.users`. It enforces the
  allow-list even if the hook is off.
- `profiles` + the `on_auth_user_created` trigger. A profile is created automatically
  (`display_name` comes from the email, `password_set = false`).
- `on_auth_user_password_set`: sets `password_set = true` once a password is actually saved.
- RLS: only users who have a `profiles` row can read profiles. Use `public.is_member()` on
  every future table.

3. Then paste and run `supabase/migrations/0002_ensure_profile.sql`. It adds `ensure_my_profile()`,
   which the app calls to create a missing `profiles` row for an allow-listed user, and it
   re-installs the signup trigger.

To change who's allowed later: `insert into allowed_emails values ('new@gmail.com');`
(or `delete from ...`) in the SQL editor.

## 2. Turn on the signup hook
Authentication → **Hooks** → *Before User Created* → Enable → type **Postgres** →
schema `public`, function `hook_before_user_created` → Save.

## 3. Email provider
Authentication → **Sign In / Providers** → **Email**:
- Enable Email provider: **on**
- Confirm email: **on**
- Leave "Allow new users to sign up" **on**. The hook and trigger already block everyone
  except us. Turning it off would also block our own first-time links.
- Minimum password length: 8 (matches the app)

## 4. URL configuration
Authentication → **URL Configuration**:
- **Site URL:** `https://<project>.vercel.app` (production URL)
- **Redirect URLs** (add each):
  - `http://localhost:5173/**`
  - `https://<project>.vercel.app/**`
  - `https://*-<team>.vercel.app/**` (Vercel preview deploys, e.g.
    `gym-tracker-git-feature-<team>.vercel.app`)

If a redirect URL is missing, the email link falls back to the Site URL. You'd land on
Home instead of `/set-password`.

## 5. Email sending (important)
Supabase's built-in mailer only sends to members of your Supabase org's team, and it allows
only a few emails per hour. Either:
- add both of us to the Supabase org team, or (better)
- Project Settings → **Authentication → SMTP Settings** → enable custom SMTP. Gmail SMTP with
  an App Password works (`smtp.gmail.com`, port 465), and so do Resend and Brevo.

## 6. (Optional) Email templates
Authentication → **Emails** → Templates:
- **Magic Link**: subject "Set up your Gym Tracker account". Body: keep the `{{ .ConfirmationURL }}` link.
- **Reset Password**: subject "Reset your Gym Tracker password". Keep `{{ .ConfirmationURL }}`.
- **Confirm signup**: used for the very first link to a new user. Customize it the same way.

## 7. App env vars
Copy `.env.example` to `.env.local` locally. Add the same two vars in Vercel → Project →
Settings → Environment Variables (Production + Preview):
```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon / publishable key>
```

## Quick test checklist
- [ ] `/setup` with a random email shows "This gym tracker is private…"
- [ ] `/setup` with our email sends a link. The link opens `/set-password`, saving a password goes Home
- [ ] Log out. Log in with email + password works
- [ ] "Forgot password?" sends a link → `/set-password` says "Reset your password" → works
- [ ] In the SQL editor: `select * from profiles;` shows `password_set = true`
