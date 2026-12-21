// Server and session information: the compact strip of the top bar and the full Session panel.

import { text } from './catalog'
import type { Severity } from './catalog'
import { type Key, t } from './i18n/index.svelte'
import type { Fields } from './protocol'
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
  return { value: r.present ? `${r.display}${r.unit ? ` ${r.unit}` : ''}` : DASH, severity: r.severity }
}

const PING = { high: { warning: 120, danger: 250 } }
const LOSS = { high: { warning: 1, danger: 5 } }
const FPS = { low: { warning: 30, danger: 15 } }
const SERVER_FPS = { low: { warning: 15, danger: 6 } }

/** The few values of the top bar strip: shard, ping, client and server frame rates. */
/** Universe clock as the top bar shows it, `HH:MM UTC`. */
function universeTime(fields: Fields): string {
  const text = fields['sd.universe_time']?.text
  return text ? `${text} UTC` : '—'
}

export function sessionStrip(fields: Fields): SessionItem[] {
  return [
    { id: 'sd.shard', label: 'Shard', icon: 'server', value: plain(fields, 'sd.shard'), severity: 'normal' },
    { id: 'sd.universe_time', label: t('session.universeTime'), icon: 'orbit', value: universeTime(fields), severity: 'normal' },
    { id: 'ping', label: 'Ping', icon: 'wifi', ...measure(fields, 'ping', { ...PING, precision: 0 }) },
    { id: 'fps', label: 'FPS', icon: 'monitor', ...measure(fields, 'fps', { ...FPS, precision: 0 }) },
    { id: 'server_fps', label: t('session.server'), icon: 'cpu', ...measure(fields, 'server_fps', { ...SERVER_FPS, precision: 0 }) },
  ]
}

export interface SessionInput {
  fields: Fields
  /** Connection badge label (telemetry state). */
  telemetry: string
  telemetrySeverity: Severity
  bridgeVersion: string | null
}

/** Every session value, grouped: session, server, network, client, telemetry. */
export function sessionGroups({ fields, telemetry, telemetrySeverity, bridgeVersion }: SessionInput): SessionGroup[] {
  const state = (fields['sd.game_state']?.value as { name?: string } | undefined)?.name ?? ''
  const menu = fields['sd.menu_open']?.value === true
  return [
    {
      title: t('session.group.session'),
      icon: 'globe',
      items: [
        { id: 'sd.game_state', label: t('session.state'), icon: 'activity', value: (GAME_STATES.has(state) ? t(`session.state.${state}` as Key) : DASH) + (menu ? ` · ${t('session.menuOpen')}` : ''), severity: 'normal' },
        { id: 'sd.game_mode', label: t('session.gameMode'), icon: 'layers', value: plain(fields, 'sd.game_mode'), severity: 'normal' },
        { id: 'sd.location_path', label: t('session.location'), icon: 'map-pin', value: plain(fields, 'sd.location_path'), severity: 'normal' },
        { id: 'sd.universe_time', label: t('session.universeTime'), icon: 'clock', value: plain(fields, 'sd.universe_time'), severity: 'normal' },
      ],
    },
    {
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
