import { useEffect, useState } from 'react'
import { todayIn, type ISODate } from '../lib/dates'

/**
 * Today's date in a timezone, updated if the app stays open past midnight
 * (checked every minute and whenever the tab becomes visible again).
 */
export function useToday(timeZone: string): ISODate {
  const [today, setToday] = useState(() => todayIn(timeZone))

  useEffect(() => {
    const update = () => setToday(todayIn(timeZone))
    update()
    const id = window.setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timeZone])

  return today
}
