import { describe, expect, it } from 'vitest'
import { masterMode } from './mode'

const state = (name: string) => ({ value: { ordinal: 1, name }, text: name })

describe('master mode', () => {
  it('reads SCM and NAV with the spool state', () => {
    expect(masterMode({ master_mode: state('SCM'), master_spooled: { value: true, text: 'ON' } })).toMatchObject({ name: 'SCM', detail: 'Prêt', ready: true })
    expect(masterMode({ master_mode: state('NAVIGATION'), master_spooled: { value: false, text: 'OFF' } })).toMatchObject({ name: 'NAV', detail: 'Mise en route…', ready: false })
  })

  it('shows the quantum spool in NAV', () => {
    expect(masterMode({ master_mode: state('NAVIGATION'), qt_state: state('IDLE'), qt_spool: { value: 0.4, text: '40 %' } })?.detail).toBe('Spool quantique 40 %')
  })

  it('turns to Quantique while aligning, jumping or cooling down', () => {
    expect(masterMode({ master_mode: state('NAVIGATION'), qt_state: state('ALIGNING'), qt_spool: { value: 0.7, text: '70 %' } })).toMatchObject({
      name: 'QUANTIQUE',
      detail: 'Alignement · spool 70 %',
    })
    expect(masterMode({ qt_state: state('TRAVELING') })).toMatchObject({ name: 'QUANTIQUE', ready: true })
  })

  it('is null without a mode', () => {
    expect(masterMode({})).toBeNull()
    expect(masterMode({ master_mode: state('UNSPECIFIED') })).toBeNull()
  })
})
