<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import type { Fields } from '../lib/protocol'
  import WidgetHost from '../lib/screens/WidgetHost.svelte'
  import Panel from '../lib/ui/Panel.svelte'
  import type { ActionPort } from '../lib/widgets/action'
  import { LiveOverlay, overlayZoom } from '../lib/overlay/live.svelte'
  import { hasBackground } from '../lib/overlay/schema'
  import { InGameGate, gamePhase, overlayContext, visibleItems } from '../lib/overlay/rules'
  import { RuleHold, situation } from '../lib/screens/when'
  import { fade } from 'svelte/transition'
  import { saveOverlay } from '../lib/overlay/api'
  import { percentDelta, placeItem, type Box } from '../lib/overlay/editor'
  import { t } from '../lib/i18n/index.svelte'
  import { findStyle, styleCss } from '../lib/styles'
  import { MakerHold, makerStyle } from '../lib/styles/appearance.svelte'

  /**
   * The in-game overlay: the player's layout of real widgets over a transparent page, read only.
   * In edit mode (the shortcut, through the bridge), the overlay takes the mouse: its widgets move
   * and resize in place, and the layout is saved when the mode ends.
   */
  let { fields, online, game }: { fields: Fields; online: boolean; game: string | undefined } = $props()

  /** Read only: the overlay never triggers a game action. */
  const NO_ACTIONS: ActionPort = {
    canTrigger: () => false,
    trigger: () => Promise.resolve('not_allowed'),
  }
  const live = new LiveOverlay()
  // The widgets of the current context (on foot, pilot…), each with its place in the layout.
  // Never at the game's main menu nor on a loading screen; checked a few times a second, since the
  // state may stay the same for long. In edit mode, every widget shows, to place it anywhere.
  let editing = $state(false)
  const gate = new InGameGate()
  let now = $state(Date.now())
  const clock = setInterval(() => (now = Date.now()), 250)
  onDestroy(() => clearInterval(clock))
  const inGame = $derived(gate.update(gamePhase(fields['sd.game_state']?.value), now))
  const situationNow = $derived(situation(fields))
  const context = $derived(overlayContext(fields['sd.view']?.value, game, { inGame, quantum: situationNow.quantum, atmosphere: situationNow.atmosphere, missile: situationNow.missile }))
  // Conditions on the data: checked out of the edit mode only, steadied around their limits.
  const hold = new RuleHold()
  const items = $derived(editing ? visibleItems(live.layout, { ...context, inGame: true }) : visibleItems(live.layout, context, { fields, hold, at: now }))
  let width = $state(globalThis.innerWidth ?? 1920)
  let height = $state(globalThis.innerHeight ?? 1080)
  const zoom = $derived(overlayZoom(width, height))
  // The layout's own style, else that of the whole app; in its lighter version for the overlay.
  // Its own style, else the ship's manufacturer's (if the player asked), else the app's.
  const makerHold = new MakerHold()
  const maker = $derived(makerHold.update(fields['veh_manufacturer']?.value, now))
  const shownStyle = $derived(findStyle(live.layout.style ?? makerStyle(live.appearance, fields['sd.view']?.value, maker) ?? live.appearance.style))
  const look = $derived(styleCss(shownStyle, true))

  let changed = false
  let message = $state<string | null>(null)
  let drag: { index: number; mode: 'move' | 'resize'; x: number; y: number; from: Box } | null = null

  async function setEditing(on: boolean) {
    if (on === editing) return
    editing = on
    message = null
    if (on || !changed) return
    changed = false
    try {
      await saveOverlay($state.snapshot(live.layout))
      await live.refresh()
    } catch (error) {
      message = String(error)
    }
  }

  const onEdit = (event: Event) => void setEditing((event as CustomEvent<boolean>).detail === true)

  function start(event: PointerEvent, index: number, mode: 'move' | 'resize') {
    if (!editing || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const { x, y, w, h } = live.layout.items[index]
    drag = { index, mode, x: event.clientX, y: event.clientY, from: { x, y, w, h } }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent) {
    if (!drag) return
    const d = percentDelta(event.clientX - drag.x, event.clientY - drag.y, innerWidth, innerHeight)
    const f = drag.from
    const box = drag.mode === 'move' ? { ...f, x: f.x + d.dx, y: f.y + d.dy } : { ...f, w: f.w + d.dx, h: f.h + d.dy }
    live.layout = placeItem(live.layout, drag.index, box, drag.mode)
    changed = true
  }

  function end() {
    drag = null
  }

  // The page itself is transparent: only the panels are drawn over the game.
  onMount(() => {
    document.documentElement.classList.add('overlay-page')
    live.start()
    addEventListener('sd-overlay-edit', onEdit)
  })
  onDestroy(() => {
    document.documentElement.classList.remove('overlay-page')
    live.stop()
    removeEventListener('sd-overlay-edit', onEdit)
  })
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

{#if online}
  <div class={['overlay', 'sd-styled', { editing }]} style={look} data-style={shownStyle.id} data-testid="overlay" data-revision={live.revision} data-view={context.view ?? ''}>
    {#if editing}
      <p class="banner" role="status" data-testid="overlay-editing">{t('overlay.editing')}</p>
    {/if}
    {#if message}<p class="banner error" role="alert">{message}</p>{/if}
    {#each items as item (live.layout.items.indexOf(item))}
      {const index = $derived(live.layout.items.indexOf(item))}
      <div
        class="item"
        data-widget={item.widget.type}
        style:left="{item.x}%"
        style:top="{item.y}%"
        style:width="{item.w}%"
        style:height="{item.h}%"
        style:opacity={item.opacity}
        transition:fade={{ duration: 200 }}
      >
        <div class="zoom" style:zoom={zoom * (item.scale ?? 1)}>
          <Panel title={item.widget.title ?? ''} tone={item.widget.tone} icon={item.widget.icon} header={!item.widget.hideHeader} bare={!hasBackground(live.layout, item)}>
            <WidgetHost widget={item.widget} {fields} port={NO_ACTIONS} />
          </Panel>
        </div>
        {#if editing}
          <div
            class="frame"
            role="button"
            tabindex="-1"
            aria-label={t('overlayEditor.move')}
            onpointerdown={(e) => start(e, index, 'move')}
            onpointermove={move}
            onpointerup={end}
            onpointercancel={end}
          ></div>
          <div
            class="resize"
            role="button"
            tabindex="-1"
            aria-label={t('editor.canvas.resize')}
            onpointerdown={(e) => start(e, index, 'resize')}
            onpointermove={move}
            onpointerup={end}
            onpointercancel={end}
          ></div>
        {/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  :global(html.overlay-page),
  :global(html.overlay-page body) {
    background: transparent !important;
    overflow: hidden;
  }

  .overlay {
    position: fixed;
    inset: 0;
    pointer-events: none;
    color: var(--sd-fg);
    /* Readable over any scene of the game. */
    text-shadow:
      0 0 2px rgb(0 0 0 / 90%),
      0 1px 3px rgb(0 0 0 / 70%);
  }

  .item {
    position: absolute;
    min-height: 0;
  }

  /* Edit mode: the widgets take the mouse, the rest stays transparent to it. */
  .editing {
    background: rgb(0 0 0 / 25%);
  }

  .frame {
    position: absolute;
    inset: 0;
    border: 2px dashed var(--sd-accent);
    border-radius: 4px;
    background: color-mix(in srgb, var(--sd-accent) 8%, transparent);
    cursor: move;
    pointer-events: auto;
    touch-action: none;
  }

  .resize {
    position: absolute;
    right: -6px;
    bottom: -6px;
    width: 16px;
    height: 16px;
    border: 2px solid #000;
    border-radius: 3px;
    background: var(--sd-accent);
    cursor: nwse-resize;
    pointer-events: auto;
    touch-action: none;
  }

  .banner {
    position: absolute;
    top: 2%;
    left: 50%;
    margin: 0;
    padding: 8px 16px;
    border: 1px solid var(--sd-accent);
    border-radius: 6px;
    background: rgb(0 0 0 / 75%);
    font-size: 1rem;
    transform: translateX(-50%);
  }

  .banner.error {
    top: 8%;
    border-color: var(--sd-danger);
    color: var(--sd-danger);
  }

  /* Drawn at the 1920 px size, then zoomed to the screen's (the box keeps its size in %). */
  .zoom {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }

  .zoom > :global(*) {
    flex: 1;
    min-height: 0;
  }
</style>
