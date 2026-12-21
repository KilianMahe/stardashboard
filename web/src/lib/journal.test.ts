import { describe, expect, it } from 'vitest'
import { conditions } from './conditions'
import { Journal } from './journal.svelte'

const state = (name: string) => ({ value: { ordinal: 1, name }, text: name })

describe('journal', () => {
  it('sets a baseline first, then records each change, newest first', () => {
    const journal = new Journal()
    journal.observe({ locomotion: state('ON_FOOT'), uec: { value: 1000, text: '1000' } })
    expect(journal.entries).toHaveLength(0)
    journal.observe({ locomotion: state('SEATED'), uec: { value: 1500, text: '1500' }, veh_name: { value: 'Cutter', text: 'Cutter' } })
    const texts = journal.entries.map((e) => e.text)
    expect(texts).toContain('Assis')
    expect(texts).toContain('À bord : Cutter')
    expect(texts).toContain('+500\u00A0aUEC')
    journal.observe({ locomotion: state('SEATED'), uec: { value: 1500, text: '1500' }, veh_name: { value: 'Cutter', text: 'Cutter' }, crime_stat: { value: 0, text: '0' } })
    journal.observe({ locomotion: state('SEATED'), uec: { value: 1500, text: '1500' }, veh_name: { value: 'Cutter', text: 'Cutter' }, crime_stat: { value: 2, text: '2' } })
    expect(journal.entries[0]).toMatchObject({ text: 'CrimeStat 2', tone: 'danger' })
  })

  it('records nothing when nothing changed, and restarts after the game is gone', () => {
    const journal = new Journal()
    const fields = { veh_name: { value: 'Cutter', text: 'Cutter' } }
    journal.observe(fields)
    journal.observe(fields)
    journal.observe({})
    journal.observe({ veh_name: { value: 'Prospector', text: 'Prospector' } })
    expect(journal.entries).toHaveLength(0)
  })
})

describe('conditions', () => {
  it('list the effects on the player', () => {
    const list = conditions({
      armistice_zone: { value: true, text: 'ON' },
      breathable: { value: false, text: 'OFF' },
      crime_stat: { value: 3, text: '3' },
    })
    expect(list.map((c) => c.id)).toEqual(['armistice', 'air', 'crime'])
  })

  it('are empty when all is well', () => {
    expect(conditions({ breathable: { value: true, text: 'ON' } })).toEqual([])
  })
})
