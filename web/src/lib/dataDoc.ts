// The documentation of the data and the game actions (ticket 493), made from the catalog so that it
// stays true: `docs/donnees-et-actions.md` (French) and `docs/data-and-actions.md` (English). A test
// fails when the files differ from what this gives; `pnpm docs:data` writes them again.

import { FIELDS, englishName, type FieldDef } from './catalog'
import { ACTION_DESCRIPTIONS, FIELD_DESCRIPTIONS, type Described } from './dataDoc.descriptions'
import { KNOWN_ACTIONS, STANDALONE_ACTIONS, actionTheme, fieldOfAction, grouped, themeOf, type ThemeId } from './dataPicker'
import { textIn, type Key } from './i18n/index.svelte'

export type DocLang = 'fr' | 'en'

const TEXT = {
  fr: {
    title: 'Données et actions',
    generated: 'Document généré depuis le catalogue de StarDashboard (catalogue de champs du SDK Star Citizen, tag sc-5.0.4, et champs ajoutés par le pont) : ne pas le modifier à la main. `pnpm docs:data` (dossier `web`) le refait ; un test échoue s\'il n\'est plus à jour.',
    intro: 'Les **données** sont les valeurs que les widgets peuvent afficher. Dans l\'éditeur, elles sont rangées par thème comme ici, et la recherche porte sur le nom traduit, le nom anglais, l\'identifiant et l\'unité, sans tenir compte des accents.',
    actionsIntro: 'Les **actions** sont des commandes du jeu qu\'un bouton envoie, une par clic du joueur. Ce document couvre les actions liées à une donnée du catalogue et celles des écrans par défaut. **La liste réelle dépend du jeu en cours** : le jeu donne ses actions à la connexion, il peut en proposer d\'autres (rangées dans « Autres actions du jeu » dans l\'éditeur) ou ne pas proposer certaines de celles-ci. Une action acceptée par le jeu n\'agit que si la situation le permet.',
    unsure: '**À confirmer** : sens ou unité pas encore vérifiés en jeu.',
    data: 'Données',
    actions: 'Actions',
    toConfirm: 'À confirmer',
    toConfirmIntro: 'Éléments dont le sens ou l\'unité restent à vérifier en jeu :',
    cols: ['Nom', 'Nom anglais', 'Identifiant', 'Unité', 'Type', 'Action liée', 'Description'],
    actionCols: ['Nom', 'Identifiant', 'Donnée liée', 'Remarque'],
    types: { number: 'nombre', ratio: 'proportion', gauge: 'jauge', bool: 'oui / non', count: 'nombre entier', text: 'texte', state: 'état', availability: 'absent / inactif / actif' },
    states: 'états',
    standalone: 'utilisée par les écrans par défaut',
  },
  en: {
    title: 'Data and actions',
    generated: 'Document made from the StarDashboard catalog (field catalog of the Star Citizen SDK, tag sc-5.0.4, and fields added by the bridge): do not edit it by hand. `pnpm docs:data` (folder `web`) makes it again; a test fails when it is out of date.',
    intro: 'The **data** are the values widgets can show. In the editor they are grouped by theme as here, and the search looks at the translated name, the English name, the identifier and the unit, without minding accents.',
    actionsIntro: 'The **actions** are game commands a button sends, one per click of the player. This document covers the actions tied to a data item of the catalog and those of the default screens. **The real list depends on the running game**: the game gives its actions when it connects, it may offer others (grouped under "Other game actions" in the editor) or not offer some of these. An action the game accepts acts only when the situation allows it.',
    unsure: '**To be confirmed**: meaning or unit not yet checked in game.',
    data: 'Data',
    actions: 'Actions',
    toConfirm: 'To be confirmed',
    toConfirmIntro: 'Items whose meaning or unit are still to be checked in game:',
    cols: ['Name', 'English name', 'Identifier', 'Unit', 'Type', 'Linked action', 'Description'],
    actionCols: ['Name', 'Identifier', 'Linked data', 'Note'],
    types: { number: 'number', ratio: 'ratio', gauge: 'gauge', bool: 'yes / no', count: 'whole number', text: 'text', state: 'state', availability: 'absent / inactive / active' },
    states: 'states',
    standalone: 'used by the default screens',
  },
} as const

const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ')
const row = (cells: string[]) => `| ${cells.map(cell).join(' | ')} |`
const code = (text: string) => `\`${text}\``

export function nameIn(lang: DocLang, def: FieldDef): string {
  // The bridge's own fields are named in the dictionaries of the interface.
  if (def.id.startsWith('sd.')) return sessionName(lang, def.id)
  const key = `fieldName.${def.id}` as Key
  const name = textIn(lang, key)
  return name === key ? (englishName(def.id) ?? def.id) : name
}

