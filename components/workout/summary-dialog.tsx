'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CloudUpload } from 'lucide-react'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Spinner } from '@/components/ui/spinner'
import { saveWorkout, workoutExists } from '@/lib/data/mutations'
import { ASSISTANCE, MAIN_LIFTS, type Decision } from '@/lib/domain/catalog'
import { summaryItems, toLocalDay, toSavePayload, type Draft, type DraftAction } from '@/lib/domain/draft'
import { cn } from '@/lib/utils'

const DECISION_OPTIONS: { value: Decision; label: string; pressed: string }[] = [
  { value: 'reduce', label: 'Decrease', pressed: 'aria-pressed:text-red-500 aria-pressed:border-red-500/60' },
  { value: 'keep', label: 'Same', pressed: 'aria-pressed:text-amber-400 aria-pressed:border-amber-400/60' },
  { value: 'increase', label: 'Increase', pressed: 'aria-pressed:text-primary aria-pressed:border-primary/60' },
]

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
  // `disabled` only applies after a re-render; the ref stops a fast second click.
  const inflightRef = useRef(false)
  const items = summaryItems(draft)

  async function save() {
    if (inflightRef.current) return
    inflightRef.current = true
    setSaving(true)
    const payload = toSavePayload(draft, toLocalDay(new Date()))
    try {
      // An in-flight push must settle first, or its upsert could bring the draft back after the RPC.
      await beginSave()
      await saveWorkout(payload)
    } catch (error) {
      // The RPC may have committed with its response lost: if the workout exists, it saved.
      const saved = await workoutExists(payload.p_id).catch(() => false)
      if (saved) return finish()
      endSave()
      console.error('save_workout failed', error)
      toast.error("Couldn't save — try again")
      inflightRef.current = false
      setSaving(false)
      return
    }
    finish()
  }

  function finish() {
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
    <Dialog open={open} onOpenChange={next => !saving && onOpenChange(next)}>
      <DialogContent showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Training summary</DialogTitle>
          <DialogDescription>Review your completed exercises and sets for today&apos;s training.</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col divide-y divide-border">
          {items.map(item => {
            if (item.kind === 'assistance') {
              const name = nameOf(item.exerciseId)
              return (
                <li key={item.exerciseId} className="flex items-baseline justify-between gap-3 py-3">
                  <span className="text-base">{name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {item.setsDone}/{item.setsTotal} sets
                  </span>
                </li>
              )
            }
            const name = nameOf(item.liftId)
            return (
              <li key={item.liftId} className="flex flex-col gap-2 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-base">{name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    <strong className="font-semibold text-foreground">{item.weightKg}</strong>kg × {item.setsDone}/
                    {item.setsTotal} sets
                  </span>
                </div>
                <ToggleGroup
                  aria-label={`${name} decision`}
                  variant="outline"
                  spacing={0}
                  className="w-full"
                  value={[item.decision]}
                  disabled={saving}
                  onValueChange={(value: unknown[]) => {
                    // Clicking the selected item would empty the group: keep exactly one selected.
                    const next = value[0] as Decision | undefined
                    if (next && next !== item.decision) dispatch({ kind: 'setDecision', liftId: item.liftId, decision: next })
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

        <DialogFooter>
          <Button
            variant="outline"
            className="h-11 sm:min-w-24"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Continue workout
          </Button>
          {/* aria-label keeps the name "Save" while the text reads "Saving…". */}
          <Button className="h-11 sm:min-w-24" aria-label="Save" aria-busy={saving} disabled={saving} onClick={save}>
            {saving ? (
              <Spinner aria-hidden role={undefined} aria-label={undefined} />
            ) : (
              <CloudUpload aria-hidden />
            )}
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
