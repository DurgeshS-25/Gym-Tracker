// Our shared weekly plan. Edit freely: it's plain data, not stored in the DB.
// The plan is a guide only: a check-in on ANY day (rest days too) counts.

import { WEEKDAYS, weekdayOf, type ISODate, type Weekday } from '../lib/dates'

export type Exercise = {
  name: string
  sets?: number
  /** Free text so it can say "12", "10–12", "12 per leg", "45s"... */
  reps?: string
}

export type Block = {
  name: string
  /** How the block is run, e.g. "4 rounds · 60–90s rest between rounds". */
  format?: string
  exercises: Exercise[]
}

export type Day = {
  weekday: Weekday
  title: string
  type: 'workout' | 'rest'
  blocks: Block[]
  finisher?: string
}

export const WORKOUT_PLAN: Record<Weekday, Day> = {
  mon: {
    weekday: 'mon',
    title: 'Legs + cardio',
    type: 'workout',
    blocks: [
      {
        name: 'Strength',
        exercises: [
          { name: 'Goblet squat', sets: 4, reps: '12' },
          { name: 'Walking lunges', sets: 3, reps: '12 per leg' },
          { name: 'Leg press', sets: 3, reps: '15' },
          { name: 'Kettlebell swings', sets: 3, reps: '20' },
        ],
      },
    ],
    finisher: '15 min incline walk (incline 10–12, ~3 mph)',
  },
  tue: {
    weekday: 'tue',
    title: 'Upper circuit',
    type: 'workout',
    blocks: [
      {
        name: 'Circuit',
        format: '4 rounds · 60–90s rest between rounds',
        exercises: [
          { name: 'Dumbbell bench press', reps: '12' },
          { name: 'Lat pulldown', reps: '12' },
          { name: 'Dumbbell shoulder press', reps: '12' },
          { name: 'Seated cable row', reps: '12' },
        ],
      },
    ],
    finisher: '10 min bike or rower',
  },
  wed: {
    weekday: 'wed',
    title: 'Cardio + core',
    type: 'workout',
    blocks: [
      {
        name: 'Cardio',
        exercises: [{ name: 'Intervals', sets: 10, reps: '30s hard / 60s easy' }],
      },
      {
        name: 'Core',
        exercises: [
          { name: 'Plank', sets: 3, reps: '45s' },
          { name: 'Hanging knee raises', sets: 3, reps: '12' },
          { name: 'Mountain climbers', sets: 3, reps: '30s' },
        ],
      },
    ],
  },
  thu: { weekday: 'thu', title: 'Rest', type: 'rest', blocks: [] },
  fri: {
    weekday: 'fri',
    title: 'Legs + glutes',
    type: 'workout',
    blocks: [
      {
        name: 'Strength',
        exercises: [
          { name: 'Romanian deadlift', sets: 4, reps: '10–12' },
          { name: 'Hip thrust', sets: 3, reps: '12' },
          { name: 'Bulgarian split squat', sets: 3, reps: '10 per leg' },
          { name: 'Dumbbell step-ups', sets: 3, reps: '12 per leg' },
        ],
      },
    ],
    finisher: '15 min stair climber',
  },
  sat: {
    weekday: 'sat',
    title: 'Full-body circuit',
    type: 'workout',
    blocks: [
      {
        name: 'Circuit',
        format: '4–5 rounds · 90s rest between rounds',
        exercises: [
          { name: 'Dumbbell thrusters', reps: '12' },
          { name: 'Push-ups', reps: '10–15' },
          { name: 'Dumbbell rows', reps: '10 per arm' },
          { name: 'Squats or jump squats', reps: '15' },
        ],
      },
    ],
  },
  sun: { weekday: 'sun', title: 'Rest', type: 'rest', blocks: [] },
}

/** The plan for a given date, e.g. planFor(todayIn(tz)). */
export function planFor(date: ISODate): Day {
  return WORKOUT_PLAN[weekdayOf(date)]
}

/** Plan days in Mon→Sun order, for the Week screen. */
export const PLAN_WEEK: Day[] = WEEKDAYS.map((w) => WORKOUT_PLAN[w])

/** "4×12", "×12" style label; empty if neither is set. */
export function formatSetsReps(ex: Exercise): string {
  if (ex.sets && ex.reps) return `${ex.sets}×${ex.reps}`
  if (ex.sets) return `${ex.sets} sets`
  return ex.reps ?? ''
}

/**
 * Stable key for ticking an exercise off (saved in localStorage per day).
 * Built from positions, so reordering the plan resets that day's ticks, which is harmless.
 */
export function exerciseKey(blockIndex: number, exerciseIndex: number): string {
  return `${blockIndex}.${exerciseIndex}`
}

/** Every tickable item for a day: all exercises, plus the finisher if there is one. */
export function tickKeys(day: Day): string[] {
  const keys = day.blocks.flatMap((b, bi) => b.exercises.map((_, ei) => exerciseKey(bi, ei)))
  return day.finisher ? [...keys, 'finisher'] : keys
}
