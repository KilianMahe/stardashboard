import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Compass from './Compass.svelte'
import GMeter from './GMeter.svelte'
import Tape from './Tape.svelte'
import Vario from './Vario.svelte'

describe('flight instruments render', () => {
  it('Tape shows the value and labelled ticks around it', () => {
    const { body } = render(Tape, { props: { fields: { alt: { value: 1250, text: '' } }, field: 'alt', step: 50, majorEvery: 2, span: 200, side: 'right' } })
    expect(body).toMatch(/1\s250/)
    expect(body).toMatch(/1\s100/)
    expect(body).toMatch(/1\s400/)
  })

  it('Compass shows the heading and the cardinal points in view', () => {
    const { body } = render(Compass, { props: { fields: { heading: { value: 350, text: '' } } } })
    expect(body).toContain('350°')
    expect(body).toContain('>N<')
    expect(body).not.toContain('>S<')
  })

  it('Vario turns the needle up for a climb', () => {
    const { body } = render(Vario, { props: { fields: { vsi: { value: 25, text: '' } }, range: 50 } })
    expect(body).toContain('rotate(45 50 50)')
  })

  it('GMeter fills from zero and marks the peak', () => {
    const { body } = render(GMeter, { props: { fields: { g_current: { value: 5, text: '' }, g_max: { value: 7, text: '' } } } })
    expect(body).toContain('left: 50%')
    expect(body).toContain('width: 25%')
    expect(body).toContain('left: 85%')
  })
})