const SESSION_KEYS: Record<string, Key> = {
  'sd.shard': 'fields.shard',
  'sd.universe_time': 'fields.universeTime',
  'sd.local_time': 'fields.localTime',
  'sd.vram': 'fields.vram',
  'sd.vram_percent': 'fields.vramPercent',
  'sd.play_session': 'fields.playSession',
  'sd.play_total': 'fields.playTotal',
}

function sessionName(lang: DocLang, id: string): string {
  const key = SESSION_KEYS[id]
  return key ? textIn(lang, key) : id
}

function description(lang: DocLang, table: Record<string, Described>, id: string): string {
  const found = table[id]
  if (!found) return ''
  const mark = lang === 'fr' ? 'à confirmer' : 'to be confirmed'
  return found.unsure && !found[lang].includes(mark) ? `${found[lang]} (${mark})` : found[lang]
}

export function typeOf(lang: DocLang, def: FieldDef): string {
  const types = TEXT[lang].types
  if (def.shape === 'availability') return types.availability
  if (def.shape === 'bool') return types.bool
  if (def.shape === 'gauge') return types.gauge
  if (def.shape === 'string') return types.text
  if (def.shape === 'enum') {
    const names = (def.states ?? []).filter((s) => s.name !== 'UNSPECIFIED').map((s) => s.name)
    return names.length > 0 ? `${types.state} (${names.join(', ')})` : types.state
  }
  if (def.kind === 'count') return types.count
  if (def.kind === 'ratio01') return types.ratio
  return types.number
}

function linkedAction(def: FieldDef): string {
  const access = def.access
  if (access.kind === 'toggle') return code(access.action)
  if (access.kind === 'cycle') return `${code(access.forward)} / ${code(access.back)}`
  return ''
}

export function themeTitle(lang: DocLang, theme: ThemeId, forActions: boolean): string {
  if (forActions && theme === 'other') return textIn(lang, 'actionName.otherTheme')
  return textIn(lang, `dataTheme.${theme}` as Key)
}

export function actionNameIn(lang: DocLang, action: string): string {
  const key = `actionName.${action}` as Key
  const name = textIn(lang, key)
  return name === key ? action : name
}

/** The documentation, in French or English. */
export function renderDataDoc(lang: DocLang): string {
  const text = TEXT[lang]
  const out: string[] = [`# ${text.title}`, '', `> ${text.generated}`, '', text.intro, '', text.unsure, '', `## ${text.data}`, '']
  const fields = grouped(FIELDS, themeOf, (def) => nameIn(lang, def))
  for (const group of fields) {
    out.push(`### ${themeTitle(lang, group.theme, false)}`, '', row([...text.cols]), row(text.cols.map(() => '---')))
    for (const def of group.items) {
      out.push(
        row([
          nameIn(lang, def),
          englishName(def.id) ?? (lang === 'en' ? '' : sessionName('en', def.id)),
          code(def.id),
          def.unit ?? '',
          typeOf(lang, def),
          linkedAction(def),
          description(lang, FIELD_DESCRIPTIONS, def.id),
        ]),
      )
    }
    out.push('')
  }
  out.push(`## ${text.actions}`, '', text.actionsIntro, '')
  const standalone = new Set<string>(STANDALONE_ACTIONS)
  for (const group of grouped(KNOWN_ACTIONS, actionTheme, (action) => actionNameIn(lang, action))) {
    out.push(`### ${themeTitle(lang, group.theme, true)}`, '', row([...text.actionCols]), row(text.actionCols.map(() => '---')))
    for (const action of group.items) {
      const def = fieldOfAction(action)
      const note = [description(lang, ACTION_DESCRIPTIONS, action), standalone.has(action) && !def ? text.standalone : ''].filter(Boolean).join(' — ')
      out.push(row([actionNameIn(lang, action), code(action), def ? `${nameIn(lang, def)} (${code(def.id)})` : '', note]))
    }
    out.push('')
  }
  const unsure = [
    ...FIELDS.filter((def) => FIELD_DESCRIPTIONS[def.id]?.unsure).map((def) => `${nameIn(lang, def)} (${code(def.id)}) : ${FIELD_DESCRIPTIONS[def.id][lang]}`),
    ...KNOWN_ACTIONS.filter((action) => ACTION_DESCRIPTIONS[action]?.unsure).map((action) => `${actionNameIn(lang, action)} (${code(action)}) : ${ACTION_DESCRIPTIONS[action][lang]}`),
  ]
  out.push(`## ${text.toConfirm}`, '', text.toConfirmIntro, '', ...unsure.map((line) => `- ${lang === 'en' ? line.replace(' : ', ': ') : line}`), '')
  return out.join('\n')
}
