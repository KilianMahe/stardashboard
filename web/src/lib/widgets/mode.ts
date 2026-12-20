// The ship's master mode as the pilot reads it: NAV, SCM or stealth, and "Quantique" while the
// quantum drive aligns, jumps or cools down; with the spool state.

import { isOn, stateName } from '../catalog'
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

const MODES: Record<string, { name: string; kind: MasterMode['kind'] }> = {
  SCM: { name: 'SCM', kind: 'scm' },
  NAVIGATION: { name: 'NAV', kind: 'nav' },
  STEALTH: { name: 'FURTIF', kind: 'stealth' },
}

const QUANTUM: Record<string, string> = { ALIGNING: 'Alignement', TRAVELING: 'Saut en cours', COOLDOWN: 'Refroidissement' }

/** `null` without a ship or a known mode. */
export function masterMode(fields: Fields): MasterMode | null {
  const qt = stateName(fields.qt_state?.value) ?? ''
  const spool = reading(fields, 'qt_spool')
  if (QUANTUM[qt]) {
    const detail = qt === 'ALIGNING' && spool.value !== null ? `${QUANTUM[qt]} · spool ${spool.display} %` : QUANTUM[qt]
    return { name: 'QUANTIQUE', kind: 'quantum', detail, ready: qt === 'TRAVELING' }
  }
  const mode = MODES[stateName(fields.master_mode?.value) ?? '']
  if (!mode) return null
  const spooled = fields.master_spooled === undefined || isOn(fields.master_spooled.value)
  let detail = spooled ? 'Prêt' : 'Mise en route…'
  if (mode.kind === 'nav' && spool.value !== null && spool.value > 0) detail = `Spool quantique ${spool.display} %`
  return { ...mode, detail, ready: spooled }
}
