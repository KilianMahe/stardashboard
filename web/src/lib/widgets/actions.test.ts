import { render } from 'svelte/server'
import { describe, expect, it, vi } from 'vitest'
import { fieldDef } from '../catalog'
import { t } from '../i18n/index.svelte'
import type { Fields } from '../protocol'
import { DEFAULT_SCREENS } from '../screens/defaults'
import { screenFor } from '../screens/activation'
import { actionHint, actionMessage, type ActionPort, litState, switchState } from './action'
import ActionButton from './ActionButton.svelte'
import FieldSwitch from './FieldSwitch.svelte'
import FlightControls, { FLIGHT_MODES } from './FlightControls.svelte'
import Helmet from './Helmet.svelte'
import PowerControls from './PowerControls.svelte'
import { DERIVED_SWITCHES, POWER_GROUPS, powerState } from './power'

const port = (allowed: string[]): ActionPort => ({
  canTrigger: (action) => allowed.includes(action),
  trigger: vi.fn(async () => 'ok' as const),
})

describe('action widgets render', () => {
  it('ActionButton is disabled when the game does not offer the action', () => {
    const off = render(ActionButton, { props: { port: port([]), action: 'v_lights', label: 'Feux' } }).body
    expect(off).toContain('disabled')
    const on = render(ActionButton, { props: { port: port(['v_lights']), action: 'v_lights', label: 'Feux' } }).body
    expect(on).not.toContain('disabled')
    expect(on).toContain('Feux')
    expect(off).toContain('Hors liste du jeu')
  })

  it('doors light up when open or locked', () => {
    const state = (field: string, name: string) => switchState(fieldDef(field), { ordinal: 1, name })
    expect(state('doors_open', 'OPENED').on).toBe(true)
    expect(state('doors_open', 'CLOSED').on).toBe(false)
    expect(state('doors_lock', 'LOCKED').on).toBe(true)
    expect(state('doors_lock', 'UNLOCKED').on).toBe(false)
  })

  it('greys out a setting missing on the vehicle', () => {
    expect(switchState(fieldDef('ifcs_esp'), { enabled: false, active: false }).available).toBe(false)
    expect(switchState(fieldDef('ifcs_esp'), { enabled: true, active: true })).toEqual({ on: true, available: true })
    const fields = { ifcs_esp: { value: { enabled: false, active: false }, text: '' } }
    const { body } = render(FieldSwitch, { props: { fields, port: port(['v_ifcs_toggle_esp']), field: 'ifcs_esp' } })
    expect(body).toContain('Absent du vaisseau')
  })

  it('an absent field lights nothing: neither on nor off', () => {
    expect(switchState(fieldDef('pwr_all'), undefined)).toEqual({ on: null, available: true })
    expect(switchState(fieldDef('pwr_all'), null)).toEqual({ on: null, available: true })
  })

  it('shows the whole ship on the « all power » switch as the Power widget does', () => {
    const fields = (entries: Record<string, boolean>): Fields => Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, { value: v, text: '' }]))
    const all = DERIVED_SWITCHES.pwr_all!
    // The game's flag stays off while the gravity generator is: the ship still runs.
    expect(all(fields({ pwr_plants: true, pwr_engines: true, pwr_gravity_gen: false, pwr_all: false }))).toBe(true)
    expect(all(fields({ pwr_plants: false, pwr_engines: false, pwr_all: false }))).toBe(false)
    // No group known: no state, whatever the flag says.
    expect(all(fields({ pwr_all: false }))).toBeNull()
    expect(all({})).toBeNull()
    // The switch: lit by the derived state, the same action, « — » while unknown, said in its tooltip.
    const on = render(FieldSwitch, { props: { fields: fields({ pwr_plants: true, pwr_all: false }), port: port(['v_power_toggle']), field: 'pwr_all' } }).body
    expect(on).toContain('aria-pressed="true"')
    expect(on).toContain('état déduit')
    const unknown = render(FieldSwitch, { props: { fields: fields({ pwr_all: false }), port: port(['v_power_toggle']), field: 'pwr_all' } }).body
    expect(unknown).not.toContain('aria-pressed')
    expect(unknown).toContain('data-testid="state-unknown"')
  })

  it('FieldSwitch fires the field action and shows its state', () => {
    const fields = { gear: { value: { ordinal: 3, name: 'DEPLOYED' }, text: 'DEPLOYED' } }
    const { body } = render(FieldSwitch, { props: { fields, port: port(['v_toggle_landing_system']), field: 'gear' } })
    expect(body).toContain('aria-pressed="true"')
    expect(body).toContain('GEAR')
  })

  it('FieldSwitch inverts fields whose action names the opposite', () => {
    // ifcs_coupled reads "coupled"; its action toggles decoupling.
    const fields = { ifcs_coupled: { value: true, text: 'ON' } }
    const { body } = render(FieldSwitch, { props: { fields, port: port([]), field: 'ifcs_coupled' } })
    expect(body).toContain('aria-pressed="false"')
  })

  it('FieldSwitch gives a cycle field two buttons', () => {
    const fields = { transformation: { value: { ordinal: 1, name: 'FLIGHT' }, text: 'FLIGHT' } }
    const { body } = render(FieldSwitch, { props: { fields, port: port([]), field: 'transformation' } })
    expect((body.match(/<button/g) ?? []).length).toBe(2)
    expect(body).toContain('FLIGHT')
  })

  it('explains every outcome in French', () => {
    expect(actionMessage('filtered')).toContain('Bloquée')
    expect(actionMessage('ok')).toBe('Accepté par le jeu')
    expect(actionHint('v_atc_request')).toContain('station')
    expect(actionHint('v_lights')).toBeNull()
  })
})

