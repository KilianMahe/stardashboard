// Server and session information: the compact strip of the top bar and the full Session panel.

import { text } from './catalog'
import type { Severity } from './catalog'
import { formatNumber, type Key, t } from './i18n/index.svelte'
import type { Fields } from './protocol'
import { PLAY_SESSION, PLAY_TOTAL } from './playtime'
import type { IconName } from './ui/icons'
import { reading } from './widgets/reading'

export interface SessionItem {
  id: string
  label: string
  icon: IconName
  value: string
  severity: Severity
}

export interface SessionGroup {
  /** Which block of the panel: the player may hide it, except `telemetry` (the connection). */
  id: SessionBlock | 'mine' | 'telemetry'
  title: string
  icon: IconName
  items: SessionItem[]
}

const DASH = '—'

const GAME_STATES = new Set(['FRONT_END', 'LOADING', 'IN_GAME'])

function plain(fields: Fields, id: string): string {
  return fields[id] ? text(fields[id]) || DASH : DASH
}

function measure(fields: Fields, id: string, options: Parameters<typeof reading>[2] = {}): Pick<SessionItem, 'value' | 'severity'> {
  const r = reading(fields, id, options)
  return { value: r.present ? `${r.display}${r.unit ? (r.unit.startsWith('\u00A0') ? r.unit : ` ${r.unit}`) : ''}` : DASH, severity: r.severity }
}

const PING = { high: { warning: 120, danger: 250 } }
const LOSS = { high: { warning: 1, danger: 5 } }
const FPS = { low: { warning: 30, danger: 15 } }
const SERVER_FPS = { low: { warning: 15, danger: 6 } }

/** The game's video memory, `8,2 / 12 Go`, colored as it nears the budget. */
function vram(fields: Fields): Pick<SessionItem, 'value' | 'severity'> {
  const used = reading(fields, 'sd.vram', { precision: 1 })
  if (!used.present || used.value === null || used.max === null) return { value: DASH, severity: 'normal' }
  const budget = formatNumber(used.max, { maximumFractionDigits: 1 })
  return { value: `${used.display} / ${budget} ${used.unit}`, severity: reading(fields, 'sd.vram_percent').severity }
}

/** Universe clock as the top bar shows it, `HH:MM UTC`. */
function universeTime(fields: Fields): string {
  const text = fields['sd.universe_time']?.text
  return text ? `${text} UTC` : '—'
}

/** What the Session widget can show, in the order the player picks. */
export const SESSION_ENTRIES = ['shard', 'localTime', 'universeTime', 'ping', 'fps', 'serverFps', 'vram', 'playSession', 'playTotal'] as const
export type SessionEntry = (typeof SESSION_ENTRIES)[number]
export const DEFAULT_SESSION_ENTRIES: readonly SessionEntry[] = ['shard', 'localTime', 'ping', 'fps', 'serverFps']

/** The values of the top bar strip by default. */
export const DEFAULT_STRIP: readonly SessionEntry[] = ['shard', 'universeTime', 'ping', 'fps', 'serverFps']

/** The blocks of the Session panel the player may hide; the connection block always shows. */
export const SESSION_BLOCKS = ['session', 'server', 'network', 'client'] as const
export type SessionBlock = (typeof SESSION_BLOCKS)[number]

/** What the strip and the Session panel show, kept by the bridge (the same on the PC and the tablet). */
export interface SessionDisplay {
  /** The strip's values in order; the default ones without it. */
  strip?: SessionEntry[]
  /** Values shown first in the panel, in order; none without it. */
  panel?: SessionEntry[]
  /** Blocks of the panel hidden. */
  hide?: SessionBlock[]
}

/** The entries that come from the game's debug telemetry (the PC time does not). */
export const DEBUG_ENTRIES: ReadonlySet<SessionEntry> = new Set(['shard', 'universeTime', 'ping', 'fps', 'serverFps', 'vram'])

/** One session value, with the same colors as the top bar. */
export function sessionEntry(fields: Fields, entry: SessionEntry): SessionItem {
  switch (entry) {
    case 'shard':
      return { id: 'sd.shard', label: 'Shard', icon: 'server', value: plain(fields, 'sd.shard'), severity: 'normal' }
    case 'localTime':
      return { id: 'sd.local_time', label: t('fields.localTime'), icon: 'clock', value: plain(fields, 'sd.local_time'), severity: 'normal' }
    case 'universeTime':
      return { id: 'sd.universe_time', label: t('session.universeTime'), icon: 'orbit', value: universeTime(fields), severity: 'normal' }
    case 'ping':
      return { id: 'ping', label: 'Ping', icon: 'wifi', ...measure(fields, 'ping', { ...PING, precision: 0 }) }
    case 'fps':
      return { id: 'fps', label: 'FPS', icon: 'monitor', ...measure(fields, 'fps', { ...FPS, precision: 0 }) }
    case 'serverFps':
      return { id: 'server_fps', label: t('session.serverFps'), icon: 'cpu', ...measure(fields, 'server_fps', { ...SERVER_FPS, precision: 0 }) }
    case 'vram':
      return { id: 'sd.vram', label: `VRAM : ${t('session.vramHint')}`, icon: 'layers', ...vram(fields) }
    case 'playSession':
      return { id: PLAY_SESSION, label: t('fields.playSession'), icon: 'hourglass', value: plain(fields, PLAY_SESSION), severity: 'normal' }
    case 'playTotal':
      return { id: PLAY_TOTAL, label: t('fields.playTotal'), icon: 'timer', value: plain(fields, PLAY_TOTAL), severity: 'normal' }
  }
}

