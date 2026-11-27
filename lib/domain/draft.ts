import {
  ASSISTANCE,
  MAIN_LIFTS,
  MAX_WEIGHT_KG,
  WORKOUT_TYPES,
  assistanceFor,
  liftsFor,
  type Assistance,
  type AssistanceId,
  type Decision,
  type ExerciseId,
  type MainLift,
  type MainLiftId,
  type WorkoutType,
} from '@/lib/domain/catalog'
import { clampWeight, defaultDecision } from '@/lib/domain/progression'
import type { Plan, WorkoutRecord } from '@/lib/domain/types'

export interface DraftLift {
  weightKg: number
  /** Length = lift.sets. */
  done: boolean[]
  /** User override; null means "use defaultDecision". */
  decision: Decision | null
  edited: boolean
}

export interface Draft {
  version: 1
  workoutId: string
  type: WorkoutType
  showAssistance: boolean
  lifts: Record<MainLiftId, DraftLift>
  assistance: Record<AssistanceId, boolean[]>
  /** Epoch ms. */
  updatedAt: number
}

export type DraftAction =
  | { kind: 'setType'; type: WorkoutType }
  | { kind: 'setShowAssistance'; show: boolean }
  | { kind: 'setWeight'; liftId: MainLiftId; weightKg: number }
  | { kind: 'toggleSet'; exerciseId: ExerciseId; index: number }
  | { kind: 'toggleAllSets'; liftId: MainLiftId }
  | { kind: 'setDecision'; liftId: MainLiftId; decision: Decision }
  /** The history behind the plan changed (last workout edited or deleted): follow the new plan. */
  | { kind: 'rebase'; from: Plan; to: Plan }

export type SummaryItem =
  | { kind: 'lift'; liftId: MainLiftId; weightKg: number; setsDone: number; setsTotal: number; decision: Decision }
  | { kind: 'assistance'; exerciseId: AssistanceId; setsDone: number; setsTotal: number }

export interface SaveExercise {
  exercise_id: ExerciseId
  weight_kg: number | null
  sets_done: number
  sets_total: number
  decision: Decision | null
}

/** Keys match the `save_workout` RPC arguments. */
export interface SavePayload {
  p_id: string
  p_day: string
  p_type: WorkoutType
  p_exercises: SaveExercise[]
}

const DECISIONS: readonly Decision[] = ['increase', 'keep', 'reduce']

const countDone = (done: boolean[]) => done.filter(Boolean).length

export function createDraft(plan: Plan, workoutId: string, now: number): Draft {
  const lifts = {} as Record<MainLiftId, DraftLift>
  for (const lift of MAIN_LIFTS) {
    lifts[lift.id] = {
      weightKg: clampWeight(plan.weights[lift.id]),
      done: Array<boolean>(lift.sets).fill(false),
      decision: null,
      edited: false,
    }
  }
  const assistance = {} as Record<AssistanceId, boolean[]>
  for (const a of ASSISTANCE) assistance[a.id] = Array<boolean>(a.sets).fill(false)
  return { version: 1, workoutId, type: plan.type, showAssistance: false, lifts, assistance, updatedAt: now }
}

function isMainLiftId(id: ExerciseId): id is MainLiftId {
  return MAIN_LIFTS.some(l => l.id === id)
}

function toggleAt(done: boolean[], index: number): boolean[] {
  if (!Number.isInteger(index) || index < 0 || index >= done.length) return done
  return done.map((v, i) => (i === index ? !v : v))
}

function updateLift(draft: Draft, liftId: MainLiftId, patch: Partial<DraftLift>): Draft['lifts'] {
  return { ...draft.lifts, [liftId]: { ...draft.lifts[liftId], ...patch } }
}

/** Pure: returns a new draft with `updatedAt = now`, never mutates `draft`. */
export function draftReducer(draft: Draft, action: DraftAction, now: number): Draft {
  switch (action.kind) {
    case 'setType':
      return { ...draft, type: action.type, updatedAt: now }
    case 'setShowAssistance':
      return { ...draft, showAssistance: action.show, updatedAt: now }
    case 'setWeight':
      return {
        ...draft,
        lifts: updateLift(draft, action.liftId, { weightKg: clampWeight(action.weightKg), edited: true }),
        updatedAt: now,
      }
    case 'toggleSet': {
      const id = action.exerciseId
      if (isMainLiftId(id)) {
        return {
          ...draft,
          lifts: updateLift(draft, id, { done: toggleAt(draft.lifts[id].done, action.index) }),
          updatedAt: now,
        }
      }
      return {
        ...draft,
        assistance: { ...draft.assistance, [id]: toggleAt(draft.assistance[id], action.index) },
        updatedAt: now,
      }
    }
    case 'toggleAllSets': {
      const done = draft.lifts[action.liftId].done
      const fill = !done.every(Boolean)
      return { ...draft, lifts: updateLift(draft, action.liftId, { done: done.map(() => fill) }), updatedAt: now }
    }
    case 'setDecision':
      return { ...draft, lifts: updateLift(draft, action.liftId, { decision: action.decision }), updatedAt: now }
    case 'rebase': {
      // Weights the user set by hand stay; the rest follow the plan. The type follows the plan only
      // when the user hadn't changed it and nothing is ticked yet, so ticked sets never disappear.
      const lifts = { ...draft.lifts }
      for (const lift of MAIN_LIFTS) {
        if (!lifts[lift.id].edited) lifts[lift.id] = { ...lifts[lift.id], weightKg: clampWeight(action.to.weights[lift.id]) }
      }
      const type = draft.type === action.from.type && !isInProgress(draft) ? action.to.type : draft.type
      return { ...draft, type, lifts, updatedAt: now }
    }
  }
}

