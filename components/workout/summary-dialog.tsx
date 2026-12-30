'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CloudUpload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { WeightFigure } from '@/components/weight/weight-figure'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { DecisionPicker, SetRings } from '@/components/session-rows'
import { saveWorkout, workoutExists } from '@/lib/data/mutations'
import { ASSISTANCE, MAIN_LIFTS } from '@/lib/domain/catalog'
import { summaryItems, toLocalDay, toSavePayload, type Draft, type DraftAction } from '@/lib/domain/draft'

const nameOf = (id: string) => [...MAIN_LIFTS, ...ASSISTANCE].find(e => e.id === id)?.name ?? id

export function SummaryDialog({
  open,
  onOpenChange,
  draft,
  dispatch,
  beginSave,
  endSave,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: Draft
  dispatch: (a: DraftAction) => void
  /** From useDraftSync: blocks draft pushes while the RPC runs; resolves once an in-flight push settles. */
  beginSave: () => Promise<void>
  /** From useDraftSync: unblocks pushes after a failed save. */
  endSave: () => void
  /** Called after a successful save, before navigating (clearAfterSave). */
  onSaved: () => void
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  // Shown inside the dialog: a toast would sit outside it, where the open modal hides it from screen readers.
  const [error, setError] = useState<string | null>(null)
  // `disabled` only applies after a re-render; the ref stops a fast second click.
  const inflightRef = useRef(false)
  const items = summaryItems(draft)

  function changeOpen(next: boolean) {
    if (saving) return
    setError(null)
    onOpenChange(next)
  }

  async function save() {
    if (inflightRef.current) return
    inflightRef.current = true
    setSaving(true)
    setError(null)
    const payload = toSavePayload(draft, toLocalDay(new Date()))
    try {
      // An in-flight push must settle first, or its upsert could bring the draft back after the RPC.
      await beginSave()
      await saveWorkout(payload)
    } catch (error) {
      // The RPC may have committed with its response lost: if the workout exists, it saved.
      const saved = await workoutExists(payload.p_id).catch(() => false)
      if (saved) return finish(payload.p_id)
      endSave()
      console.error('save_workout failed', error)
      setError("Couldn't save — try again")
      inflightRef.current = false
      setSaving(false)
      return
    }
    finish(payload.p_id)
  }

  function finish(id: string) {
    void fetch('/api/garmin', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'auto' }), keepalive: true,
    }).catch(() => {}) // Opening the summary retries after a late sync or network failure.
    // cacheComponents keeps this page alive (hidden) after navigating: reset everything so the
    // next visit starts with a closed, usable dialog.
    onSaved()
    inflightRef.current = false
    setSaving(false)
    onOpenChange(false)
    toast.success('Workout saved')
    router.push('/')
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Review workout</DialogTitle>
          <DialogDescription>Check your sets and choose how each weight should change next time.</DialogDescription>
        </DialogHeader>

        {/* Same rows as Edit last workout: hairlines, the weight coloured by its decision, sets as rings. */}
        <ul className="flex flex-col divide-y border-y">
          {items.map(item => {
            if (item.kind === 'assistance') {
              const name = nameOf(item.exerciseId)
              return (
                <li key={item.exerciseId} className="flex items-center justify-between gap-3 py-3">
                  <span className="truncate text-sm text-muted-foreground">{name}</span>
                  <SetRings done={item.setsDone} total={item.setsTotal} />
                </li>
              )
            }
            const name = nameOf(item.liftId)
            return (
              <li key={item.liftId} className="flex flex-col gap-2.5 py-4">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 truncate text-base font-medium">{name}</span>
                  <SetRings done={item.setsDone} total={item.setsTotal} className="mr-auto" />
                  <WeightFigure weightKg={item.weightKg} decision={item.decision} />
                </div>
                <DecisionPicker
                  name={name}
                  value={item.decision}
                  disabled={saving}
                  className="w-full"
                  onChange={decision => dispatch({ kind: 'setDecision', liftId: item.liftId, decision })}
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
          <Button
            variant="outline"
            size="lg"
            className="sm:min-w-24"
            disabled={saving}
            onClick={() => changeOpen(false)}
          >
            Continue workout
          </Button>
          {/* The text stays "Save workout" so the visible label and the accessible name always match; the spinner shows progress. */}
          <Button size="lg" className="sm:min-w-24" aria-busy={saving} disabled={saving} onClick={save}>
            {saving ? (
              <Spinner aria-hidden role={undefined} aria-label={undefined} />
            ) : (
              <CloudUpload aria-hidden />
            )}
            Save workout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
