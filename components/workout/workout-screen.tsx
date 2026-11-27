'use client'

import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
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
import { Separator } from '@/components/ui/separator'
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

const PRESSED =
  'aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground'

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
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [discarding, setDiscarding] = useState(false)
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

  async function confirmDiscard() {
    setDiscarding(true)
    try {
      await discard()
      setConfirmOpen(false)
      router.push('/')
    } catch {
      toast.error("Couldn't discard — try again")
    } finally {
      setDiscarding(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <div className="flex items-center gap-3">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">
          <span className="text-primary">{date ?? 'Today'}</span> Training
        </h1>
        {syncState !== 'synced' && (
          <span
            role="img"
            aria-label="Not synced"
            title="Not synced"
            className={cn('size-2 rounded-full', syncState === 'error' ? 'bg-amber-400' : 'bg-muted-foreground/60')}
          />
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <ToggleGroup
          aria-label="Workout type"
          variant="outline"
          spacing={0}
          value={[draft.type]}
          onValueChange={(value: unknown[]) => {
            // Clicking the selected item would empty the group: keep exactly one selected.
            const next = value[0] as WorkoutType | undefined
            if (next && next !== draft.type) dispatch({ kind: 'setType', type: next })
          }}
        >
          {WORKOUT_TYPES.map(type => (
            <ToggleGroupItem key={type} value={type} className={cn('h-11 px-3', PRESSED)}>
              {WORKOUT_TYPE_LABEL[type]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Separator orientation="vertical" className="mx-1 h-7 self-center" />
        <Toggle
          variant="outline"
          pressed={draft.showAssistance}
          onPressedChange={show => dispatch({ kind: 'setShowAssistance', show })}
          className={cn('h-11 px-3', PRESSED)}
        >
          Assistance
        </Toggle>
      </div>

      <ul className="mt-2 flex flex-col divide-y divide-border">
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

      <div className="mt-4 flex flex-col gap-2">
        <Button className="h-12 w-full text-base" onClick={() => setSummaryOpen(true)}>
          Finish
        </Button>
        <Button variant="ghost" className="h-11 w-full text-muted-foreground" onClick={() => setConfirmOpen(true)}>
          <Trash2 aria-hidden />
          Discard workout
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={open => !discarding && setConfirmOpen(open)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Discard this workout?</DialogTitle>
            <DialogDescription>Ticked sets and adjusted weights go back to the plan.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="h-11 sm:min-w-24" disabled={discarding} />}>
              Keep
            </DialogClose>
            <Button variant="destructive" className="h-11 sm:min-w-24" onClick={confirmDiscard} disabled={discarding}>
              {discarding && <Spinner aria-hidden role={undefined} aria-label={undefined} />}
              Discard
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
