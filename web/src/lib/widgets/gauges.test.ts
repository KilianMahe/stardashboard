import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import BarGauge from './BarGauge.svelte'
import Readout from './Readout.svelte'
import RingGauge from './RingGauge.svelte'

const fields = {
  h2_fuel: { value: 0.15, text: '15%' },
  health: { value: { current: 80, max: 100 }, text: '80' },
  alt: { value: 1234.4, text: '1234 m' },
}

describe('gauges render', () => {
  it('Readout shows the value, the unit and the severity', () => {
    const { body } = render(Readout, { props: { fields, field: 'alt' } })
    expect(body).toContain('ALT')
    expect(body).toMatch(/1\s234/)
    expect(body).toContain('>m<')
    expect(body).toContain('data-severity="normal"')
  })

  it('Readout shows a dash for a missing field', () => {
    const { body } = render(Readout, { props: { fields: {}, field: 'speed', label: 'Vitesse' } })
    expect(body).toContain('Vitesse')
    expect(body).toContain('—')
    expect(body).toContain('data-present="false"')
  })

  it('BarGauge fills to the value, colored by severity', () => {
    const { body } = render(BarGauge, { props: { fields, field: 'h2_fuel' } })
    expect(body).toContain('width: 15%')
    expect(body).toContain('data-severity="danger"')
    expect(body).toContain('aria-valuenow="15')
    expect(body).toContain('var(--sd-danger)')
  })

  it('RingGauge draws an arc proportional to the value', () => {
    const { body } = render(RingGauge, { props: { fields, field: 'health', label: 'Santé' } })
    const arc = 2 * Math.PI * 40 * 0.75
    expect(body).toContain(`stroke-dasharray="${arc * 0.8} `)
    expect(body).toContain('Santé')
    expect(body).toContain('>80,0<')
  })
})
