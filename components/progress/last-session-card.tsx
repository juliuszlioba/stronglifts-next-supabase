'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
import { DECISION_DOT_CLASS, DECISION_LABEL, DECISION_TEXT_CLASS } from '@/components/decision'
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

  return (
    <section aria-labelledby={titleId}>
      {/* Open section: no box. The top padding lines its title up with the Next panel beside it. */}
      <div className="flex flex-col gap-3 md:pt-6">
        <div className="flex min-h-10 items-center gap-2">
          <h2 id={titleId} className="mr-auto flex flex-col gap-0.5">
            <span className="eyebrow">Last session · {shortDay(workout.day)}</span>{' '}
            <span className="text-xl font-semibold tracking-tight whitespace-nowrap">{WORKOUT_TYPE_LABEL[workout.type]}</span>
          </h2>
          <div className="-mr-2 flex shrink-0 text-muted-foreground">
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
        <ul className="flex flex-col border-y">
          {workout.lifts.map(entry => (
            <li
              key={entry.liftId}
              className="grid h-15 grid-cols-[1fr_auto_auto_5.5rem] items-center gap-x-3 border-b text-[15px] last:border-b-0 sm:gap-x-4 sm:text-base"
            >
              <span className="truncate">{getMainLift(entry.liftId).name}</span>
              <span className={cn('text-right font-mono text-xl font-semibold tracking-tight tabular-nums', DECISION_TEXT_CLASS[entry.decision])}>
                {entry.weightKg} <span className="font-sans text-xs font-medium tracking-normal text-muted-foreground">kg</span>
              </span>
              <span className="text-right font-mono text-[13px] text-muted-foreground tabular-nums">
                {entry.setsDone}/{entry.setsTotal} sets
              </span>
              <span className={cn(DECISION_DOT_CLASS, DECISION_TEXT_CLASS[entry.decision])}>{DECISION_LABEL[entry.decision]}</span>
            </li>
          ))}
        </ul>
        {assistance && <p className="pt-1 text-[13px] text-muted-foreground">{assistance}</p>}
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
