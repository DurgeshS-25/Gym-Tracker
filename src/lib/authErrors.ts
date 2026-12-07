import type { AuthError } from '@supabase/supabase-js'

export const NOT_ALLOWED_MESSAGE =
  "This gym tracker is private, and that email isn't on the list. Use one of our two Gmail addresses."

/** Turn Supabase auth errors into something friendly for the Login/Setup screens. */
export function friendlyAuthError(error: AuthError | Error | null | undefined): string | null {
  if (!error) return null
  const msg = error.message ?? ''
  const status = 'status' in error ? (error as AuthError).status : undefined

  // Before User Created hook → 403 "NOT_ALLOWED: ..."
  // Backup trigger on auth.users → 500 "Database error saving new user"
  if (
    msg.includes('NOT_ALLOWED') ||
    /database error saving new user/i.test(msg) ||
    /signups? not allowed/i.test(msg)
  ) {
    return NOT_ALLOWED_MESSAGE
  }
  if (/invalid login credentials/i.test(msg)) {
    return "Email or password is wrong. First time here? Use “First time? Set up your account”."
  }
  if (/email address not authorized/i.test(msg)) {
    // Supabase's built-in mailer only emails project team members; set up custom SMTP.
    return "Supabase refused to send to that address. Set up custom SMTP (see SUPABASE_SETUP.md)."
  }
  if (/email not confirmed/i.test(msg)) {
    return 'Your email isn’t confirmed yet. Open the link we sent to your Gmail.'
  }
  const code = 'code' in error ? (error as AuthError).code : undefined
  if (code === 'over_email_send_rate_limit' || /email rate limit/i.test(msg)) {
    return 'Supabase’s hourly email limit was reached. Try again in up to an hour, or use the newest link already in your Gmail.'
  }
  const wait = msg.match(/after (\d+) seconds?/i)
  if (wait) {
    return `Please wait ${wait[1]} seconds before requesting another email.`
  }
  if (status === 429 || /rate limit|too many|for security purposes/i.test(msg)) {
    return 'Too many attempts. Wait a few minutes and try again.'
  }
  if (/should be different/i.test(msg)) {
    return 'Choose a password different from your current one.'
  }
  if (/weak|at least/i.test(msg) && /password/i.test(msg)) {
    return msg
  }
  return msg || 'Something went wrong. Please try again.'
}

/** Errors Supabase puts in the URL when an email link is expired or invalid. */
export function readUrlAuthError(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
  const code = params.get('error_code')
  const desc = params.get('error_description')
  if (!code && !desc) return null
  if (code === 'otp_expired') {
    return 'That email link has expired or was already used. Request a new one.'
  }
  return desc?.replace(/\+/g, ' ') ?? 'That email link is invalid. Request a new one.'
}
