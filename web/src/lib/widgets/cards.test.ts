import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import ContractCard from './ContractCard.svelte'
import LocationCard from './LocationCard.svelte'
import QuantumCard from './QuantumCard.svelte'

const t = (text: string) => ({ value: text, text })

describe('cards render', () => {
  it('LocationCard shows the path, the place and the law', () => {
    const { body } = render(LocationCard, {
      props: {
        fields: {
          'sd.location_path': t('Stanton › Hurston › Lorville'),
          location: t('Lorville'),
          armistice_zone: { value: true, text: 'ON' },
          jurisdiction: t('Hurston Dynamics'),
          crime_stat: { value: 2, text: '2' },
        },
      },
    })
    expect(body).toContain('STANTON › HURSTON')
    expect(body).toContain('Lorville')
    expect(body).toContain('ZONE D’ARMISTICE')
    expect(body).toContain('HURSTON DYNAMICS')
    expect((body.match(/data-on="true"/g) ?? []).length).toBe(2)
  })

  it('ContractCard shows the contract, or that there is none', () => {
    const fields = {
      'sd.contract_title': t('Livraison'),
      'sd.contract_objective': t('Livrer 3/5 caisses'),
      'sd.contract_progress': { value: { current: 1, max: 4 }, text: '1/4' },
      'sd.contract_ends_at': { value: Date.now() + 600_000, text: '' },
    }
    const { body } = render(ContractCard, { props: { fields } })
    expect(body).toContain('Livraison')
    expect(body).toContain('Livrer 3/5 caisses')
    expect(body).toContain('width: 25%')
    expect(body).toMatch(/(9|10) min/)
    expect(render(ContractCard, { props: { fields: {} } }).body).toContain('Aucun contrat suivi.')
  })

  it('QuantumCard shows state, distance and arrival, and no destination (the game does not send it)', () => {
    const fields = {
      qt_state: { value: { ordinal: 4, name: 'TRAVELING' }, text: 'TRAVELING' },
      qt_dest: t('ArcCorp'),
      qt_dist: { value: 18_250_000_000, text: '' },
      qt_eta: { value: 95, text: '' },
      qt_spool: { value: 1, text: '' },
    }
    const { body } = render(QuantumCard, { props: { fields } })
    expect(body).toContain('EN VOYAGE')
    expect(body).not.toContain('ArcCorp')
    expect(body).not.toContain('Aucune destination')
    expect(body).toMatch(/18,25\sGm/)
    expect(body).toContain('1 min 35 s')
  })
})
