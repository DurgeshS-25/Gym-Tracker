import { useEffect, useRef, useState } from 'react'
import { createCheckin, CheckinError } from '../lib/checkins'
import { preparePhoto, PhotoError, type PreparedPhoto } from '../lib/photos'
import { addDays, type ISODate } from '../lib/dates'
import type { Checkin } from '../lib/database.types'

// "I'm at the gym 📸" → camera → preview + optional note → save.
//
// States:
//   idle      → big button (or "checked in ✓" if today is done)
//   preparing → resizing / converting the photo
//   review    → photo preview, note, Save / Retake / Cancel
//   saving    → upload + insert in progress (buttons locked)
// Errors keep you in `review` with the photo, so retrying doesn't mean retaking.
// We only report success after createCheckin() resolves, i.e. the row exists.

type Props = {
  userId: string
  today: ISODate
  checkedInToday: boolean
  checkedInYesterday: boolean
  onSaved: (checkin: Checkin) => void
}

type Step =
  | { kind: 'idle' }
  | { kind: 'preparing'; date: ISODate }
  | { kind: 'review'; date: ISODate; photo: PreparedPhoto; previewUrl: string }
  | { kind: 'saving'; date: ISODate; photo: PreparedPhoto; previewUrl: string }

export default function CheckInFlow({ userId, today, checkedInToday, checkedInYesterday, onSaved }: Props) {
  const yesterday = addDays(today, -1)
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [targetDate, setTargetDate] = useState<ISODate>(today)
  // Two inputs: camera-only for today, camera-or-library for yesterday. They're
  // clicked synchronously in the tap handler, which iOS requires to open a picker.
  const cameraRef = useRef<HTMLInputElement>(null)
  const libraryRef = useRef<HTMLInputElement>(null)

  // Free the preview image when it's replaced or the component goes away.
  const previewUrl = 'previewUrl' in step ? step.previewUrl : null
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  function openPicker(date: ISODate) {
    setTargetDate(date)
    setError(null)
    ;(date === today ? cameraRef : libraryRef).current?.click()
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again after a retake
    if (!file) return

    setStep({ kind: 'preparing', date: targetDate })
    try {
      const photo = await preparePhoto(file)
      setStep({ kind: 'review', date: targetDate, photo, previewUrl: URL.createObjectURL(photo.blob) })
    } catch (err) {
      setStep({ kind: 'idle' })
      setError(err instanceof PhotoError ? err.message : 'Couldn’t read that photo. Try again.')
    }
  }

  async function save() {
    if (step.kind !== 'review') return
    setStep({ ...step, kind: 'saving' })
    setError(null)
    try {
      const checkin = await createCheckin({ userId, date: step.date, photo: step.photo.blob, note })
      setStep({ kind: 'idle' })
      setNote('')
      onSaved(checkin)
    } catch (err) {
      setStep({ ...step, kind: 'review' })
      setError(err instanceof CheckinError ? err.message : 'Something went wrong. Nothing was saved, so try again.')
    }
  }

  function cancel() {
    setStep({ kind: 'idle' })
    setNote('')
    setError(null)
  }

  // Today: open the camera directly. Yesterday: allow picking an existing photo.
  const fileInput = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="hidden" />
      <input ref={libraryRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
    </>
  )

  // ---- review / saving ----
  if (step.kind === 'review' || step.kind === 'saving') {
    const saving = step.kind === 'saving'
    return (
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        {fileInput}
        <h2 className="text-lg font-semibold">
          {step.date === today ? 'Check in for today' : 'Check in for yesterday'}
        </h2>
        <img
          src={step.previewUrl}
          alt="Your check-in photo"
          className="max-h-[50dvh] w-full rounded-xl object-cover"
        />
        <label>
          Note (optional)
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={280}
            rows={2}
            disabled={saving}
            placeholder="Leg day destroyed me"
            className="resize-none rounded-[10px] border border-border bg-bg p-3 text-base text-text"
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" onClick={save} disabled={saving} className="min-h-14 text-lg">
          {saving ? 'Saving…' : 'Save check-in'}
        </button>
        <div className="flex justify-center gap-6">
          <button type="button" className="link" onClick={() => openPicker(step.date)} disabled={saving}>
            Retake
          </button>
          <button type="button" className="link" onClick={cancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </section>
    )
  }

  // ---- idle / preparing ----
  const preparing = step.kind === 'preparing'
  return (
    <section className="flex flex-col gap-2">
      {fileInput}
      {checkedInToday ? (
        <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-center font-semibold text-accent">
          Checked in today ✓
        </div>
      ) : (
        <button
          type="button"
          onClick={() => openPicker(today)}
          disabled={preparing}
          className="min-h-16 rounded-2xl text-xl font-bold"
        >
          {preparing && step.date === today ? 'Processing photo…' : 'I’m at the gym 📸'}
        </button>
      )}

      {!checkedInYesterday && (
        <button
          type="button"
          className="link text-sm"
          onClick={() => openPicker(yesterday)}
          disabled={preparing}
        >
          {preparing && step.date === yesterday ? 'Processing photo…' : 'Forgot yesterday? Log it with a photo'}
        </button>
      )}

      {error && <p className="error text-center" role="alert">{error}</p>}
    </section>
  )
}
