// When a widget shows: always (no condition), or only during a quantum jump or in some contexts
// (on foot, pilot, crew / turret, operator / mining). The same rule for the screens and the
// overlay. A hidden widget keeps its place: the others do not move.

import { stateName } from '../catalog'
import type { Fields } from '../protocol'
import { t } from '../i18n/index.svelte'
import { VIEWS, isViewId, type ViewId } from '../views.svelte'

export const CONDITIONS = ['quantum', 'on_foot', 'pilot', 'crew', 'mining'] as const
export type Condition = (typeof CONDITIONS)[number]

/** What the conditions look at: the context the bridge detects, and the quantum drive. */
export interface Situation {
  view: ViewId | null
  /** The ship aligns or travels in quantum. */
  quantum: boolean
}

const QUANTUM = new Set(['ALIGNING', 'TRAVELING'])

export function situation(fields: Fields): Situation {
  const view = fields['sd.view']?.value
  return { view: isViewId(view) ? view : null, quantum: QUANTUM.has(stateName(fields.qt_state?.value) ?? '') }
}

/** Whether a widget with these conditions shows now: one of them is met, or it has none. */
export function conditionMet(when: readonly Condition[] | undefined, now: Situation): boolean {
  if (!when || when.length === 0) return true
  return when.some((condition) => (condition === 'quantum' ? now.quantum : now.view === condition))
}

/** The conditions in words, for the editor's badge (`null`: always). */
export function conditionLabel(when: readonly Condition[] | undefined): string | null {
  if (!when || when.length === 0) return null
  return when.map((condition) => (condition === 'quantum' ? t('when.quantum') : (VIEWS.find((v) => v.id === condition)?.label ?? condition))).join(' · ')
}
