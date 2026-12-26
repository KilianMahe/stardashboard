<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { ChangeWatch } from './lib/assistant'
  import { connection, context, overlay } from './lib/banner'
  import { BridgeClient } from './lib/bridge.svelte'
  import { Route } from './lib/route.svelte'
  import { screenFor } from './lib/screens/activation'
  import { HttpBackend, LocalBackend, ScreenLibrary, adoptLocalScreens } from './lib/screens/library.svelte'
  import ScreenView from './lib/screens/ScreenView.svelte'
  import { ViewChoice } from './lib/views.svelte'
  import Overlay from './lib/ui/Overlay.svelte'
  import Toasts from './lib/ui/Toasts.svelte'
  import PassphrasePrompt from './lib/ui/PassphrasePrompt.svelte'
  import TopBar from './lib/ui/TopBar.svelte'
  import SessionDialog from './lib/ui/SessionDialog.svelte'
  import { sessionGroups, sessionStrip, type SessionDisplay } from './lib/session'
  import { journal } from './lib/journal.svelte'
  import { newBuildServed, runningScript } from './lib/update'
  import ViewTabs from './lib/ui/ViewTabs.svelte'
  import DebugPage from './pages/DebugPage.svelte'
  import WidgetsPage from './pages/WidgetsPage.svelte'
  import ShipSamplesPage from './pages/ShipSamplesPage.svelte'
  import EditorPage from './pages/EditorPage.svelte'
  import SettingsPage from './pages/SettingsPage.svelte'
  import StatsPage from './pages/StatsPage.svelte'
  import OverlayPage from './pages/OverlayPage.svelte'
  import OverlayEditorPage from './pages/OverlayEditorPage.svelte'
  import { loadSettings, type Settings } from './lib/settings'
  import { STATS_HEIGHT, fitZoom, fitZoomTo } from './lib/zoom'
  import { intlTag, locale, setLanguage, t } from './lib/i18n/index.svelte'
  import { LOCAL_TIME, localTimeField } from './lib/catalog'
  import { currentViewport } from './lib/viewport'
  import { MakerHold, appStyle, appearance, applyStyle, ship } from './lib/styles/appearance.svelte'

  const bridge = new BridgeClient()
  bridge.start()
  const route = new Route()
  route.start()
  onDestroy(() => {
    bridge.stop()
    route.stop()
  })

  // The player's screens, kept by the bridge: loaded again each time the bridge comes back.
  const library = new ScreenLibrary(new HttpBackend())
  $effect(() => {
    if (bridge.link !== 'online') return
    void untrack(() =>
      library.load().then(() =>
        library.error ? undefined : adoptLocalScreens(library, new LocalBackend(), () => localStorage.removeItem('stardashboard.screens')),
      ),
    )
  })

  // The configuration assistant changed the screens or a view's screen: read them again (an open
  // editor keeps its draft and offers to reload).
  const assistantWatch = new ChangeWatch(() => {
    void library.load()
    void loadSettings().then((answer) => answer.ok && takeSettings(answer.value))
  })
  assistantWatch.start()
  onDestroy(() => assistantWatch.stop())

  // The screen chosen for each view and the language, from the settings: loaded each time the bridge
  // comes back (until then, the browser's language).
  let chosen = $state<Settings['screens']>({})
  // What the strip and the Session panel show (kept by the bridge), and whether this browser may
  // change it (the PC of the bridge).
  let sessionDisplay = $state<SessionDisplay>({})
  let canChange = $state(false)
  function takeSettings(settings: Settings): void {
    chosen = settings.screens
    sessionDisplay = settings.session ?? {}
    appearance.current = settings.appearance ?? {}
    canChange = settings.canChange
    setLanguage(settings.language)
  }
  $effect(() => {
    if (bridge.link !== 'online') return
    void untrack(() => loadSettings().then((answer) => answer.ok && takeSettings(answer.value)))
  })
  // The style of the whole app (settings): its variables on the page's root, for every page.
  $effect(() => applyStyle(document.documentElement, appStyle()))
  // Changed on the settings page: the bar follows at once.
  $effect(() => {
    const take = (event: Event) => takeSettings((event as CustomEvent<Settings>).detail)
    globalThis.addEventListener('sd-settings', take)
    return () => globalThis.removeEventListener('sd-settings', take)
  })

  // The PC's clock, a field like the others (`sd.local_time`), checked every second.
  $effect(() => {
    const tag = intlTag(locale.lang)
    const tick = () => {
      bridge.setLocal(LOCAL_TIME, localTimeField(new Date(), tag))
      clock = Date.now()
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  })

  const views = new ViewChoice()
  $effect(() => views.observe(bridge.fields['sd.view']?.value))

  // The ship's manufacturer and the detected view, for the style of the manufacturer (ticket 645):
  // steadied, so that a blank for a moment does not change the style.
  let clock = $state(Date.now())
  const makerHold = new MakerHold()
  $effect(() => {
    ship.maker = makerHold.update(bridge.fields['veh_manufacturer']?.value, clock)
    ship.view = bridge.fields['sd.view']?.value
  })

  // A restarted bridge may serve a new interface: load it rather than keep the old one running.
  $effect(() => {
    if (bridge.reconnections === 0) return
    const fetchPage = () => fetch('/', { cache: 'no-store' }).then((r) => r.text())
    void newBuildServed(fetchPage, runningScript()).then((changed) => {
      if (changed) location.reload()
    })
  })
  const screen = $derived(screenFor(library.screens, views.current, chosen))
  const link = $derived(connection(bridge))
  const veil = $derived(overlay(bridge))
  /** No passphrase, or refused by the game: the player types it here. */
  const askPassphrase = $derived(
    bridge.link === 'online' && (bridge.status?.game === 'no_passphrase' || bridge.status?.game === 'unauthenticated'),
  )
  $effect(() => {
    void bridge.seq // every snapshot and delta
    const fields = $state.snapshot(bridge.fields)
    untrack(() => journal.observe(fields))
  })
  let sessionOpen = $state(false)
  let sessionEditing = $state(false)
  // Small windows (tablets): the whole page is drawn smaller so that it lays out as on a window of at
  // least 1280 px wide and, for the dashboard, tall enough for its rows: it then fits without scrolling.
  let viewportWidth = $state(globalThis.innerWidth ?? 1920)
  let viewportHeight = $state(globalThis.innerHeight ?? 1080)
  const zoom = $derived(
    route.page === 'stats'
      ? fitZoomTo(viewportWidth, viewportHeight, STATS_HEIGHT)
      : fitZoom(viewportWidth, viewportHeight, route.page === 'home' ? (screen?.grid.rows ?? 8) : null),
  )
  // The bridge logs the window size once connected, and again a second after the window changes.
  $effect(() => {
    if (bridge.link !== 'online') return
    void viewportWidth
    void viewportHeight
    const timer = setTimeout(() => bridge.reportViewport(currentViewport()), 1000)
    return () => clearTimeout(timer)
  })
  const SEVERITY = { ok: 'normal', info: 'normal', warn: 'warning', danger: 'danger' } as const
  const groups = $derived(
    sessionGroups({ fields: bridge.fields, telemetry: link.label, telemetrySeverity: SEVERITY[link.tone], bridgeVersion: bridge.version, display: sessionDisplay }),
  )
  function onkey(event: KeyboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 's' || event.key === 'S') sessionOpen = !sessionOpen
  }
