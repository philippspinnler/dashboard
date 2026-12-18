// Aggregated home warnings for the corner overlay. Five providers, all derived
// from a single /api/states dump (batteries, water/vacuum/etc. change slowly, so
// a 5-minute cache is plenty):
//
//   battery     — device_class:battery entities at/below batteryThreshold, named
//                 "<room> <device>" (HA area + device name)
//   problem     — device_class:problem binary_sensors currently `on`
//                 (Home Assistant's standard "something's wrong" signal; the
//                 Grünbeck salt warning surfaces here automatically)
//   watch       — configured enum/state sensors whose state isn't in `okStates`
//                 (e.g. the vacuum dock error, where `none` means healthy)
//   humidity    — device_class:humidity sensors above humidityThreshold, named by
//                 the room (HA area) they sit in, not the device; a row is
//                 tagged "(Lüfter läuft)" while the fan mapped to that sensor
//                 in humidityFansJson is `on`
//   maintenance — configured consumable `*_time_left` (hours) sensors at/below
//                 maintenanceThreshold (e.g. the vacuum filter/brushes/strainer)
//
// Each provider emits a normalized warning:
//   { id, kind, name, detail, note?, level?, severity: 'warning'|'error' }

import { haAllStates, haTemplate } from '../utils/homeassistant'

type Warning = {
  id: string
  kind: 'battery' | 'problem' | 'watch' | 'humidity' | 'maintenance'
  name: string
  detail: string
  note?: string
  level?: number
  severity: 'warning' | 'error'
}

type HumidityRow = {
  entity_id: string
  state: string
  area: string | null
  name: string
}

type WatchEntry = {
  entity_id: string
  label?: string
  okStates?: string[]
  messages?: Record<string, string>
}

type MaintenanceEntry = {
  entity_id: string
  label: string
  detail?: string
}

const UNKNOWN = new Set(['unknown', 'unavailable', ''])

function parseJson<T>(raw: unknown, fallback: T): T {
  // Nuxt already parses JSON-looking NUXT_* env values into objects.
  if (raw && typeof raw === 'object') return raw as T
  if (typeof raw !== 'string' || raw.trim() === '') return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

// "maintenance_brush_jammed" -> "Maintenance brush jammed"
function humanize(state: string): string {
  const s = state.replace(/[_-]+/g, ' ').trim()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : state
}

// Strip a trailing " Has error" / " Problem" so a problem sensor's friendly_name
// reads as the device, not the sensor.
function deviceName(friendly: string): string {
  return friendly.replace(/\s+(has\s+error|problem)$/i, '').trim() || friendly
}

// Like HUMIDITY_TEMPLATE below: room + device name per battery sensor. Device
// names don't carry the room (two locks are both just "Türschloss"), so the
// friendly_name alone doesn't say which one is low.
const BATTERY_NAMES_TEMPLATE =
  "{% set ns = namespace(items=[]) %}{% for s in states.sensor %}{% if s.attributes.device_class == 'battery' %}{% set ns.items = ns.items + [{'entity_id': s.entity_id, 'area': area_name(s.entity_id), 'device': device_attr(s.entity_id, 'name_by_user') or device_attr(s.entity_id, 'name')}] %}{% endif %}{% endfor %}{{ ns.items | tojson }}"

// entity_id -> "<room> <device>" (e.g. "Eingang Türschloss"). Entities without
// a device are left out and keep their friendly_name.
async function batteryNames(event: any): Promise<Map<string, string>> {
  const rows = parseJson<any[]>(await haTemplate(event, BATTERY_NAMES_TEMPLATE), [])
  const names = new Map<string, string>()
  if (!Array.isArray(rows)) return names
  for (const r of rows) {
    if (r?.entity_id && r.device) {
      names.set(r.entity_id, [r.area, r.device].filter(Boolean).join(' '))
    }
  }
  return names
}

function batteryWarnings(
  all: any[],
  threshold: number,
  exclude: Set<string>,
  names: Map<string, string>,
): Warning[] {
  return all
    .filter((e: any) => e?.attributes?.device_class === 'battery')
    .filter((e: any) => !String(e.entity_id || '').startsWith('binary_sensor.'))
    .filter((e: any) => !exclude.has(e.entity_id))
    .map((e: any) => ({
      entity_id: e.entity_id as string,
      name: (names.get(e.entity_id) || e.attributes?.friendly_name || e.entity_id) as string,
      level: Number(e.state),
    }))
    .filter((e) => !Number.isNaN(e.level) && e.level <= threshold)
    .sort((a, b) => a.level - b.level)
    .map(
      (e): Warning => ({
        id: e.entity_id,
        kind: 'battery',
        name: e.name,
        detail: `${Math.round(e.level)}%`,
        level: e.level,
        severity: 'warning',
      }),
    )
}

function problemWarnings(
  all: any[],
  exclude: Set<string>,
  labels: Record<string, string>,
): Warning[] {
  return all
    .filter((e: any) => e?.attributes?.device_class === 'problem')
    .filter((e: any) => String(e.entity_id || '').startsWith('binary_sensor.'))
    .filter((e: any) => e.state === 'on' && !exclude.has(e.entity_id))
    .map((e: any): Warning => {
      const friendly = (e.attributes?.friendly_name || e.entity_id) as string
      const name = labels[e.entity_id] || deviceName(friendly)
      // Grünbeck-style entities carry an `errors` history; surface the newest
      // still-active one and honour its warning/error type.
      const errors = Array.isArray(e.attributes?.errors) ? e.attributes.errors : []
      const active = errors
        .filter((x: any) => x && x.isResolved === false)
        .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))[0]
      return {
        id: e.entity_id,
        kind: 'problem',
        name,
        // No active message: fall back to the sensor name, unless that only
        // repeats the chip's name ("Futterautomat Food Dispenser" twice).
        detail: active?.message ? String(active.message) : friendly === name ? '' : friendly,
        severity: active?.type === 'error' ? 'error' : 'warning',
      }
    })
}

