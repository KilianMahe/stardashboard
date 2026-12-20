import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import LampGrid from './LampGrid.svelte'
import { POWER_SYSTEMS } from './lamps'
import ShieldFaces from './ShieldFaces.svelte'
import Weapons from './Weapons.svelte'

const ann = (name: string) => ({ value: { ordinal: 0, name }, text: name })

describe('ship systems render', () => {
  it('LampGrid shows the annunciators with their state', () => {
    const { body } = render(LampGrid, { props: { fields: { ann_pwr: ann('NOMINAL'), ann_hit: ann('MAJOR_FLASHING') } } })
    expect(body).toContain('>PWR<')
    expect(body).toMatch(/data-state="major" data-flashing="true"[^>]*>\s*HIT/)
    expect((body.match(/<li/g) ?? []).length).toBe(10)
  })

  it('LampGrid shows power systems on / off', () => {
    const { body } = render(LampGrid, { props: { fields: { pwr_engines: { value: true, text: 'ON' } }, ids: POWER_SYSTEMS } })
    expect(body).toMatch(/data-state="on"[^>]*>\s*\S+/)
  })

  it('ShieldFaces colors a weak face', () => {
    const fields = {
      shields: { value: 0.7, text: '' },
      shield_front: { value: 0.2, text: '' },
      shield_back: { value: 0.9, text: '' },
    }
    const { body } = render(ShieldFaces, { props: { fields } })
    expect(body).toMatch(/stroke="var\(--sd-danger\)"[^>]*data-face="front"/)
    expect(body).toMatch(/stroke="var\(--sd-accent\)"[^>]*data-face="back"/)
    expect(body).toMatch(/stroke="var\(--sd-track\)"[^>]*data-face="left"/)
    expect(body).toContain('70 %')
  })

  it('Weapons shows ready / total and countermeasures', () => {
    const fields = {
      wpn_ready_count: { value: 4, text: '4' },
      wpn_total_count: { value: 4, text: '4' },
      wpn_decoys: { value: 2, text: '2' },
      wpn_preset_name: { value: 'Alpha', text: 'Alpha' },
    }
    const { body } = render(Weapons, { props: { fields } })
    expect(body).toContain('data-ready="true"')
    expect(body).toContain('Alpha')
    expect(body).toMatch(/data-severity="danger"|data-severity="warning"/)
  })
})