</script>

<svelte:window onkeydown={onkey} bind:innerWidth={viewportWidth} bind:innerHeight={viewportHeight} />

{#if route.page === 'overlay'}
  <OverlayPage fields={bridge.fields} online={bridge.link === 'online'} game={bridge.status?.game} />
{:else}
<div class="frame" style:zoom={zoom === 1 ? null : zoom} style:--zoom={zoom}>
  <TopBar
    connection={link}
    context={context(bridge)}
    demo={bridge.status?.demo ?? false}
    strip={bridge.link === 'online' ? sessionStrip(bridge.fields, sessionDisplay.strip) : null}
    onsession={() => ((sessionEditing = false), (sessionOpen = true))}
    onsessionedit={canChange ? () => ((sessionEditing = true), (sessionOpen = true)) : undefined}
    page={route.page}
  />
  <Toasts />
  {#if sessionOpen}
    <SessionDialog
      {groups}
      fields={bridge.fields}
      display={sessionDisplay}
      {canChange}
      editing={sessionEditing}
      onsaved={(display) => (sessionDisplay = display)}
      onclose={() => (sessionOpen = false)}
    />
  {/if}
  {#if route.page === 'debug'}
    <main class="page"><DebugPage {bridge} /></main>
  {:else if route.page === 'widgets'}
    <main class="widgets"><WidgetsPage {bridge} /></main>
  {:else if route.page === 'editor'}
    <main class="page">
      {#if library.loaded}<EditorPage {bridge} {library} />{:else}<p class="waiting">{t('app.waiting')}</p>{/if}
    </main>
  {:else if route.page === 'overlayEditor'}
    <main class="page"><OverlayEditorPage {bridge} /></main>
  {:else if route.page === 'settings'}
    <main class="page">
      {#if library.loaded}<SettingsPage {bridge} {library} onsaved={takeSettings} />{:else}<p class="waiting">{t('app.waiting')}</p>{/if}
    </main>
  {:else if route.page === 'stats'}
    <main class="page"><StatsPage /></main>
  {:else if route.page === 'ship'}
    <main class="widgets"><ShipSamplesPage /></main>
  {:else}
    <ViewTabs {views} onawake={(mode, detail) => bridge.reportAwake(mode, detail)} />
    <main class="screen" style:--rows={screen?.grid.rows ?? 8}>
      {#if bridge.link === 'online' && screen}
        <ScreenView {screen} fields={bridge.fields} port={bridge} />
      {:else}
        <p class="waiting">{t('app.waiting')}</p>
      {/if}
      {#if veil}<Overlay overlay={veil} />{/if}
      {#if askPassphrase}<PassphrasePrompt refused={bridge.status?.game === 'unauthenticated'} />{/if}
    </main>
  {/if}
  <footer class="disclaimer">{t('app.disclaimer')}</footer>
</div>
{/if}

<style>
  .frame {
    display: flex;
    flex-direction: column;
    min-height: calc(100vh / var(--zoom, 1));
  }

  .screen {
    position: relative;
    min-height: 0;
    /* The window's height; the zoom (fitZoom) leaves rows of at least ROW_MIN px. */
    height: calc(100vh / var(--zoom, 1) - 132px);
  }

  .waiting {
    display: grid;
    place-items: center;
    height: 100%;
    margin: 0;
    color: var(--sd-dim);
  }

  .widgets {
    min-height: 0;
    height: calc(100vh / var(--zoom, 1) - 90px);
    overflow: auto;
  }

  .page {
    min-height: 0;
    height: calc(100vh / var(--zoom, 1) - 90px);
  }

  .disclaimer {
    padding: 4px;
    font-size: 0.75rem;
    color: var(--sd-muted);
    text-align: center;
  }
</style>
