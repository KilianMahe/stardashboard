// The ship's master mode as the pilot reads it: NAV, SCM or stealth, and "Quantique" while the
// quantum drive aligns, jumps or cools down; with the spool state.

import { isOn, stateName } from '../catalog'
import { type Key, t } from '../i18n/index.svelte'
import type { Fields } from '../protocol'
import { reading } from './reading'

export interface MasterMode {
  /** Short name, large on screen. */
  name: string
  kind: 'scm' | 'nav' | 'stealth' | 'quantum'
  /** Spool or quantum phase, under the name. */
  detail: string
  /** The mode is ready (spooled, or jumping). */
  ready: boolean
}

const MODES: Record<string, { name: Key; kind: MasterMode['kind'] }> = {
  SCM: { name: 'widgets.flight.scm', kind: 'scm' },
  NAVIGATION: { name: 'widgets.flight.nav', kind: 'nav' },
  STEALTH: { name: 'widgets.mode.stealth', kind: 'stealth' },
}

const QUANTUM = new Set(['ALIGNING', 'TRAVELING', 'COOLDOWN'])

/** `null` without a ship or a known mode. */
export function masterMode(fields: Fields): MasterMode | null {
  const qt = stateName(fields.qt_state?.value) ?? ''
  const spool = reading(fields, 'qt_spool')
  if (QUANTUM.has(qt)) {
    const phase = t(`widgets.mode.phase.${qt}` as Key)
    const detail = qt === 'ALIGNING' && spool.value !== null ? t('widgets.mode.alignSpool', { phase, spool: spool.display }) : phase
    return { name: t('widgets.mode.quantum'), kind: 'quantum', detail, ready: qt === 'TRAVELING' }
  }
  const mode = MODES[stateName(fields.master_mode?.value) ?? '']
  if (!mode) return null
  const spooled = fields.master_spooled === undefined || isOn(fields.master_spooled.value)
  let detail = t(spooled ? 'widgets.mode.ready' : 'widgets.mode.spooling')
  if (mode.kind === 'nav' && spool.value !== null && spool.value > 0) detail = t('widgets.mode.quantumSpool', { spool: spool.display })
  return { name: t(mode.name), kind: mode.kind, detail, ready: spooled }
}
