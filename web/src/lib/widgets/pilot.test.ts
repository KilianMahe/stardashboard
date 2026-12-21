import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import AirData from './AirData.svelte'
import Defense from './Defense.svelte'
import FuelGauges from './FuelGauges.svelte'
import { shipName } from './ShipHeader.svelte'
import PilotStatus from './PilotStatus.svelte'
import PowerColumns from './PowerColumns.svelte'
import ShipHeader from './ShipHeader.svelte'
import Weapons from './Weapons.svelte'

const state = (name: string) => ({ value: { ordinal: 1, name }, text: name })

describe('pilot widgets', () => {
  it('show the ship, its maker and its flight state', () => {
    const fields = {
      veh_name: { value: 'Avenger Titan', text: 'Avenger Titan' },
      veh_manufacturer: { value: 'Aegis', text: 'Aegis' },
      is_landed: { value: false, text: 'OFF' },
      gear: state('DEPLOYED'),
      master_mode: state('SCM'),
    }
    const { body } = render(ShipHeader, { props: { fields } })
    expect(body).toContain('Avenger Titan')
    expect(body).toContain('Aegis')
    expect(body).toContain('En vol')
    expect(body).toContain('Train sorti')
    expect(body).toContain('mode-name')
    expect(body).toMatch(/>SCM</)
  })

  it('say when there is no ship', () => {
    expect(render(ShipHeader, { props: { fields: {} } }).body).toContain('Aucun vaisseau')
  })

  it('count the powered groups', () => {
    const fields = {
      pwr_plants: { value: true, text: 'ON' },
      pwr_weapons: { value: true, text: 'ON' },
      pwr_engines: { value: false, text: 'OFF' },
    }
    const { body } = render(PowerColumns, { props: { fields } })
    expect(body).toMatch(/>1<small[^>]*>\/2<\/small>/)
    expect(body).toContain('1 groupe coupé')
  })

  it('list each weapon with its state', () => {
    const fields = {
      'sd.weapons': {
        value: [
          { name: 'Canon A', powered: true, ready: true, preset: true },
          { name: 'Missiles', powered: false, ready: false, preset: false },
        ],
        text: '1/2',
      },
    }
    const { body } = render(Weapons, { props: { fields } })
    expect(body).toContain('Canon A')
    expect(body).toContain('Prête')
    expect(body).toContain('Coupée · hors groupe')
  })
})

describe('fuel gauges', () => {
  it('show both tanks in percent, an empty tank as 0 % and a missing one as a dash', () => {
    const { body } = render(FuelGauges, { props: { fields: { h2_fuel: { value: 0, text: '0 %' } } } })
    expect(body.match(/role="meter"/g)).toHaveLength(3)
    expect(body).toContain('aria-valuenow="0"')
    expect(body).toContain('Hydrogène')
    expect(body).toContain('—')
    expect(body).toContain('var(--sd-danger)')
  })

  it('show the boost reserve, from 0..1, and whether it is ready, recharging, engaged or critical', () => {
    const boost = (reserves: number, engaged = false, critical = false) =>
      render(FuelGauges, {
        props: {
          fields: {
            boost_reserves: { value: reserves, text: String(reserves) },
            boost_engaged: { value: engaged, text: '' },
            boost_critical: { value: critical, text: '' },
          },
        },
      }).body
    expect(boost(1)).toContain('aria-valuenow="100"')
    expect(boost(1)).toContain('Prêt')
    expect(boost(0.6)).toContain('aria-valuenow="60"')
    expect(boost(0.6)).toContain('Recharge')
    expect(boost(0.4, true)).toContain('Actif')
    expect(boost(0.05, false, true)).toContain('Critique')
  })
})

describe('air data', () => {
  it('groups speed, altitude, radar altitude and vertical speed', () => {
    const fields = {
      speed: { value: 100, text: '' },
      alt: { value: 1234.5, text: '' },
      radar_alt: { value: 12.3, text: '' },
      vsi: { value: -8, text: '' },
    }
    const { body } = render(AirData, { props: { fields } })
    for (const id of ['speed', 'alt', 'radar_alt', 'vsi']) expect(body).toContain(`data-field="${id}"`)
    expect(body).toContain('360')
    expect(body).toContain('1')
    expect(body).toContain('▼')
  })
})

describe('air data in space', () => {
  it('shows no radar altitude when the game reports the largest float', () => {
    const { body } = render(AirData, { props: { fields: { radar_alt: { value: 3.4028234663852886e38, text: '' } } } })
    expect(body).not.toContain('34028')
    expect(body).not.toMatch(/340\s?282/)
  })
})

describe('pilot status', () => {
  it('shows health, heart rate, hunger, thirst and the contract objective', () => {
    const fields = {
      health: { value: { current: 80, max: 100 }, text: '' },
      heart_rate: { value: 72, text: '' },
      hunger: { value: 60, text: '' },
      thirst: { value: 50, text: '' },
      'sd.contract_title': { value: 'Livraison', text: 'Livraison' },
      'sd.contract_objective': { value: 'Livrer 2/4 caisses', text: 'Livrer 2/4 caisses' },
      'sd.contract_progress': { value: { current: 1, max: 3 }, text: '1/3' },
      uec: { value: 16405184, text: '16405184' },
    }
    const { body } = render(PilotStatus, { props: { fields } })
    expect(body).toMatch(/data-field="uec"[^>]*>16\s?405\s?184</)
    expect(body).toContain('aUEC')
    for (const text of ['Santé', 'Pouls', 'Faim', 'Soif', 'Livraison', 'Livrer 2/4 caisses', '1/3']) expect(body).toContain(text)
  })

  it('says when no contract is tracked', () => {
    expect(render(PilotStatus, { props: { fields: {} } }).body).toContain('Aucun contrat suivi')
  })
})

describe('defense', () => {
  it('shows the shield faces and the hull together', () => {
    const fields = { shields: { value: 80, text: '' }, shield_front: { value: 90, text: '' }, hull: { value: 0.42, text: '' } }
    const { body } = render(Defense, { props: { fields } })
    expect(body).toContain('Boucliers')
    expect(body).toMatch(/data-field="hull"[^>]*>42/)
  })
})

describe('ship name', () => {
  it('drops a trailing type that repeats the vehicle type', () => {
    expect(shipName('Gama Railen - Spaceship', 'Spaceship')).toBe('Gama Railen')
    expect(shipName('Gama Railen - Spaceship', 'SPACESHIP')).toBe('Gama Railen')
    expect(shipName('Gama Railen - Spaceship', 'Ground vehicle')).toBe('Gama Railen - Spaceship')
    expect(shipName('Cutlass Black', 'Spaceship')).toBe('Cutlass Black')
    expect(shipName('F7C-M Super Hornet', 'Spaceship')).toBe('F7C-M Super Hornet')
  })
})
