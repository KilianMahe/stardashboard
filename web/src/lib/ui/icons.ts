// Icons of the dashboard: a fixed set from Lucide (ISC licence, https://lucide.dev), by name.
// Screens name icons from this list only; nothing else is loaded.

import type { Component } from 'svelte'
import Activity from '@lucide/svelte/icons/activity'
import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line'
import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
import Armchair from '@lucide/svelte/icons/armchair'
import Battery from '@lucide/svelte/icons/battery'
import Bell from '@lucide/svelte/icons/bell'
import Bomb from '@lucide/svelte/icons/bomb'
import Clock from '@lucide/svelte/icons/clock'
import Coins from '@lucide/svelte/icons/coins'
import Compass from '@lucide/svelte/icons/compass'
import Cpu from '@lucide/svelte/icons/cpu'
import Crosshair from '@lucide/svelte/icons/crosshair'
import DoorOpen from '@lucide/svelte/icons/door-open'
import Droplet from '@lucide/svelte/icons/droplet'
import Droplets from '@lucide/svelte/icons/droplets'
import Fan from '@lucide/svelte/icons/fan'
import Flame from '@lucide/svelte/icons/flame'
import Fuel from '@lucide/svelte/icons/fuel'
import Gauge from '@lucide/svelte/icons/gauge'
import Globe from '@lucide/svelte/icons/globe'
import GlassWater from '@lucide/svelte/icons/glass-water'
import HeartPulse from '@lucide/svelte/icons/heart-pulse'
import Hourglass from '@lucide/svelte/icons/hourglass'
import Landmark from '@lucide/svelte/icons/landmark'
import Layers from '@lucide/svelte/icons/layers'
import Lightbulb from '@lucide/svelte/icons/lightbulb'
import List from '@lucide/svelte/icons/list'
import Lock from '@lucide/svelte/icons/lock'
import MapPin from '@lucide/svelte/icons/map-pin'
import Monitor from '@lucide/svelte/icons/monitor'
import Mountain from '@lucide/svelte/icons/mountain'
import MoveVertical from '@lucide/svelte/icons/move-vertical'
import Navigation from '@lucide/svelte/icons/navigation'
import Orbit from '@lucide/svelte/icons/orbit'
import Pickaxe from '@lucide/svelte/icons/pickaxe'
import Pill from '@lucide/svelte/icons/pill'
import PlaneLanding from '@lucide/svelte/icons/plane-landing'
import Plane from '@lucide/svelte/icons/plane'
import Power from '@lucide/svelte/icons/power'
import Radar from '@lucide/svelte/icons/radar'
import Radiation from '@lucide/svelte/icons/radiation'
import Rocket from '@lucide/svelte/icons/rocket'
import Satellite from '@lucide/svelte/icons/satellite'
import ScrollText from '@lucide/svelte/icons/scroll-text'
import Server from '@lucide/svelte/icons/server'
import Shield from '@lucide/svelte/icons/shield'
import ShieldHalf from '@lucide/svelte/icons/shield-half'
import Shrink from '@lucide/svelte/icons/shrink'
import Signal from '@lucide/svelte/icons/signal'
import Siren from '@lucide/svelte/icons/siren'
import Snowflake from '@lucide/svelte/icons/snowflake'
import Sparkles from '@lucide/svelte/icons/sparkles'
import Swords from '@lucide/svelte/icons/swords'
import Target from '@lucide/svelte/icons/target'
import Thermometer from '@lucide/svelte/icons/thermometer'
import Timer from '@lucide/svelte/icons/timer'
import User from '@lucide/svelte/icons/user'
import Users from '@lucide/svelte/icons/users'
import Utensils from '@lucide/svelte/icons/utensils'
import Wallet from '@lucide/svelte/icons/wallet'
import Weight from '@lucide/svelte/icons/weight'
import Wifi from '@lucide/svelte/icons/wifi'
import Wind from '@lucide/svelte/icons/wind'
import Wrench from '@lucide/svelte/icons/wrench'
import Zap from '@lucide/svelte/icons/zap'

export const ICONS = {
  activity: Activity,
  'arrow-down-to-line': ArrowDownToLine,
  'arrow-up-down': ArrowUpDown,
  armchair: Armchair,
  battery: Battery,
  bell: Bell,
  bomb: Bomb,
  clock: Clock,
  coins: Coins,
  compass: Compass,
  cpu: Cpu,
  crosshair: Crosshair,
  'door-open': DoorOpen,
  droplet: Droplet,
  droplets: Droplets,
  fan: Fan,
  flame: Flame,
  fuel: Fuel,
  gauge: Gauge,
  globe: Globe,
  'glass-water': GlassWater,
  'heart-pulse': HeartPulse,
  hourglass: Hourglass,
  landmark: Landmark,
  layers: Layers,
  lightbulb: Lightbulb,
  list: List,
  lock: Lock,
  'map-pin': MapPin,
  monitor: Monitor,
  mountain: Mountain,
  'move-vertical': MoveVertical,
  navigation: Navigation,
  orbit: Orbit,
  pickaxe: Pickaxe,
  pill: Pill,
  'plane-landing': PlaneLanding,
  plane: Plane,
  power: Power,
  radar: Radar,
  radiation: Radiation,
  rocket: Rocket,
  satellite: Satellite,
  'scroll-text': ScrollText,
  server: Server,
  shield: Shield,
  'shield-half': ShieldHalf,
  shrink: Shrink,
  signal: Signal,
  siren: Siren,
  snowflake: Snowflake,
  sparkles: Sparkles,
  swords: Swords,
  target: Target,
  thermometer: Thermometer,
  timer: Timer,
  user: User,
  users: Users,
  utensils: Utensils,
  wallet: Wallet,
  weight: Weight,
  wifi: Wifi,
  wind: Wind,
  wrench: Wrench,
  zap: Zap,
} satisfies Record<string, Component>

export type IconName = keyof typeof ICONS

export const ICON_NAMES = Object.keys(ICONS) as [IconName, ...IconName[]]

/** The icon of a field when the screen names none. */
const FIELD_ICONS: Record<string, IconName> = {
  health: 'heart-pulse',
  heart_rate: 'activity',
  oxygen: 'wind',
  body_temp: 'thermometer',
  ext_temp: 'thermometer',
  hunger: 'utensils',
  thirst: 'droplet',
  gravity: 'arrow-down-to-line',
  pressure: 'shrink',
  ambient_radiation: 'radiation',
  intoxication: 'pill',
  breathable: 'wind',
  uec: 'wallet',
  crime_stat: 'siren',
  speed: 'gauge',
  alt: 'mountain',
  radar_alt: 'radar',
  vsi: 'move-vertical',
  heading: 'compass',
  h2_fuel: 'fuel',
  qt_fuel: 'orbit',
  boost_reserves: 'zap',
  g_current: 'weight',
  atmo_density: 'layers',
  hull: 'wrench',
  shields: 'shield',
  lights: 'lightbulb',
  doors_open: 'door-open',
  doors_lock: 'lock',
  gear: 'plane-landing',
  seat_name: 'armchair',
  locomotion: 'user',
  ping: 'wifi',
  fps: 'monitor',
  server_fps: 'server',
  location: 'map-pin',
  wpn_decoys: 'sparkles',
  wpn_noise: 'radar',
  operator_mode: 'crosshair',
  veh_name: 'rocket',
}

/** The icon for a field, or `null`. */
export function fieldIcon(field: string | undefined): IconName | null {
  return (field && FIELD_ICONS[field]) || null
}