describe('door buttons', () => {
  it('light the button matching the doors state, no LED without the field', () => {
    const fields = { doors_open: { value: { ordinal: 1, name: 'OPENED' }, text: 'OPENED' } }
    expect(litState(fields, { field: 'doors_open', state: 'OPENED' })).toBe(true)
    expect(litState(fields, { field: 'doors_open', state: 'CLOSED' })).toBe(false)
    expect(litState(fields, { field: 'doors_lock', state: 'LOCKED' })).toBeNull()
  })

  it('are explicit in the pilot view: open, close, lock and unlock every door', () => {
    const pilot = screenFor(DEFAULT_SCREENS, 'pilot')!
    const actions = pilot.widgets.flatMap((w) => (w.type === 'actions' ? w.buttons.map((b) => b.action) : []))
    expect(actions).toEqual(expect.arrayContaining(['v_open_all_doors', 'v_close_all_doors', 'v_lock_all_doors', 'v_unlock_all_doors']))
    const switches = pilot.widgets.flatMap((w) => (w.type === 'switches' ? w.fields : []))
    expect(switches).not.toContain('doors_open')
  })
})

describe('power controls', () => {
  const groups = Object.fromEntries(POWER_GROUPS.map((g) => [t(g.label), g]))

  it('reads the real state of each of the nine groups', () => {
    // As a Galaxy reports it: powered, with life support, gravity and shields off.
    const fields = Object.fromEntries(
      Object.entries({ pwr_plants: true, pwr_engines: true, pwr_weapons: true, pwr_coolers: true, pwr_sensors: true, pwr_shields: false, pwr_shield_emitters: false, pwr_life_support: false, pwr_gravity_gen: false, pwr_all: false }).map(([k, v]) => [k, { value: v, text: '' }]),
    )
    expect(powerState(fields, groups.Tout!)).toBe(true)
    expect(powerState(fields, groups.Moteurs!)).toBe(true)
    expect(powerState(fields, groups.Boucliers!)).toBe(false)
    expect(powerState(fields, groups.Gravité!)).toBe(false)
    expect(POWER_GROUPS.filter((g) => g.field !== null)).toHaveLength(9)
  })

  it('is off when every group is off, unknown without data', () => {
    const off = Object.fromEntries(POWER_GROUPS.flatMap((g) => (g.field ? [[g.field, { value: false, text: '' }]] : [])))
    expect(powerState(off, groups.Tout!)).toBe(false)
    expect(powerState({}, groups.Tout!)).toBeNull()
  })

  it('offers a command only where the game exposes one', () => {
    const toggles = POWER_GROUPS.flatMap((g) => (g.toggle ? [g.toggle] : []))
    expect(toggles).toEqual(['v_power_toggle', 'v_power_toggle_thrusters', 'v_power_toggle_shields', 'v_power_toggle_weapons'])
    const fields = { pwr_engines: { value: true, text: '' }, pwr_coolers: { value: true, text: '' } }
    const { body } = render(PowerControls, { props: { fields, port: port(toggles) } })
    expect(body).not.toContain('disabled')
    expect(body).toContain('pas de commande exposée par le jeu')
    expect(body.match(/aria-pressed="true"/g)).toHaveLength(2) // Tout, Moteurs
  })
})

describe('flight controls', () => {
  it('lights the mode the game reports and offers the IFCS switches', () => {
    const fields = { master_mode: { value: { ordinal: 2, name: 'SCM' }, text: 'SCM' }, ifcs_coupled: { value: true, text: '' } }
    const all = [...FLIGHT_MODES.map((m) => m.action), 'v_ifcs_vector_decoupling_toggle', 'v_ifcs_throttle_swap_mode', 'v_ifcs_toggle_gforce_safety']
    const { body } = render(FlightControls, { props: { fields, port: port(all) } })
    for (const text of ['NAV', 'SCM', 'Quantique', 'Couplé', 'Croisière', 'G-Safe']) expect(body).toContain(text)
    expect(body).toMatch(/aria-pressed="true"[^>]*>[\s\S]*?SCM/)
    expect(body).toMatch(/aria-pressed="false"[^>]*>[\s\S]*?NAV/)
  })
})

describe('helmet', () => {
  it('asks for the helmet when the air is not breathable and offers the helmet button', () => {
    const unsafe = render(Helmet, { props: { fields: { breathable: { value: false, text: '' } }, port: port(['toggleEquipHelmet']) } }).body
    expect(unsafe).toContain('Casque requis')
    expect(unsafe).toContain('data-state="warn"')
    expect(unsafe).not.toContain('disabled')
    const safe = render(Helmet, { props: { fields: { breathable: { value: true, text: '' } }, port: port([]) } }).body
    expect(safe).toContain('Air respirable')
  })
})
