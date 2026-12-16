<div align="center">

# 🖥️ Dashboard

**A self-hosted, single-container information dashboard for an always-on screen.**

Weather · calendars · public transport · household presence · climate · solar —
in one server-rendered view, with a rotating photo background and event-driven
corner overlays.

[![Nuxt](https://img.shields.io/badge/Nuxt-3-00DC82?logo=nuxt.js&logoColor=white)](https://nuxt.com)
[![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org)
[![Docker](https://img.shields.io/badge/Docker-philippspinnler%2Fdashboard-2496ED?logo=docker&logoColor=white)](https://hub.docker.com/r/philippspinnler/dashboard)

<br>

<img src="./docs/dashboard-3.png" alt="Dashboard screenshot" width="380">

<sub>Portrait orientation, running in mock mode — all widgets and overlays shown with placeholder data.</sub>

</div>

> [!TIP]
> Everything is configured at **runtime** through environment variables — the same
> Docker image runs anywhere without a rebuild. Want to try it with zero setup?
> Jump to [Mock mode](#-mock-mode).

---

## 📑 Table of Contents

- [✨ Features](#-features)
- [🧱 Architecture](#-architecture)
- [✅ Prerequisites](#-prerequisites)
- [🚀 Quick start](#-quick-start)
- [🛠️ Development](#️-development)
- [📦 Build & run](#-build--run)
- [🐳 Docker](#-docker)
- [⚙️ Configuration](#️-configuration)
  - [How it works](#how-it-works)
  - [Layout & global](#layout--global)
  - [Home Assistant (shared)](#home-assistant-shared)
  - [Widget reference](#widget-reference)
  - [Overlay reference](#overlay-reference)
  - [Photo background](#photo-background)
- [🧪 Mock mode](#-mock-mode)
- [🗂️ Project structure](#️-project-structure)
- [🪶 E-ink companion](#-e-ink-companion)

---

## ✨ Features

### Widgets

Placed into five screen regions (see [Layout & global](#layout--global)).

| Widget | id | Shows | Backed by |
| --- | --- | --- | --- |
| 🕐 Clock | `clock` | Time and date | — |
| 🌤️ Weather | `weather` | Current conditions + forecast | OpenWeatherMap |
| 📅 Calendar | `calendar` | Upcoming events | iCal feeds |
| 🚆 Public transport | `public-transportation` | Next departures | Transport API |
| 🌐 Internet | `internet` | Download / upload / ping | Speedtest |
| 🏠 Presence | `presence` | Who's home | Home Assistant |
| 🌡️ Netatmo | `netatmo` | Indoor/outdoor temp & CO₂ | Home Assistant |
| 🚗 Cars | `cars` | EV range, charge & status | Home Assistant |
| ☀️ Inverter | `inverter` | Solar PV, grid, battery flow | Home Assistant |
| 🔥 Heizung | `heizung` | Heat-pump state & temps | Home Assistant |
| 📈 eo-guide | `eo-guide` | App store metrics incl. 7-day subscriber trend | AppFigures |

### Overlays

Not part of the grid — they appear over the background only when relevant.

| Overlay | Appears when… |
| --- | --- |
| 🎵 **Sonos now-playing** | a speaker is playing |
| 🔔 **Doorbell** | the doorbell is pressed (live camera feed) |
| ⚠️ **Warnings** | a battery is low, a device reports a problem, a watched sensor leaves its healthy state, a room's humidity is too high, or a device is due for maintenance |

### Ambient

🖼️ **Photo background** — a slowly rotating slideshow from an Immich or iCloud
shared album.

🪶 **E-ink companion** — an ESP8266 + Waveshare 7.5" e-Paper panel showing a
black-and-white subset of the dashboard on a second, always-on screen. See
[`eink-display/README.md`](./eink-display/README.md).

---

## 🧱 Architecture

| Layer | What |
| --- | --- |
| **UI** | Server-rendered Nuxt. Widget components in `components/widgets/`, arranged into regions by `app.vue`; overlays in `components/`. |
| **API** | One [Nitro](https://nitro.build) route per data source in `server/api/`, responses cached via `defineCachedEventHandler`. Same-origin, so no CORS and **secrets never reach the browser**. |
| **Config** | Every setting lives in `runtimeConfig` (`nuxt.config.ts`), overridable at container start via `NUXT_*` / `NUXT_PUBLIC_*`. Nothing is baked into the image. |

---

## ✅ Prerequisites

The dashboard runs anywhere with **Node.js 20+** (local dev/build) or just
**Docker** (deployment). Every integration below is **optional** — nothing is
required to *start* the app, and you can run the whole thing with no external
services at all via [Mock mode](#-mock-mode).

| For | You need | Used by |
| --- | --- | --- |
| 💻 Running locally | Node.js 20+ and npm | dev / build |
| 🐳 Running as a container | Docker | deployment |
| 🏠 Home-automation widgets & all overlays | A **[Home Assistant](https://www.home-assistant.io)** instance + a [long-lived access token](https://www.home-assistant.io/docs/authentication/#your-account-profile), reachable from the dashboard | presence, netatmo, cars, inverter, heizung, Sonos, doorbell, warnings |
| 🌤️ Weather | An [OpenWeatherMap](https://openweathermap.org/api) API key (One Call 3.0) | weather |
| 📅 Calendar | One or more iCal (`.ics`) URLs | calendar |
| 🖼️ Photo background | An [Immich](https://immich.app) server **or** an iCloud shared album | background |
| 📈 eo-guide | An [AppFigures](https://appfigures.com) account | eo-guide |

> [!NOTE]
> **Home Assistant is the backbone** for the home-automation widgets and all three
> overlays. Without it, just leave those widgets out of your layout — the rest
> (clock, weather, calendar, transport, internet, photo background) work
> independently.

---

## 🚀 Quick start

```bash
npm install

# offline — built-in mock data, no external services needed
NUXT_PUBLIC_USE_MOCK_DATA=true npm run dev
```

Open <http://localhost:3000>. To run against real services, copy
[`.env.example`](./.env.example) to `.env`, fill it in, then run `npm run dev`.

---

## 🛠️ Development

```bash
npm install
npm run dev          # http://localhost:3000
```

> [!IMPORTANT]
> The `dev` script sets `TMPDIR=/tmp`. macOS's default `$TMPDIR` is long enough to
> push Nuxt's vite-node unix socket path past the 104-char limit, which breaks
> `nuxt dev` (*"Failed to restrict vite-node socket permissions"*). `/tmp` is short.

---

## 📦 Build & run

```bash
npm run build
node .output/server/index.mjs        # serves on :3000
```

---

## 🐳 Docker

A multi-stage `Dockerfile` produces a small runtime image. On every push to
`main`, GitHub Actions builds and publishes it to Docker Hub as
[`philippspinnler/dashboard`](https://hub.docker.com/r/philippspinnler/dashboard)
(`latest` plus a commit-sha tag).

```bash
# run the published image
docker run -p 3000:3000 --env-file .env philippspinnler/dashboard

# or build locally
docker build -t dashboard .
docker run -p 3000:3000 --env-file .env dashboard
```

Because config is read at runtime, the same image runs anywhere — set the `NUXT_*`
env vars without rebuilding.

---

## ⚙️ Configuration

### How it works

- All settings are environment variables, applied at **runtime** (container start,
  or `.env` for local dev). Copy [`.env.example`](./.env.example) to get started.
- 🌐 **`NUXT_PUBLIC_*`** values are exposed to the browser (layout, toggles,
  positions). 🔒 **`NUXT_*`** (without `PUBLIC`) are server-only — keep API keys
  and tokens here; they never leave the server.
- Anything unset falls back to its default. A widget whose backing service isn't
  configured simply shows empty/zero values instead of failing.
- Most integrations read from **Home Assistant** — configure it
  [once](#home-assistant-shared) and reference your entity ids per widget.

### Layout & global

Widgets go into five regions via comma-separated id lists; order = display order.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_PUBLIC_WIDGETS_TOP_LEFT` | `clock` | Top-left region |
| `NUXT_PUBLIC_WIDGETS_TOP_RIGHT` | _(empty)_ | Top-right region |
| `NUXT_PUBLIC_WIDGETS_LEFT` | `calendar` | Left column |
| `NUXT_PUBLIC_WIDGETS_RIGHT` | `heizung,presence,internet,netatmo,public-transportation,eo-guide` | Right column |
| `NUXT_PUBLIC_WIDGETS_BOTTOM` | `weather` | Bottom region |
| `NUXT_PUBLIC_ENABLE_GLASSMORPHISM` | `false` | Frosted-glass card styling |
| `NUXT_PUBLIC_USE_MOCK_DATA` | `false` | Serve mock payloads (see [Mock mode](#-mock-mode)) |
| `NUXT_TIMEZONE` | `UTC` | IANA timezone for date math, e.g. `Europe/Zurich` |

**Valid widget ids:** `clock`, `calendar`, `presence`, `internet`, `netatmo`,
`public-transportation`, `eo-guide`, `weather`, `cars`, `inverter`, `heizung`.

### Home Assistant (shared)

Presence, Netatmo, cars, inverter, heizung, and all three overlays read from Home
Assistant via its REST API. Create a [long-lived access
token](https://www.home-assistant.io/docs/authentication/#your-account-profile)
and set:

| Variable | Description |
| --- | --- |
| `NUXT_HOME_ASSISTANT_URL` | Base URL, e.g. `http://homeassistant.local:8123` |
| `NUXT_HOME_ASSISTANT_TOKEN` | 🔒 Long-lived access token |
| `NUXT_HOME_ASSISTANT_PERSON_ENTITIES` | Comma-separated `person.*` ids (presence widget) |

### Widget reference

<details>
<summary><strong>🕐 Clock</strong></summary>

No configuration. Uses `NUXT_TIMEZONE` for the displayed time.

</details>

<details>
<summary><strong>🌤️ Weather</strong> — OpenWeatherMap One Call 3.0</summary>

| Variable | Description |
| --- | --- |
| `NUXT_WEATHER_API_KEY` | 🔒 OpenWeatherMap API key |
| `NUXT_WEATHER_DEFAULT_LAT` | Latitude (decimal degrees) |
| `NUXT_WEATHER_DEFAULT_LON` | Longitude (decimal degrees) |

</details>

<details>
<summary><strong>📅 Calendar</strong> — iCal feeds</summary>

| Variable | Description |
| --- | --- |
| `NUXT_CALENDARS_JSON` | JSON array of `{ "name", "color", "icalUrl" }` |

```jsonc
NUXT_CALENDARS_JSON=[{"name":"Family","color":"#3788d8","icalUrl":"https://example.com/family.ics"}]
```

</details>

<details>
<summary><strong>🚆 Public transportation</strong></summary>

| Variable | Description |
| --- | --- |
| `NUXT_TRANSPORT_CONNECTIONS_JSON` | JSON array of `[from, to, "direct"]` triples |

```jsonc
NUXT_TRANSPORT_CONNECTIONS_JSON=[["Station A","Station B","direct"]]
```

</details>

<details>
<summary><strong>🌐 Internet / speedtest</strong></summary>

| Variable | Description |
| --- | --- |
| `NUXT_SPEEDTESTS_JSON` | JSON array of `{ "host", "port", "provider", "max_age_hours"? }` |
| `NUXT_SPEEDTEST_SOURCE` | `speedtest-tracker` (default) or `iperf` — how each host's `/api/speedtest/latest` is parsed |

With `iperf`, point the hosts at a self-hosted iperf3 collector (runs `iperf3` against a
public server and serves the latest download/upload over HTTP) instead of a
[speedtest-tracker](https://github.com/linuxserver/docker-speedtest-tracker) instance.

List several entries to compare lines, e.g. a main and a backup connection: the widget and
the e-ink companion then show one compact row per provider. A source that can't be reached
shows a dash while the others keep working. Set the optional `max_age_hours` on an entry to
also show a dash once its latest reading is older than that, so a broken line doesn't keep
displaying its last good result.

</details>

<details>
<summary><strong>🏠 Presence</strong> — Home Assistant</summary>

Requires [Home Assistant](#home-assistant-shared). Configure who's tracked via
`NUXT_HOME_ASSISTANT_PERSON_ENTITIES`.

</details>

<details>
<summary><strong>🌡️ Netatmo</strong> — Home Assistant</summary>

| Variable | Description |
| --- | --- |
| `NUXT_NETATMO_INDOOR_TEMPERATURE_ENTITY` | Indoor temperature sensor |
| `NUXT_NETATMO_INDOOR_CO2_ENTITY` | Indoor CO₂ sensor |
| `NUXT_NETATMO_OUTDOOR_TEMPERATURE_ENTITY` | Outdoor temperature sensor |

</details>

<details>
<summary><strong>🚗 Cars</strong> — Home Assistant</summary>

| Variable | Description |
| --- | --- |
| `NUXT_CARS_JSON` | JSON array of car objects (entity ids per car; empty array if none) |

```jsonc
NUXT_CARS_JSON=[{
  "name":"Car",
  "range_entity":"sensor.car_range",
  "state_of_charge_entity":"sensor.car_battery",
  "charging_active_entity":"binary_sensor.car_charging",
  "charging_power_entity":"sensor.car_charging_power",
  "end_of_charge_entity":"sensor.car_charge_end_time"
}]
```

</details>

<details>
<summary><strong>☀️ Inverter</strong> — Home Assistant</summary>

The widget expects power in **watts**; if your entities report kW, set
`NUXT_INVERTER_POWER_SCALE=1000`.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_INVERTER_PV_POWER_ENTITY` | _(empty)_ | PV production power |
| `NUXT_INVERTER_POWER_CONSUMPTION_ENTITY` | _(empty)_ | House consumption power |
| `NUXT_INVERTER_GRID_CONSUMPTION_ENTITY` | _(empty)_ | Grid import power |
| `NUXT_INVERTER_GRID_FEEDIN_ENTITY` | _(empty)_ | Grid export power |
| `NUXT_INVERTER_BATTERY_STATE_OF_CHARGE_ENTITY` | _(empty)_ | Battery charge % |
| `NUXT_INVERTER_BATTERY_POWER_ENTITY` | _(empty)_ | Signed battery power (`+` charging / `-` discharging) |
| `NUXT_INVERTER_INVERT_BATTERY_POWER` | `false` | Set `true` if your entity uses the opposite sign |
| `NUXT_INVERTER_POWER_SCALE` | `1` | Multiplier to watts (`1000` for kW sources) |

</details>

<details>
<summary><strong>🔥 Heizung (heat pump)</strong> — Home Assistant</summary>

Defaults match the `stiebel_eltron_isg` integration's entity ids; override if
yours differ (e.g. HK2 instead of HK1). State is *cooling* if cooling, else
*heating* if heating, else *idle*.

| Variable | Description |
| --- | --- |
| `NUXT_HEIZUNG_IS_HEATING_ENTITY` | Binary sensor, currently heating |
| `NUXT_HEIZUNG_IS_COOLING_ENTITY` | Binary sensor, currently cooling |
| `NUXT_HEIZUNG_OUTDOOR_ENTITY` | Outdoor temperature |
| `NUXT_HEIZUNG_FLOW_TEMPERATURE_ENTITY` | Vorlauf (water flowing to the floor) temperature |

</details>

<details>
<summary><strong>📈 eo-guide</strong> — AppFigures</summary>

Shows active yearly/monthly subscriptions (paying and in trial), the net subscriber change over the
last 7 days, and the overall app store rating.

| Variable | Description |
| --- | --- |
| `NUXT_EOGUIDE_CLIENT_KEY` | 🔒 AppFigures client key |
| `NUXT_EOGUIDE_USERNAME` | 🔒 AppFigures username |
| `NUXT_EOGUIDE_PASSWORD` | 🔒 AppFigures password |

</details>

### Overlay reference

Overlays render over the background, outside the grid, only while relevant. Corner
positions accept `top-left`, `top-right`, `bottom-left`, `bottom-right`.

<details>
<summary><strong>🎵 Sonos now-playing</strong></summary>

Reads Home Assistant `media_player.*` entities; the first one in the `playing`
state is shown. The TV/HDMI eARC input shows a TV icon instead of album art.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_SONOS_MEDIA_PLAYERS` | _(empty)_ | Comma-separated `media_player.*` ids |
| `NUXT_PUBLIC_SONOS_OVERLAY_ENABLED` | `true` | Enable the overlay |

</details>

<details>
<summary><strong>🔔 Doorbell</strong></summary>

Shows a live camera feed when the doorbell is pressed (e.g. a UniFi Protect
doorbell exposed through Home Assistant). The feed plays over WebRTC via Home
Assistant's built-in go2rtc (full frame rate); if that fails it falls back to
HA's MJPEG proxy (~2 fps). WebRTC media flows directly between HA and the
kiosk browser, so the kiosk must be able to reach HA on the LAN.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_PUBLIC_DOORBELL_ENABLED` | `false` | Enable the overlay |
| `NUXT_DOORBELL_EVENT_ENTITY` | _(empty)_ | Doorbell-press entity (`event.*`; state becomes a fresh timestamp on each ring) |
| `NUXT_DOORBELL_CAMERA_ENTITY` | _(empty)_ | Camera entity for the live stream |
| `NUXT_PUBLIC_DOORBELL_POLL_MS` | `1500` | How often to poll for a fresh press |
| `NUXT_PUBLIC_DOORBELL_OVERLAY_SECONDS` | `60` | How long the overlay stays up |

</details>

<details>
<summary><strong>⚠️ Warnings</strong></summary>

A list at the bottom of the left column, one line per active home warning. It
is part of the page layout, so it never covers a widget, and it takes no space
while nothing is wrong; the more warnings, the less room the widgets above get
(the calendar drops whole events to fit). Sources:

- **Low batteries** — Home Assistant entities with `device_class: battery` at or
  below `NUXT_BATTERY_THRESHOLD` (excludes `binary_sensor.*` and
  unknown/unavailable states), sorted lowest-first and named by room and
  device (e.g. "Hallway Door lock"). Color-coded 🔴 red below
  10 %, 🟡 yellow below 25 %.
- **Problem sensors** — every `binary_sensor` with `device_class: problem` that is
  `on`. This is Home Assistant's standard "something's wrong" signal, so many
  devices surface here with no configuration (a water softener's low-salt warning,
  for example). Sensors carrying an `errors` attribute show the newest active
  message; an `error`-type entry is drawn 🔴 red.
- **Watchlist** — enum/state sensors you list in `NUXT_WARNINGS_WATCHLIST_JSON`.
  Each reports a warning whenever its state isn't one of its `okStates` (e.g. a
  robot vacuum error sensor where `none` means healthy).
- **Humidity** — every `device_class: humidity` sensor above
  `NUXT_HUMIDITY_THRESHOLD` (default 60 %), shown by the **room** (Home Assistant
  area) it sits in rather than the device name. New sensors appear automatically;
  list ids in `NUXT_HUMIDITY_EXCLUDE` to skip ones you don't want (outdoor or
  heating-loop sensors). If a room has a fan or dehumidifier on a switch, map
  its humidity sensor to that entity in `NUXT_HUMIDITY_FANS_JSON` and the row
  reads "71% (Lüfter läuft)" while it is on.
- **Maintenance** — configured consumable "time left" sensors (hours) at or below
  `NUXT_MAINTENANCE_THRESHOLD` (default 1 h), e.g. a robot vacuum's filter, brushes,
  sensors, and dock strainer. Each shows a fixed action label ("Reinigen" /
  "Wechseln") rather than the raw hours. List entries in `NUXT_WARNINGS_MAINTENANCE_JSON`.

Nothing is device-specific: a deployment without a given device simply never has
that sensor, so it never shows. The exclude / labels / watchlist vars below ship
with built-in defaults for the reference install (see
`server/api/warnings.get.ts`); **leaving them unset keeps those defaults** — an
empty value never wipes them. Set a non-empty value to override, or an explicit
`[]` / `{}` to clear.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_BATTERY_THRESHOLD` | `25` | Include batteries at/below this percentage |
| `NUXT_WARNINGS_BATTERY_EXCLUDE` | _(built-in)_ | Comma-separated battery `entity_id`s to skip (e.g. a home-storage battery's SOC sensors) |
| `NUXT_WARNINGS_PROBLEM_EXCLUDE` | _(built-in)_ | Comma-separated `binary_sensor.*` ids to suppress from the problem provider |
| `NUXT_WARNINGS_LABELS_JSON` | _(built-in)_ | JSON map of `entity_id` → friendly name for problem sensors |
| `NUXT_WARNINGS_WATCHLIST_JSON` | _(built-in)_ | JSON array of `{ entity_id, label, okStates, messages? }` to watch |
| `NUXT_HUMIDITY_THRESHOLD` | `60` | Warn on humidity sensors above this percentage |
| `NUXT_HUMIDITY_EXCLUDE` | _(built-in)_ | Comma-separated humidity `entity_id`s to skip (default: the outdoor sensor and a heat-pump loop sensor that shares a room with a real sensor) |
| `NUXT_HUMIDITY_FANS_JSON` | _(none)_ | Optional JSON map of humidity `entity_id` → fan/switch `entity_id`; the row gets a "(Lüfter läuft)" note while that entity is `on` |
| `NUXT_MAINTENANCE_THRESHOLD` | `1` | Warn on consumable `*_time_left` sensors at/below this many hours |
| `NUXT_WARNINGS_MAINTENANCE_JSON` | _(built-in)_ | JSON array of `{ entity_id, label, detail? }` consumables to watch |
| `NUXT_PUBLIC_WARNINGS_OVERLAY_ENABLED` | `true` | Enable the warnings list |

Watchlist entry shape: `entity_id` (required), `label` (shown name), `okStates`
(array of healthy states), and optional `messages` (map of state → display text,
otherwise the raw state is humanized).

</details>

### Photo background

A rotating background slideshow from a shared album.

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_ALBUM_PROVIDER` | `immich` | `immich` or `icloud` |
| `NUXT_ICLOUD_ALBUM_ID` | _(empty)_ | iCloud shared-album id (provider `icloud`) |
| `NUXT_IMMICH_URL` | _(empty)_ | Immich server URL |
| `NUXT_IMMICH_API_KEY` | _(empty)_ | 🔒 Immich API key |
| `NUXT_IMMICH_SHARE_KEY` | _(empty)_ | Immich shared-link key |
| `NUXT_IMMICH_ALBUM_NAME` | _(empty)_ | Immich album name |
| `NUXT_IMMICH_C` | _(empty)_ | 🔒 Immich shared-link password (if set) |
| `NUXT_PUBLIC_PHOTO_INTERVAL_SECONDS` | `300` | Seconds each photo stays up; a thin line at the bottom edge shows progress to the next one |

---

## 🧪 Mock mode

Set `NUXT_PUBLIC_USE_MOCK_DATA=true` to serve built-in mock payloads from
`server/mocks/` for every endpoint — no external services or secrets required.
Ideal for local development and previewing layout/overlays.

> [!NOTE]
> Each new data source should ship a matching mock so this mode keeps working.

---

## 🗂️ Project structure

```
app.vue                 # arranges widgets into regions, mounts overlays + photo background
components/
  widgets/              # one component per grid widget
  *Overlay.vue          # Doorbell overlay, Sonos / Warnings status cards
composables/            # client-side data polling helpers
server/
  api/                  # one Nitro route per data source (cached, same-origin)
    eink/               # /api/eink/screen.bin + /api/eink/screen.png (see below)
  mocks/                # mock payloads served when NUXT_PUBLIC_USE_MOCK_DATA=true
  utils/                # Home Assistant REST helpers, caching, config parsing
    eink/               # layout + rendering for the e-ink companion (screen.bin/screen.png)
  assets/fonts/         # fonts used by the e-ink renderer
nuxt.config.ts          # runtimeConfig — the full list of settings & defaults
.env.example            # copy to .env; documents every variable
eink-display/           # PlatformIO firmware for the e-ink companion — see eink-display/README.md
```

---

## 🪶 E-ink companion

A companion ESP8266 + Waveshare 7.5" e-Paper display mirrors clock, today's weather, calendar, solar inverter, who's home, internet speed, heat-pump status, and Netatmo temperatures in black and white on a second, always-on screen — plus a warnings box that appears only when something needs attention (low battery, device problem, …). Each data section auto-hides when its source isn't configured, so the panel adapts to any setup. Emoji in calendar entries render as monochrome [Noto Emoji](https://fonts.google.com/noto/specimen/Noto+Emoji) glyphs. The display is rendered server-side and served as a 1-bit image frame:

<div align="center">
  <img src="./docs/eink-companion.png" alt="E-ink companion screenshot" width="520">
  <br>
  <sub>The 800×480 1-bit frame (mock mode) — clock and today's weather up top, calendar on the left, the data column on the right.</sub>
</div>

| Endpoint | Purpose |
| --- | --- |
| `/api/eink/screen.bin` | Raw 48,000-byte 1-bit frame (800×480) for the e-ink companion's ESP8266 |
| `/api/eink/screen.png` | Same frame as PNG, for browser preview |

### Flashing the ESP

The firmware just downloads `screen.bin` every minute and streams it to the panel — all layout is server-side, so you rarely re-flash.

1. Install [PlatformIO](https://platformio.org) (`brew install platformio`, or the VS Code extension).
2. In `eink-display/`, copy `src/config.example.h` to `src/config.h` and fill in your WiFi credentials and the dashboard's base URL — plain HTTP on your LAN, e.g. `http://<host>:8201` (the ESP8266 can't do HTTPS, and only 2.4 GHz Wi-Fi).
3. Connect the board via micro-USB (older revisions may need the CH340/CP210x USB-serial driver on macOS).
4. Build and flash: `pio run -t upload` (add `--upload-port /dev/cu.usbserial-XXXX` if several ports show up).
5. Watch it boot: `pio device monitor` — you should see WiFi connect, then `frame 1 drawn (full refresh)`.

See [`eink-display/README.md`](./eink-display/README.md) for the hardware wiring and troubleshooting.
