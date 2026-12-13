'use client'

import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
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
import { SEGMENTED_GROUP_CLASS, SEGMENTED_ITEM_CLASS } from '@/components/ui/segmented'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AssistanceRow } from '@/components/workout/assistance-row'
import { MainLiftRow } from '@/components/workout/main-lift-row'
import { SummaryDialog } from '@/components/workout/summary-dialog'
import { WORKOUT_TYPES, WORKOUT_TYPE_LABEL, type WorkoutType } from '@/lib/domain/catalog'
import { visibleExercises, type Draft } from '@/lib/domain/draft'
import type { Plan } from '@/lib/domain/types'
import { useDraftSync } from '@/lib/draft/use-draft-sync'
import { cn } from '@/lib/utils'

/** Visible labels; the full name ("Workout A") stays the accessible name. */
const SHORT_TYPE_LABEL: Record<WorkoutType, string> = { workout_a: 'A', workout_b: 'B', workout_c: 'Custom' }

/** Tonal chip; on, it turns lime-tinted. */
const CHIP_CLASS =
  'h-11 rounded-[10px] bg-card px-3.5 text-muted-foreground hover:bg-muted aria-pressed:bg-primary/12 aria-pressed:text-primary aria-pressed:hover:bg-primary/18'

const noSubscribe = () => () => {}
const shortDate = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const noDate = () => null

/** "Nov 27" in the browser's time zone; null during SSR and hydration so the markup agrees. */
function useShortDate(): string | null {
  return useSyncExternalStore(noSubscribe, shortDate, noDate)
}

export function WorkoutScreen({ plan, serverDraft }: { plan: Plan; serverDraft: Draft | null }) {
  const router = useRouter()
  const { draft, dispatch, discard, beginSave, endSave, clearAfterSave, syncState } = useDraftSync({ serverDraft, plan })
  const date = useShortDate()
  const { lifts, assistance } = visibleExercises(draft)
  const groups = [
    ...lifts.map(({ id }) => ({ id, done: draft.lifts[id].done })),
    ...assistance.map(({ id }) => ({ id, done: draft.assistance[id] })),
  ]
  const sets = groups.flatMap(group => group.done)
  const setsDone = sets.filter(Boolean).length
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  // Shown inside the dialog: a toast would sit outside it, where the open modal hides it from screen readers.
  const [discardError, setDiscardError] = useState<string | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(false)

  // cacheComponents hides this page on navigation instead of unmounting it: close the dialogs
  // when it is hidden so a later visit never reopens one.
  useLayoutEffect(
    () => () => {
      setSummaryOpen(false)
      setConfirmOpen(false)
    },
    [],
  )

  function changeConfirmOpen(open: boolean) {
    if (discarding) return
    setDiscardError(null)
    setConfirmOpen(open)
  }

  async function confirmDiscard() {
    setDiscarding(true)
    setDiscardError(null)
    try {
      await discard()
      setConfirmOpen(false)
      router.push('/')
    } catch {
      setDiscardError("Couldn't discard — try again")
    } finally {
      setDiscarding(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <h1 className="mr-auto text-2xl leading-tight font-semibold tracking-tight">
          {WORKOUT_TYPE_LABEL[draft.type]} <span className="text-primary">{date ?? 'Today'}</span>
        </h1>
        <p className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          {setsDone} of {sets.length} sets
        </p>
        {/* Pending and failed differ in words, not just colour. */}
        {syncState === 'pending' && (
          <span role="img" aria-label="Syncing" title="Syncing" className="size-2 rounded-full bg-muted-foreground/60" />
        )}
        {syncState === 'error' && (
          <span className="flex items-center gap-1.5 text-xs text-warning">
            <span className="size-2 rounded-full bg-warning" aria-hidden />
            Not synced
          </span>
        )}
      </div>

      <div aria-hidden className="mt-3 flex h-1 gap-1">
        {groups.flatMap(({ id, done }) =>
          done.map((complete, index) => (
            <span
              key={`${id}-${index}`}
              className={cn(
                'flex-1 rounded-full',
                index === 0 && 'ml-[5px] first:ml-0',
                complete ? 'bg-primary' : 'bg-surface-3',
              )}
            />
          )),
        )}
      </div>

      <div className="mt-[18px] flex items-center gap-2">
        <ToggleGroup
          aria-label="Workout type"
          spacing={0.5}
          className={SEGMENTED_GROUP_CLASS}
          value={[draft.type]}
          onValueChange={(value: unknown[]) => {
            // Clicking the selected item would empty the group: keep exactly one selected.
            const next = value[0] as WorkoutType | undefined
            if (next && next !== draft.type) dispatch({ kind: 'setType', type: next })
          }}
        >
          {WORKOUT_TYPES.map(type => (
            <ToggleGroupItem
              key={type}
              value={type}
              aria-label={WORKOUT_TYPE_LABEL[type]}
              className={cn('h-[38px]', SEGMENTED_ITEM_CLASS)}
            >
              {SHORT_TYPE_LABEL[type]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Toggle
          pressed={draft.showAssistance}
          onPressedChange={show => dispatch({ kind: 'setShowAssistance', show })}
          className={cn('ml-auto', CHIP_CLASS)}
        >
          Assistance
        </Toggle>
      </div>

      <ul className="mt-3 flex flex-col divide-y divide-border border-b">
        {lifts.map(lift => (
          <MainLiftRow key={lift.id} lift={lift} state={draft.lifts[lift.id]} onAction={dispatch} />
        ))}
        {assistance.map(a => (
          <AssistanceRow
            key={a.id}
            exercise={a}
            done={draft.assistance[a.id]}
            onToggle={index => dispatch({ kind: 'toggleSet', exerciseId: a.id, index })}
          />
        ))}
      </ul>

      <div className="mt-6 flex flex-col gap-1.5">
        <Button size="lg" className="w-full" onClick={() => setSummaryOpen(true)}>
          Finish workout
        </Button>
        <Button variant="ghost" size="lg" className="w-full text-muted-foreground" onClick={() => setConfirmOpen(true)}>
          <Trash2 aria-hidden />
          Discard workout
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={changeConfirmOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Discard this workout?</DialogTitle>
            <DialogDescription>This clears your completed sets and restores the planned weights.</DialogDescription>
          </DialogHeader>
          {discardError && (
            <p role="alert" className="-my-2 text-sm text-destructive">
              {discardError}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="lg" className="sm:min-w-24" disabled={discarding} />}>
              Cancel
            </DialogClose>
            <Button variant="destructive" size="lg" className="sm:min-w-24" onClick={confirmDiscard} disabled={discarding}>
              {discarding && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
              Discard workout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SummaryDialog
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        draft={draft}
        dispatch={dispatch}
        beginSave={beginSave}
        endSave={endSave}
        onSaved={clearAfterSave}
      />
    </div>
  )
}