function watchWarnings(all: any[], watchlist: WatchEntry[]): Warning[] {
  const byId = new Map(all.map((e: any) => [e.entity_id, e]))
  const out: Warning[] = []
  for (const w of watchlist) {
    if (!w || !w.entity_id) continue
    const entity = byId.get(w.entity_id)
    if (!entity) continue
    const state = String(entity.state)
    const ok = new Set(w.okStates || [])
    if (ok.has(state) || UNKNOWN.has(state.toLowerCase())) continue
    out.push({
      id: w.entity_id,
      kind: 'watch',
      name: w.label || entity.attributes?.friendly_name || w.entity_id,
      detail: w.messages?.[state] || humanize(state),
      severity: 'warning',
    })
  }
  return out
}

// Roborock consumables expose a "*_time_left" countdown in hours; when one
// reaches zero the vacuum app nags to clean/replace that part. Warn on any
// configured consumable at/below `threshold` hours. detail is a fixed action
// verb (the raw "0 h" reads oddly), defaulting to 'Reinigen'.
function maintenanceWarnings(
  all: any[],
  watchlist: MaintenanceEntry[],
  threshold: number,
): Warning[] {
  const byId = new Map(all.map((e: any) => [e.entity_id, e]))
  const out: Warning[] = []
  for (const w of watchlist) {
    if (!w || !w.entity_id) continue
    const entity = byId.get(w.entity_id)
    if (!entity) continue
    const state = String(entity.state)
    if (UNKNOWN.has(state.toLowerCase())) continue
    const hours = Number(state)
    if (Number.isNaN(hours) || hours > threshold) continue
    out.push({
      id: w.entity_id,
      kind: 'maintenance',
      name: w.label || entity.attributes?.friendly_name || w.entity_id,
      detail: w.detail || 'Reinigen',
      severity: 'warning',
    })
  }
  return out
}

// One HA template render returns every device_class:humidity sensor with its
// room (area_name) — the /api/states dump has no area data, so this is how the
// overlay names a sensor by its room rather than its device. area is null when a
// sensor has no area assigned, in which case we fall back to its name.
const HUMIDITY_TEMPLATE =
  "{% set ns = namespace(items=[]) %}{% for s in states.sensor %}{% if s.attributes.device_class == 'humidity' %}{% set ns.items = ns.items + [{'entity_id': s.entity_id, 'state': s.state, 'area': area_name(s.entity_id), 'name': s.name}] %}{% endif %}{% endfor %}{{ ns.items | tojson }}"

async function humidityWarnings(
  event: any,
  threshold: number,
  exclude: Set<string>,
): Promise<Warning[]> {
  const rendered = await haTemplate(event, HUMIDITY_TEMPLATE)
  const rows = parseJson<HumidityRow[]>(rendered, [])
  if (!Array.isArray(rows)) return []
  return rows
    .filter((r) => r && r.entity_id && !exclude.has(r.entity_id))
    .map((r) => ({
      entity_id: r.entity_id,
      name: r.area || r.name || r.entity_id,
      level: Number(r.state),
    }))
    .filter((r) => !Number.isNaN(r.level) && r.level > threshold)
    .sort((a, b) => b.level - a.level)
    .map(
      (r): Warning => ({
        id: r.entity_id,
        kind: 'humidity',
        name: r.name,
        detail: `${Math.round(r.level)}%`,
        level: r.level,
        severity: 'warning',
      }),
    )
}

