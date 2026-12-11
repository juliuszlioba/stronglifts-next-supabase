'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { shortDay } from '@/components/progress/format'
import { DecisionPicker, SetsStepper, WeightFigure } from '@/components/session-rows'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'
import { updateLastWorkout } from '@/lib/data/mutations'
import { ASSISTANCE, WORKOUT_TYPE_LABEL, getMainLift, type MainLiftId } from '@/lib/domain/catalog'
import { recordToExercises } from '@/lib/domain/draft'
import { defaultDecision } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'

/** Mount only while open (or key it by workout id): the form starts from `workout` on mount. */
export function EditSessionDialog({
  workout,
  open,
  onOpenChange,
  onSaved,
}: {
  workout: WorkoutRecord
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the edited workout after the RPC succeeded. */
  onSaved: (edited: WorkoutRecord) => void
}) {
  const [lifts, setLifts] = useState(workout.lifts)
  const [assistance, setAssistance] = useState(workout.assistance)
  // A decision the user picked here sticks; otherwise it follows the sets, as on the summary.
  const [picked, setPicked] = useState<Set<MainLiftId>>(() => new Set())
  const [saving, setSaving] = useState(false)
  // Shown inside the dialog: a toast would sit outside it, where the open modal hides it from screen readers.
  const [error, setError] = useState<string | null>(null)

  const updateLift = (liftId: MainLiftId, patch: Partial<WorkoutRecord['lifts'][number]>) =>
    setLifts(ls => ls.map(l => (l.liftId === liftId ? { ...l, ...patch } : l)))

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)
    const edited: WorkoutRecord = { ...workout, lifts, assistance: assistance.filter(a => a.setsDone > 0) }
    try {
      await updateLastWorkout(workout.id, recordToExercises(edited))
    } catch (error) {
      console.error('update_last_workout failed', error)
      setError("Couldn't save changes — try again")
      setSaving(false)
      return
    }
    setSaving(false)
    onSaved(edited)
    onOpenChange(false)
    toast.success('Workout updated')
  }

  return (
    <Dialog open={open} onOpenChange={next => !saving && onOpenChange(next)}>
      <DialogContent showCloseButton={!saving} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit last session</DialogTitle>
          <DialogDescription>
            {WORKOUT_TYPE_LABEL[workout.type]} on {shortDay(workout.day)}
          </DialogDescription>
        </DialogHeader>

        {/* Mirrors the Last session list: hairline rows, each weight coloured by its decision. */}
        <ul className="flex flex-col divide-y border-y">
          {lifts.map(entry => {
            const name = getMainLift(entry.liftId).name
            return (
              <li key={entry.liftId} className="flex flex-col gap-2.5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-base">{name}</span>
                  <AdjustWeightDialog
                    liftName={name}
                    weightKg={entry.weightKg}
                    onChange={kg => updateLift(entry.liftId, { weightKg: kg })}
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        className="-mr-2 h-10 shrink-0 gap-1.5 rounded-[10px] px-2 hover:bg-muted dark:hover:bg-muted"
                        aria-label={`${name} ${entry.weightKg} kg`}
                        disabled={saving}
                      >
                        <WeightFigure weightKg={entry.weightKg} decision={entry.decision} />
                        <Pencil className="size-3.5 text-faint" aria-hidden />
                      </Button>
                    }
                  />
                </div>
                {/* Stacked on phones; one line from sm, with a fixed-width stepper so the rows align. */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <SetsStepper
                    name={name}
                    done={entry.setsDone}
                    total={entry.setsTotal}
                    disabled={saving}
                    className="sm:w-38 sm:pointer-coarse:w-44"
                    onChange={setsDone =>
                      updateLift(entry.liftId, {
                        setsDone,
                        ...(picked.has(entry.liftId) ? {} : { decision: defaultDecision(setsDone, entry.setsTotal) }),
                      })
                    }
                  />
                  <DecisionPicker
                    name={name}
                    value={entry.decision}
                    disabled={saving}
                    className="w-full sm:w-auto sm:flex-1"
                    onChange={decision => {
                      setPicked(p => new Set(p).add(entry.liftId))
                      updateLift(entry.liftId, { decision })
                    }}
                  />
                </div>
              </li>
            )
          })}
          {assistance.map(a => {
            const name = ASSISTANCE.find(x => x.id === a.exerciseId)?.name ?? a.exerciseId
            return (
              <li key={a.exerciseId} className="flex items-center justify-between gap-3 py-3">
                <span className="truncate text-[15px] text-muted-foreground">{name}</span>
                <SetsStepper
                  name={name}
                  done={a.setsDone}
                  total={a.setsTotal}
                  disabled={saving}
                  className="w-38 pointer-coarse:w-44"
                  onChange={setsDone =>
                    setAssistance(list => list.map(x => (x.exerciseId === a.exerciseId ? { ...x, setsDone } : x)))
                  }
                />
              </li>
            )
          })}
        </ul>

        {error && (
          <p role="alert" className="-mb-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" size="lg" className="sm:min-w-24" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {/* The text stays "Save changes" so the visible label and the accessible name always match. */}
          <Button size="lg" className="sm:min-w-28" aria-busy={saving} disabled={saving} onClick={save}>
            {saving && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
