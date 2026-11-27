'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { DECISION_LABEL, DECISION_PILL_CLASS, DECISION_TEXT_CLASS } from '@/components/decision'
import { EditSessionDialog } from '@/components/progress/edit-session-dialog'
import { deleteLastWorkout } from '@/lib/data/mutations'
import { ASSISTANCE, WORKOUT_TYPE_LABEL, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

/** "2026-11-26" → "Thu, Nov 26", read as a local calendar date. */
function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function LastSessionCard({
  workout,
  onChanged,
}: {
  workout: WorkoutRecord
  /** Called after the workout was edited (with the new record) or deleted (with null), before the refresh. */
  onChanged: (next: WorkoutRecord | null) => void
}) {
  const titleId = useId()
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function confirmDelete() {
    setDeleting(true)
    try {
      await deleteLastWorkout(workout.id)
    } catch (error) {
      console.error('delete_last_workout failed', error)
      toast.error("Couldn't delete — try again")
      setDeleting(false)
      return
    }
    setDeleting(false)
    setDeleteOpen(false)
    onChanged(null)
    toast.success('Workout deleted')
    router.refresh()
  }

  const assistance = workout.assistance
    .map(a => `${ASSISTANCE.find(x => x.id === a.exerciseId)?.name ?? a.exerciseId} ${a.setsDone}/${a.setsTotal} sets`)
    .join(' · ')

  return (
    <section aria-labelledby={titleId}>
      <Card className="h-full">
        <CardHeader className="flex min-h-7 items-center gap-2">
          <CardTitle id={titleId} className="mr-auto text-lg font-semibold">
            <span className="text-muted-foreground">Last session · {shortDay(workout.day)} ·</span>{' '}
            <span className="whitespace-nowrap">{WORKOUT_TYPE_LABEL[workout.type]}</span>
          </CardTitle>
          <div className="-my-2 -mr-2 flex shrink-0">
            <Button variant="ghost" size="icon" aria-label="Edit last session" title="Edit" onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete last session"
              title="Delete"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y divide-border">
            {workout.lifts.map(entry => (
              <li
                key={entry.liftId}
                className="grid h-12 grid-cols-[1fr_auto_auto_auto] items-center gap-x-2.5 text-[15px] sm:gap-x-4 sm:text-base"
              >
                <span className="truncate">{getMainLift(entry.liftId).name}</span>
                <span className={cn('text-right font-semibold tabular-nums', DECISION_TEXT_CLASS[entry.decision])}>
                  {entry.weightKg} <span className="text-sm font-normal opacity-70">kg</span>
                </span>
                <span className="text-right text-sm text-muted-foreground tabular-nums">
                  {entry.setsDone}/{entry.setsTotal} sets
                </span>
                <span
                  className={cn(
                    'w-17 rounded-full sm:w-20 py-0.5 text-center text-xs font-medium',
                    DECISION_PILL_CLASS[entry.decision],
                  )}
                >
                  {DECISION_LABEL[entry.decision]}
                </span>
              </li>
            ))}
          </ul>
          {assistance && <p className="border-t pt-3 text-sm text-muted-foreground">{assistance}</p>}
        </CardContent>
      </Card>

      {/* Mounted only while open, so each edit starts from the saved record. */}
      {editOpen && (
        <EditSessionDialog
          key={workout.id}
          workout={workout}
          open={editOpen}
          onOpenChange={setEditOpen}
          onSaved={edited => {
            onChanged(edited)
            router.refresh()
          }}
        />
      )}

      <Dialog open={deleteOpen} onOpenChange={open => !deleting && setDeleteOpen(open)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete this session?</DialogTitle>
            <DialogDescription>
              {WORKOUT_TYPE_LABEL[workout.type]} on {shortDay(workout.day)} is removed from your history, and the next
              workout is planned from the session before it. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="h-11 sm:min-w-24" disabled={deleting} />}>
              Keep
            </DialogClose>
            <Button variant="destructive" className="h-11 sm:min-w-24" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
