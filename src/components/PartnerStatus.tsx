import type { Profile } from '../lib/database.types'

// One line about today: who's checked in, and a nudge if it's your turn.
// Presentational only: the Home page passes in who has checked in.

type Props = {
  partner: Profile | null // null until the second person has an account
  meToday: boolean
  partnerToday: boolean
}

export default function PartnerStatus({ partner, meToday, partnerToday }: Props) {
  if (!partner) {
    return <StatusLine emoji="👋" text="Waiting for your partner to set up their account." />
  }

  const name = partner.display_name
  if (meToday && partnerToday) return <StatusLine emoji="🔥" text="You both went today!" highlight />
  if (partnerToday) return <StatusLine emoji="💪" text={`${name} checked in today. Your turn!`} color={partner.avatar_color} />
  if (meToday) return <StatusLine emoji="✅" text={`You’re in. ${name} hasn’t checked in yet.`} />
  return <StatusLine emoji="⏳" text="Nobody’s checked in yet today." />
}

function StatusLine(props: { emoji: string; text: string; highlight?: boolean; color?: string }) {
  const { emoji, text, highlight, color } = props
  return (
    <p
      role="status"
      className={`flex items-center gap-3 rounded-2xl border p-4 ${
        highlight ? 'border-accent/40 bg-accent/10 font-semibold text-accent' : 'border-border bg-card'
      }`}
      // Partner-colored left edge when the nudge is about them.
      style={color ? { borderLeft: `4px solid ${color}` } : undefined}
    >
      <span aria-hidden="true" className="text-xl">{emoji}</span>
      <span>{text}</span>
    </p>
  )
}
