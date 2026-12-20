import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { ICONS, fieldIcon } from '../ui/icons'
import Biometrics from './Biometrics.svelte'
import Readout from './Readout.svelte'
import VitalGroup from './VitalGroup.svelte'

const gauge = (current: number, max: number) => ({ value: { current, max }, text: '' })

describe('vital tiles', () => {
  it('give every vital sign of the catalog an icon of the set', () => {
    for (const field of ['health', 'oxygen', 'body_temp', 'hunger', 'thirst', 'gravity', 'pressure', 'ambient_radiation']) {
      const icon = fieldIcon(field)
      expect(icon, field).not.toBeNull()
      expect(ICONS[icon!]).toBeDefined()
    }
  })

  it('render one tile per item with its icon, value and unit', () => {
    const fields = { health: gauge(80, 100), body_temp: { value: 37, text: '' } }
    const { body } = render(VitalGroup, {
      props: { fields, items: [{ field: 'health', label: 'Santé' }, { field: 'body_temp', label: 'Temp', min: 30, max: 42 }] },
    })
    expect(body.match(/role="meter"/g)).toHaveLength(2)
    expect(body).toContain('Santé')
    expect(body).toContain('lucide')
    expect(body).toContain('37,0')
  })

  it('show a dash and a grey ring for a missing field', () => {
    const { body } = render(VitalGroup, { props: { fields: {}, items: [{ field: 'oxygen' }] } })
    expect(body).toContain('—')
    expect(body).toContain('var(--sd-muted)')
  })

  it('biometrics show posture and air, health as the tint', () => {
    const fields = {
      health: gauge(15, 100),
      locomotion: { value: { ordinal: 1, name: 'ON_FOOT' }, text: '' },
      breathable: { value: false, text: '' },
    }
    const { body } = render(Biometrics, { props: { fields } })
    expect(body).toContain('À pied')
    expect(body).toContain('Non respirable')
    expect(body).toContain('Silhouette')
  })

  it('a readout can carry an icon and hide its label', () => {
    const { body } = render(Readout, { props: { fields: { uec: { value: 1200, text: '' } }, field: 'uec', label: '', icon: 'wallet' } })
    expect(body).toContain('lucide')
    expect(body).not.toContain('class="label"')
  })
})
