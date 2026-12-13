'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDownRight, ArrowUpRight, History, Minus, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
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
import { DECISION_LABEL } from '@/components/decision'
import { EditSessionDialog } from '@/components/progress/edit-session-dialog'
import { shortDay } from '@/components/progress/format'
import { deleteLastWorkout } from '@/lib/data/mutations'
import { ASSISTANCE, WORKOUT_TYPE_LABEL, getMainLift } from '@/lib/domain/catalog'
import type { WorkoutRecord } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

const decisionIcons = { increase: ArrowUpRight, keep: Minus, reduce: ArrowDownRight }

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
            <History className="size-4" aria-hidden /> Last session
          </span>
          <span className="mt-1 block text-3xl leading-11 font-bold tracking-tight lg:text-4xl lg:leading-12">
            {WORKOUT_TYPE_LABEL[workout.type]}
          </span>
        </h2>
        <div className="-mt-1.5 -mr-2 flex shrink-0 gap-1 text-muted-foreground">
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
      </div>
      <p className="mt-1 text-sm leading-6 text-muted-foreground lg:text-base">
        {shortDay(workout.day)} · {completed} of {total} sets completed
      </p>
      <ul className="mt-4 divide-y border-t lg:mt-5">
        {workout.lifts.map(entry => {
          const Icon = decisionIcons[entry.decision]
          return (
            <li
              key={entry.liftId}
              className="grid min-h-15 grid-cols-[1fr_auto_5.25rem] items-center gap-2 lg:min-h-16 lg:grid-cols-[1fr_auto_6rem] lg:gap-4"
            >
              <div>
                <div className="leading-tight font-semibold lg:text-lg">{getMainLift(entry.liftId).name}</div>
                <div className="text-sm text-muted-foreground">{entry.setsDone}/{entry.setsTotal} sets</div>
              </div>
              <span className="text-xl font-semibold tracking-tight tabular-nums lg:text-2xl">
                {entry.weightKg} <span className="text-sm font-medium tracking-normal text-muted-foreground lg:text-base">kg</span>
              </span>
              <span className={cn(
                'flex items-center justify-end gap-1 text-sm font-semibold lg:text-base',
                entry.decision === 'increase' && 'text-emerald-400',
                entry.decision === 'reduce' && 'text-danger',
              )}>
                <Icon className="size-4" aria-hidden />
                {DECISION_LABEL[entry.decision]}
              </span>
            </li>
          )
        })}
      </ul>
      {assistance && <p className="pt-1 text-sm text-muted-foreground">{assistance}</p>}
      <div className="mt-auto pt-4">
        <a
          href="#history"
          className={cn(buttonVariants({ variant: 'secondary' }), 'h-13 w-full rounded-xl text-base')}
        >
          View history
        </a>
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
            <DialogTitle>Delete this session?</DialogTitle>
            <DialogDescription>
              {WORKOUT_TYPE_LABEL[workout.type]} on {shortDay(workout.day)} is removed from your history, and the next
              workout is planned from the session before it. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="-my-2 text-sm text-destructive">
              {deleteError}
            </p>
          )}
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
