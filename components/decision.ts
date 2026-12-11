import type { Decision } from '@/lib/domain/catalog'

export const DECISION_LABEL: Record<Decision, string> = {
  increase: 'Increase',
  keep: 'Same',
  reduce: 'Decrease',
}

export const DECISION_TEXT_CLASS: Record<Decision, string> = {
  increase: 'text-primary',
  keep: 'text-warning',
  reduce: 'text-danger',
}

/** A small shape that backs up the colour where there is no room for the word: up, level, down. */
export const DECISION_GLYPH: Record<Decision, string> = {
  increase: '▲',
  keep: '–',
  reduce: '▼',
}

/** A tinted pill with no outline. */
export const DECISION_PILL_CLASS: Record<Decision, string> = {
  increase: 'bg-primary/12 text-primary',
  keep: 'bg-warning/12 text-warning',
  reduce: 'bg-danger/12 text-danger',
}

/** The coloured word with a leading dot, used in open (unboxed) lists. */
export const DECISION_DOT_CLASS =
  "inline-flex items-center justify-end gap-1.5 text-[13px] font-medium before:size-1.5 before:rounded-full before:bg-current before:content-['']"