export function isInProgress(draft: Draft): boolean {
  return (
    MAIN_LIFTS.some(l => draft.lifts[l.id].done.some(Boolean)) ||
    ASSISTANCE.some(a => draft.assistance[a.id].some(Boolean))
  )
}

export function differsFromPlan(draft: Draft, plan: Plan): boolean {
  return draft.type !== plan.type || MAIN_LIFTS.some(l => draft.lifts[l.id].weightKg !== plan.weights[l.id])
}

export function visibleExercises(draft: Draft): { lifts: MainLift[]; assistance: Assistance[] } {
  return {
    lifts: liftsFor(draft.type),
    assistance: draft.showAssistance ? assistanceFor(draft.type) : [],
  }
}

export function summaryItems(draft: Draft): SummaryItem[] {
  const { lifts, assistance } = visibleExercises(draft)
  const items: SummaryItem[] = lifts.map(lift => {
    const entry = draft.lifts[lift.id]
    const setsDone = countDone(entry.done)
    const setsTotal = entry.done.length
    return {
      kind: 'lift',
      liftId: lift.id,
      weightKg: entry.weightKg,
      setsDone,
      setsTotal,
      decision: entry.decision ?? defaultDecision(setsDone, setsTotal),
    }
  })
  for (const a of assistance) {
    const done = draft.assistance[a.id]
    const setsDone = countDone(done)
    if (setsDone > 0) items.push({ kind: 'assistance', exerciseId: a.id, setsDone, setsTotal: done.length })
  }
  return items
}

/** A saved workout's entries as `update_last_workout` exercises; assistance with no sets is dropped, as on save. */
export function recordToExercises(record: Pick<WorkoutRecord, 'lifts' | 'assistance'>): SaveExercise[] {
  return [
    ...record.lifts.map(l => ({
      exercise_id: l.liftId,
      weight_kg: l.weightKg,
      sets_done: l.setsDone,
      sets_total: l.setsTotal,
      decision: l.decision,
    })),
    ...record.assistance
      .filter(a => a.setsDone > 0)
      .map(a => ({ exercise_id: a.exerciseId, weight_kg: null, sets_done: a.setsDone, sets_total: a.setsTotal, decision: null })),
  ]
}

export function toSavePayload(draft: Draft, day: string): SavePayload {
  return {
    p_id: draft.workoutId,
    p_day: day,
    p_type: draft.type,
    p_exercises: summaryItems(draft).map(item =>
      item.kind === 'lift'
        ? {
            exercise_id: item.liftId,
            weight_kg: item.weightKg,
            sets_done: item.setsDone,
            sets_total: item.setsTotal,
            decision: item.decision,
          }
        : {
            exercise_id: item.exerciseId,
            weight_kg: null,
            sets_done: item.setsDone,
            sets_total: item.setsTotal,
            decision: null,
          },
    ),
  }
}

// --- Parsing (localStorage / server rows are untrusted) ---

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function parseDone(v: unknown, sets: number): boolean[] | null {
  if (!Array.isArray(v) || v.length !== sets) return null
  return v.every(b => typeof b === 'boolean') ? [...v] : null
}

function parseLift(v: unknown, lift: MainLift): DraftLift | null {
  if (!isRecord(v)) return null
  const { weightKg, done, decision, edited } = v
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg < 0 || weightKg > MAX_WEIGHT_KG) return null
  if (decision !== null && !DECISIONS.includes(decision as Decision)) return null
  if (typeof edited !== 'boolean') return null
  const parsedDone = parseDone(done, lift.sets)
  if (!parsedDone) return null
  return { weightKg, done: parsedDone, decision: decision as Decision | null, edited }
}

function parseDraftUnsafe(raw: unknown): Draft | null {
  if (!isRecord(raw) || raw.version !== 1) return null
  const { workoutId, type, showAssistance, updatedAt } = raw
  if (typeof workoutId !== 'string' || workoutId === '') return null
  if (!WORKOUT_TYPES.includes(type as WorkoutType)) return null
  if (typeof showAssistance !== 'boolean') return null
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return null
  if (!isRecord(raw.lifts) || !isRecord(raw.assistance)) return null

  const lifts = {} as Record<MainLiftId, DraftLift>
  for (const lift of MAIN_LIFTS) {
    const parsed = parseLift(raw.lifts[lift.id], lift)
    if (!parsed) return null
    lifts[lift.id] = parsed
  }
  const assistance = {} as Record<AssistanceId, boolean[]>
  for (const a of ASSISTANCE) {
    const parsed = parseDone(raw.assistance[a.id], a.sets)
    if (!parsed) return null
    assistance[a.id] = parsed
  }
  return { version: 1, workoutId, type: type as WorkoutType, showAssistance, lifts, assistance, updatedAt }
}

/** Validates the full shape and `version === 1`; returns null on anything else. Never throws. */
export function parseDraft(raw: unknown): Draft | null {
  try {
    return parseDraftUnsafe(raw)
  } catch {
    return null
  }
}

/**
 * Decides which copy wins on load or focus.
 * - Unpushed local changes always win and get pushed.
 * - No server row and nothing unpushed: it was saved or discarded elsewhere, so drop the local copy.
 * - Otherwise the newer `updatedAt` wins; a newer local copy is pushed.
 */
export function resolveDraft(
  local: Draft | null,
  server: Draft | null,
  hasUnpushed: boolean,
): { draft: Draft | null; push: boolean } {
  if (local && hasUnpushed) return { draft: local, push: true }
  if (!server) return { draft: null, push: false }
  if (!local || server.updatedAt >= local.updatedAt) return { draft: server, push: false }
  return { draft: local, push: true }
}

/** The browser's local calendar date as YYYY-MM-DD (never the UTC date). */
export function toLocalDay(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
