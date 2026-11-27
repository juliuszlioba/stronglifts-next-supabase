'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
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
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AdjustWeightDialog } from '@/components/weight/adjust-weight-dialog'
import { updateLastWorkout } from '@/lib/data/mutations'
import { ASSISTANCE, getMainLift, type Decision, type MainLiftId } from '@/lib/domain/catalog'
import { recordToExercises } from '@/lib/domain/draft'
import { defaultDecision } from '@/lib/domain/progression'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

const DECISION_OPTIONS: { value: Decision; label: string; pressed: string }[] = [
  { value: 'reduce', label: 'Decrease', pressed: 'aria-pressed:text-red-500 aria-pressed:border-red-500/60' },
  { value: 'keep', label: 'Same', pressed: 'aria-pressed:text-amber-400 aria-pressed:border-amber-400/60' },
  { value: 'increase', label: 'Increase', pressed: 'aria-pressed:text-primary aria-pressed:border-primary/60' },
]

function SetsStepper({
  name,
  done,
  total,
  disabled,
  onChange,
}: {
  name: string
  done: number
  total: number
  disabled: boolean
  onChange: (done: number) => void
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`${name} sets`}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-9"
        aria-label={`${name} one set fewer`}
        disabled={disabled || done <= 0}
        onClick={() => onChange(done - 1)}
      >
        <Minus aria-hidden />
      </Button>
      <output aria-live="polite" className="w-16 text-center tabular-nums">
        {done}/{total} sets
      </output>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-9"
        aria-label={`${name} one set more`}
        disabled={disabled || done >= total}
        onClick={() => onChange(done + 1)}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  )
}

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

  const updateLift = (liftId: MainLiftId, patch: Partial<WorkoutRecord['lifts'][number]>) =>
    setLifts(ls => ls.map(l => (l.liftId === liftId ? { ...l, ...patch } : l)))

  async function save() {
    if (saving) return
    setSaving(true)
    const edited: WorkoutRecord = { ...workout, lifts, assistance: assistance.filter(a => a.setsDone > 0) }
    try {
      await updateLastWorkout(workout.id, recordToExercises(edited))
    } catch (error) {
      console.error('update_last_workout failed', error)
      toast.error("Couldn't save changes — try again")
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
          <DialogDescription>Correct the weights, sets and decisions you saved.</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col divide-y divide-border">
          {lifts.map(entry => {
            const name = getMainLift(entry.liftId).name
            return (
              <li key={entry.liftId} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base">{name}</span>
                  <div className="flex items-center gap-2">
                    <AdjustWeightDialog
                      liftName={name}
                      weightKg={entry.weightKg}
                      onChange={kg => updateLift(entry.liftId, { weightKg: kg })}
                      trigger={
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 tabular-nums"
                          aria-label={`${name} ${entry.weightKg} kg`}
                          disabled={saving}
                        >
                          <strong className="font-semibold">{entry.weightKg}</strong>
                          <span className="text-muted-foreground">kg</span>
                        </Button>
                      }
                    />
                    <SetsStepper
                      name={name}
                      done={entry.setsDone}
                      total={entry.setsTotal}
                      disabled={saving}
                      onChange={setsDone =>
                        updateLift(entry.liftId, {
                          setsDone,
                          ...(picked.has(entry.liftId) ? {} : { decision: defaultDecision(setsDone, entry.setsTotal) }),
                        })
                      }
                    />
                  </div>
                </div>
                <ToggleGroup
                  aria-label={`${name} decision`}
                  variant="outline"
                  spacing={0}
                  className="w-full"
                  value={[entry.decision]}
                  disabled={saving}
                  onValueChange={(value: unknown[]) => {
                    // Clicking the selected item would empty the group: keep exactly one selected.
                    const next = value[0] as Decision | undefined
                    if (!next || next === entry.decision) return
                    setPicked(p => new Set(p).add(entry.liftId))
                    updateLift(entry.liftId, { decision: next })
                  }}
                >
                  {DECISION_OPTIONS.map(opt => (
                    <ToggleGroupItem
                      key={opt.value}
                      value={opt.value}
                      className={cn('h-11 flex-1 aria-pressed:bg-muted', opt.pressed)}
                    >
                      {opt.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </li>
            )
          })}
        </ul>

        {assistance.length > 0 && (
          <>
            <Separator />
            <ul className="flex flex-col gap-2">
              {assistance.map(a => {
                const name = ASSISTANCE.find(x => x.id === a.exerciseId)?.name ?? a.exerciseId
                return (
                  <li key={a.exerciseId} className="flex items-center justify-between gap-3">
                    <span className="text-sm">{name}</span>
                    <SetsStepper
                      name={name}
                      done={a.setsDone}
                      total={a.setsTotal}
                      disabled={saving}
                      onChange={setsDone =>
                        setAssistance(list => list.map(x => (x.exerciseId === a.exerciseId ? { ...x, setsDone } : x)))
                      }
                    />
                  </li>
                )
              })}
            </ul>
          </>
        )}

        <DialogFooter>
          <Button variant="outline" className="h-11 sm:min-w-24" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {/* aria-label keeps the name "Save changes" while the text reads "Saving…". */}
          <Button
            className="h-11 sm:min-w-24"
            aria-label="Save changes"
            aria-busy={saving}
            disabled={saving}
            onClick={save}
          >
            {saving && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
