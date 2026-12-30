'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { History, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { WeightFigure } from '@/components/weight/weight-figure'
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
import { DECISION_LABEL, DECISION_TEXT_CLASS, DecisionIcon } from '@/components/decision'
import { EditSessionDialog } from '@/components/progress/edit-session-dialog'
import { shortDay } from '@/components/progress/format'
import { deleteLastWorkout } from '@/lib/data/mutations'
import { ASSISTANCE, WORKOUT_TYPE_LABEL, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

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
  // Shown inside the dialog: a toast would sit outside it, where the open modal hides it from screen readers.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function changeDeleteOpen(open: boolean) {
    if (deleting) return
    setDeleteError(null)
    setDeleteOpen(open)
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteLastWorkout(workout.id)
    } catch (error) {
      console.error('delete_last_workout failed', error)
      setDeleteError("Couldn't delete — try again")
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

  const completed = workout.lifts.reduce((sum, lift) => sum + lift.setsDone, 0)
  const total = workout.lifts.reduce((sum, lift) => sum + lift.setsTotal, 0)

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col md:py-5 lg:py-6">
      <div className="flex items-start justify-between gap-2">
        <h2 id={titleId}>
          <span className="flex items-center gap-2 leading-6 font-semibold text-muted-foreground">
            <History className="size-4" aria-hidden /> Last workout
          </span>
          <span className="mt-1 block text-3xl leading-11 font-bold tracking-tight lg:text-4xl lg:leading-12">
            {WORKOUT_TYPE_LABEL[workout.type]}
          </span>
        </h2>
        <div className="-mt-1.5 -mr-2 flex shrink-0 gap-1 text-muted-foreground">
          <Button variant="ghost" size="icon" aria-label="Edit last workout" title="Edit last workout" onClick={() => setEditOpen(true)}>
            <Pencil aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete last workout"
            title="Delete last workout"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>
      <p className="mt-1 text-sm leading-6 text-muted-foreground lg:text-base">
        {shortDay(workout.day)} · {completed} of {total} sets completed
      </p>
      <ul className="mt-4 divide-y border-t lg:mt-5">
        {workout.lifts.map(entry => {
          return (
            <li
              key={entry.liftId}
              className="grid min-h-15 grid-cols-[1fr_auto_5.25rem] items-center gap-2 lg:min-h-16 lg:grid-cols-[1fr_auto_6rem] lg:gap-4"
            >
              <div>
                <div className="leading-tight font-semibold lg:text-lg">{getMainLift(entry.liftId).name}</div>
                <div className="text-sm text-muted-foreground">{entry.setsDone}/{entry.setsTotal} sets</div>
              </div>
              <WeightFigure weightKg={entry.weightKg} decision={entry.decision} />
              <span className={cn(
                'flex items-center justify-end gap-1 text-sm font-semibold lg:text-base',
                DECISION_TEXT_CLASS[entry.decision],
              )}>
                <DecisionIcon decision={entry.decision} className="size-4" />
                {DECISION_LABEL[entry.decision]}
              </span>
            </li>
          )
        })}
      </ul>
      {assistance && <p className="pt-1 text-sm text-muted-foreground">{assistance}</p>}
      <div className="mt-auto pt-4">
        <Link
          href="/history"
          className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'w-full')}
        >
          View history
        </Link>
      </div>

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

      <Dialog open={deleteOpen} onOpenChange={changeDeleteOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete this workout?</DialogTitle>
            <DialogDescription>
              {WORKOUT_TYPE_LABEL[workout.type]} on {shortDay(workout.day)} will be permanently removed from your history.
              Your next workout will be based on the previous one.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="-my-2 text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="lg" className="sm:min-w-24" disabled={deleting} />}>
              Cancel
            </DialogClose>
            <Button variant="destructive" size="lg" className="sm:min-w-24" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
              Delete workout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
