<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { connection, context, overlay } from './lib/banner'
  import { BridgeClient } from './lib/bridge.svelte'
  import { Route } from './lib/route.svelte'
  import { screenFor } from './lib/screens/activation'
  import { DEFAULT_SCREENS } from './lib/screens/defaults'
  import ScreenView from './lib/screens/ScreenView.svelte'
  import { ViewChoice } from './lib/views.svelte'
  import Overlay from './lib/ui/Overlay.svelte'
  import TopBar from './lib/ui/TopBar.svelte'
  import SessionDialog from './lib/ui/SessionDialog.svelte'
  import { sessionGroups, sessionStrip } from './lib/session'
  import { journal } from './lib/journal.svelte'
  import { newBuildServed, runningScript } from './lib/update'
  import ViewTabs from './lib/ui/ViewTabs.svelte'
  import DebugPage from './pages/DebugPage.svelte'
  import WidgetsPage from './pages/WidgetsPage.svelte'
  import ShipSamplesPage from './pages/ShipSamplesPage.svelte'

  const bridge = new BridgeClient()
  bridge.start()
  const route = new Route()
  route.start()
  onDestroy(() => {
    bridge.stop()
    route.stop()
  })

  const views = new ViewChoice()
  $effect(() => views.observe(bridge.fields['sd.view']?.value))

  // A restarted bridge may serve a new interface: load it rather than keep the old one running.
  $effect(() => {
    if (bridge.reconnections === 0) return
    const fetchPage = () => fetch('/', { cache: 'no-store' }).then((r) => r.text())
    void newBuildServed(fetchPage, runningScript()).then((changed) => {
      if (changed) location.reload()
    })
  })
  const screen = $derived(screenFor(DEFAULT_SCREENS, views.current))
  const link = $derived(connection(bridge))
  const veil = $derived(overlay(bridge))
  $effect(() => {
    void bridge.seq // every snapshot and delta
    const fields = $state.snapshot(bridge.fields)
    untrack(() => journal.observe(fields))
  })
  let sessionOpen = $state(false)
  const SEVERITY = { ok: 'normal', info: 'normal', warn: 'warning', danger: 'danger' } as const
  const groups = $derived(
    sessionGroups({ fields: bridge.fields, telemetry: link.label, telemetrySeverity: SEVERITY[link.tone], bridgeVersion: bridge.version }),
  )
  function onkey(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 's' || event.key === 'S') sessionOpen = !sessionOpen
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="frame">
  <TopBar
    connection={link}
    context={context(bridge)}
    demo={bridge.status?.demo ?? false}
    strip={bridge.link === 'online' ? sessionStrip(bridge.fields) : []}
    onsession={() => (sessionOpen = true)}
  />
  {#if sessionOpen}<SessionDialog {groups} fields={bridge.fields} onclose={() => (sessionOpen = false)} />{/if}
  {#if route.page === 'debug'}
    <main class="page"><DebugPage {bridge} /></main>
  {:else if route.page === 'widgets'}
    <main class="widgets"><WidgetsPage {bridge} /></main>
  {:else if route.page === 'ship'}
    <main class="widgets"><ShipSamplesPage /></main>
  {:else}
    <ViewTabs {views} />
    <main class="screen">
      {#if bridge.link === 'online' && screen}
        <ScreenView {screen} fields={bridge.fields} port={bridge} />
      {:else}
        <p class="waiting">En attente du pont local.</p>
      {/if}
      {#if veil}<Overlay overlay={veil} />{/if}
    </main>
  {/if}
  <footer class="disclaimer">
    Projet indépendant et non officiel, non affilié à Cloud Imperium Games ·
    <a href="#/">tableau de bord</a> · <a href="#/debug">champs</a> · <a href="#/dev/widgets">widgets</a>
  </footer>
</div>

<style>
  .frame {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }

  .screen {
    position: relative;
    min-height: 0;
    height: calc(100vh - 132px);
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
    height: calc(100vh - 90px);
    overflow: auto;
  }

  .page {
    min-height: 0;
    height: calc(100vh - 90px);
  }

  .disclaimer {
    padding: 4px;
    font-size: 0.75rem;
    color: var(--sd-muted);
    text-align: center;
  }

  .disclaimer a {
    color: var(--sd-dim);
  }
</style>