// Built-in defaults for this deployment. Used whenever the matching env var is
// unset OR empty — Docker Compose passes an empty string for any var Portainer
// doesn't define, and an empty string would otherwise wipe these. Override by
// setting a non-empty value; set an explicit '[]' / '{}' / a sentinel to opt out.
const DEFAULT_WATCHLIST: WatchEntry[] = [
  {
    // Roborock enum sensors: the dock-error sensor is healthy at `ok`, the
    // vacuum-error sensor at `none` (see each entity's `options` attribute).
    entity_id: 'sensor.s8_maxv_ultra_dock_dock_error',
    label: 'Staubsauger Dock',
    okStates: ['ok'],
    messages: { maintenance_brush_jammed: 'Bürste blockiert' },
  },
  { entity_id: 'sensor.s8_maxv_ultra_vacuum_error', label: 'Staubsauger', okStates: ['none'] },
]
const DEFAULT_MAINTENANCE: MaintenanceEntry[] = [
  { entity_id: 'sensor.s8_maxv_ultra_filter_time_left', label: 'Staubsauger Filter', detail: 'Reinigen' },
  { entity_id: 'sensor.s8_maxv_ultra_dock_strainer_time_left', label: 'Staubsauger Sieb', detail: 'Reinigen' },
  { entity_id: 'sensor.s8_maxv_ultra_sensor_time_left', label: 'Staubsauger Sensoren', detail: 'Reinigen' },
  { entity_id: 'sensor.s8_maxv_ultra_main_brush_time_left', label: 'Staubsauger Hauptbürste', detail: 'Wechseln' },
  { entity_id: 'sensor.s8_maxv_ultra_side_brush_time_left', label: 'Staubsauger Seitenbürste', detail: 'Wechseln' },
  { entity_id: 'sensor.s8_maxv_ultra_dock_maintenance_brush_time_left', label: 'Staubsauger Dock-Bürste', detail: 'Wechseln' },
]
const DEFAULT_LABELS: Record<string, string> = {
  'binary_sensor.softliq_se_bs12005970_has_error': 'Grünbeck',
  'binary_sensor.s8_maxv_ultra_dock_clean_water_box': 'Staubsauger Frischwasser',
  'binary_sensor.s8_maxv_ultra_dock_dirty_water_box': 'Staubsauger Schmutzwasser',
  'binary_sensor.s8_maxv_ultra_water_shortage': 'Staubsauger Wassermangel',
}
const DEFAULT_EXCLUDE = 'binary_sensor.s8_maxv_ultra_dock_cleaning_fluid'
// Battery sensors to skip: the Sigenergy home-storage battery (plant + inverter
// SOC). It drains below the threshold every night — that's normal operation, not
// a battery to replace — and the inverter widget already shows its charge.
const DEFAULT_BATTERY_EXCLUDE =
  'sensor.sigen_plant_battery_state_of_charge,sensor.sigen_inverter_battery_state_of_charge'
// Humidity sensors to skip: the outdoor Terrasse sensor (a humid day outside is
// not a warning), and the Stiebel ISG "Humidity HK 2" sensor — it IS
// device_class:humidity and sits in the Technikraum area, so it duplicated the
// Technikraum Luftsensor row whenever both crossed the threshold.
const DEFAULT_HUMIDITY_EXCLUDE =
  'sensor.terrasse_netatmo_terrasse_humidity,sensor.stiebel_eltron_isg_humidity_hk_2'

// Env value if provided (non-empty after trim), else the built-in default.
function envOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fallback
}

export default defineDashboardCachedHandler(
  async (event) => {
    if (isMockEnabled(event)) return getMock('warnings')

    const config = useRuntimeConfig(event)
    const threshold = Number(config.batteryThreshold) || 25
    const batteryExclude = new Set(
      envOr(config.warningsBatteryExclude, DEFAULT_BATTERY_EXCLUDE)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    const exclude = new Set(
      envOr(config.warningsProblemExclude, DEFAULT_EXCLUDE)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    const humidityThreshold = Number(config.humidityThreshold) || 60
    const humidityExclude = new Set(
      envOr(config.humidityExclude, DEFAULT_HUMIDITY_EXCLUDE)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    // parseJson already falls back on an empty/invalid value, so unset (empty)
    // env vars keep the built-in defaults.
    const labels = parseJson<Record<string, string>>(config.warningsLabelsJson, DEFAULT_LABELS)
    const watchlist = parseJson<WatchEntry[]>(config.warningsWatchlistJson, DEFAULT_WATCHLIST)
    const maintenanceThreshold = Number(config.maintenanceThreshold) || 1
    const maintenanceList = parseJson<MaintenanceEntry[]>(
      config.warningsMaintenanceJson,
      DEFAULT_MAINTENANCE,
    )

    // Humidity needs a separate template render (for room names); fetch it
    // alongside the shared states dump the other providers filter.
    const [all, humidity, names] = await Promise.all([
      haAllStates(event),
      humidityWarnings(event, humidityThreshold, humidityExclude),
      batteryNames(event),
    ])

    // Optional: { humidity sensor id: fan/switch id }. While the mapped entity
    // is `on`, that room's row says so. Unset = rows stay as they are.
    const fans = parseJson<Record<string, string>>(config.humidityFansJson, {})
    const stateOf = new Map(all.map((e: any) => [e.entity_id, e.state]))
    for (const w of humidity) {
      if (stateOf.get(fans[w.id]) === 'on') w.note = '(Lüfter läuft)'
    }

    const warnings: Warning[] = [
      ...batteryWarnings(all, threshold, batteryExclude, names),
      ...problemWarnings(all, exclude, labels),
      ...watchWarnings(all, watchlist),
      ...humidity,
      ...maintenanceWarnings(all, maintenanceList, maintenanceThreshold),
    ]

    return { warnings, threshold }
  },
  { maxAge: 300 },
)