/** The values of the top bar strip, those the player chose (by default: shard, universe time, ping,
 * client and server frame rates). */
export function sessionStrip(fields: Fields, entries: readonly SessionEntry[] = DEFAULT_STRIP): SessionItem[] {
  return entries.map((entry) => {
    const item = sessionEntry(fields, entry)
    return entry === 'serverFps' ? { ...item, label: t('session.server') } : item
  })
}

export interface SessionInput {
  fields: Fields
  /** Connection badge label (telemetry state). */
  telemetry: string
  telemetrySeverity: Severity
  bridgeVersion: string | null
  /** What the player chose to show; all the blocks without it. */
  display?: SessionDisplay
}

/** Every session value, grouped: session, server, network, client, telemetry. */
export function sessionGroups(input: SessionInput): SessionGroup[] {
  const { display } = input
  const mine: SessionGroup[] =
    display?.panel && display.panel.length > 0
      ? [{ id: 'mine', title: t('session.group.mine'), icon: 'sparkles', items: display.panel.map((entry) => sessionEntry(input.fields, entry)) }]
      : []
  return [...mine, ...allGroups(input).filter((group) => group.id === 'telemetry' || group.id === 'mine' || !display?.hide?.includes(group.id))]
}

function allGroups({ fields, telemetry, telemetrySeverity, bridgeVersion }: SessionInput): SessionGroup[] {
  const state = (fields['sd.game_state']?.value as { name?: string } | undefined)?.name ?? ''
  const menu = fields['sd.menu_open']?.value === true
  return [
    {
      id: 'session',
      title: t('session.group.session'),
      icon: 'globe',
      items: [
        { id: 'sd.game_state', label: t('session.state'), icon: 'activity', value: (GAME_STATES.has(state) ? t(`session.state.${state}` as Key) : DASH) + (menu ? ` · ${t('session.menuOpen')}` : ''), severity: 'normal' },
        { id: 'sd.game_mode', label: t('session.gameMode'), icon: 'layers', value: plain(fields, 'sd.game_mode'), severity: 'normal' },
        { id: 'sd.location_path', label: t('session.location'), icon: 'map-pin', value: plain(fields, 'sd.location_path'), severity: 'normal' },
        { id: 'sd.universe_time', label: t('session.universeTime'), icon: 'clock', value: plain(fields, 'sd.universe_time'), severity: 'normal' },
        sessionEntry(fields, 'playSession'),
        sessionEntry(fields, 'playTotal'),
      ],
    },
    {
      id: 'server',
      title: t('session.server'),
      icon: 'server',
      items: [
        { id: 'sd.shard', label: 'Shard', icon: 'server', value: plain(fields, 'sd.shard'), severity: 'normal' },
        { id: 'server_fps', label: t('session.serverFps'), icon: 'cpu', ...measure(fields, 'server_fps', { ...SERVER_FPS, precision: 1 }) },
        { id: 'sd.server_frame_max', label: t('session.frameMax'), icon: 'timer', value: plain(fields, 'sd.server_frame_max'), severity: 'normal' },
        { id: 'sd.server_hitches', label: t('session.hitches'), icon: 'zap', value: plain(fields, 'sd.server_hitches'), severity: 'normal' },
      ],
    },
    {
      id: 'network',
      title: t('session.group.network'),
      icon: 'wifi',
      items: [
        { id: 'ping', label: 'Ping', icon: 'wifi', ...measure(fields, 'ping', { ...PING, precision: 0 }) },
        { id: 'packet_loss', label: t('session.packetLoss'), icon: 'signal', ...measure(fields, 'packet_loss', { ...LOSS, precision: 1 }) },
        { id: 'sd.net_in', label: t('session.netIn'), icon: 'arrow-down-to-line', value: plain(fields, 'sd.net_in'), severity: 'normal' },
        { id: 'sd.net_out', label: t('session.netOut'), icon: 'arrow-up-down', value: plain(fields, 'sd.net_out'), severity: 'normal' },
      ],
    },
    {
      id: 'client',
      title: t('session.group.client'),
      icon: 'monitor',
      items: [
        { id: 'fps', label: 'FPS', icon: 'monitor', ...measure(fields, 'fps', { ...FPS, precision: 0 }) },
        { id: 'frame_ms', label: t('session.frameTime'), icon: 'timer', ...measure(fields, 'frame_ms', { precision: 1 }) },
        { id: 'gpu_ms', label: 'GPU', icon: 'cpu', ...measure(fields, 'gpu_ms', { precision: 1 }) },
        { id: 'vram', label: t('session.vram'), icon: 'layers', ...measure(fields, 'vram') },
      ],
    },
    {
      id: 'telemetry',
      title: t('session.group.telemetry'),
      icon: 'satellite',
      items: [
        { id: 'telemetry', label: t('session.link'), icon: 'satellite', value: telemetry, severity: telemetrySeverity },
        { id: 'bridge', label: t('session.bridge'), icon: 'power', value: bridgeVersion ? `sd-bridge ${bridgeVersion}` : DASH, severity: 'normal' },
      ],
    },
  ]
}

/** True when the game sends no debug information (`server.game.telemetry.debug.displayinfo` off). */
export function debugMissing(fields: Fields): boolean {
  return fields.fps === undefined && fields.ping === undefined
}
