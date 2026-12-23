<script lang="ts">
  import EditButton, { type PencilDrag } from './EditButton.svelte'
  import WhenBadge from './WhenBadge.svelte'
  import type { Fields } from '../protocol'
  import type { Screen } from '../screens/schema'
  import { themeStyle } from '../theme'
  import Panel from '../ui/Panel.svelte'
  import type { ActionPort } from '../widgets/action'
  import WidgetHost from '../screens/WidgetHost.svelte'
  import { t } from '../i18n/index.svelte'
  import { cellDelta, clampBox, moveTo, place, presetLabel } from './model'

  /**
   * The screen being edited, drawn with its real widgets on live data. Widgets do not take clicks
   * here (no game action from the editor): a frame over the whole widget selects it and drags it,
   * its corner resizes it, cell by cell. While moved, the widget follows the pointer pixel by
   * pixel (a CSS transform, no grid change, its data frozen); an outline shows the target cells. Dropped on another widget, the two swap places when they
   * fit; a drop that cannot be done is shown in red and changes nothing.
   */
  interface Props {
    screen: Screen
    fields: Fields
    selected: number | null
    onselect: (index: number | null) => void
    /** The screen after a move or a resize. */
    onedit: (screen: Screen) => void
    /** Opens the settings window of a widget (its pencil). */
    onopen?: (index: number) => void
  }

  interface Box {
    x: number
    y: number
    w: number
    h: number
  }

  let { screen, fields, selected, onselect, onedit, onopen }: Props = $props()

  /** The editor never triggers a game action. */
  const port: ActionPort = {
    canTrigger: () => false,
    trigger: () => Promise.resolve('not_allowed'),
  }

  let grid: HTMLDivElement | undefined = $state()
  let drag: {
    index: number
    mode: 'move' | 'resize'
    x: number
    y: number
    from: Box
    /** The moved widget's cell, shifted with a transform. */
    el: HTMLElement | null
  } | null = null
  /** The pointer offset to draw at the next frame. */
  let offset: { dx: number; dy: number } | null = null
  let frame = 0
  /** Where the dragged widget is: `next` is the screen if dropped there, `null` when refused. */
  let preview = $state<{ index: number; box: Box; next: Screen | null } | null>(null)

  let dragging = $state(false)
  let moving = $state(false)
  /** The widget being moved. */
  let held = $state<number | null>(null)
  /** The data shown while dragging: frozen, so live updates do not redraw the widgets meanwhile. */
  let frozen = $state.raw<Fields | null>(null)
  const shown = $derived(frozen ?? fields)

  const cells = $derived(Array.from({ length: screen.grid.columns * screen.grid.rows }, (_, i) => i))

  function cellSize(): { width: number; height: number } {
    if (!grid) return { width: 1, height: 1 }
    const style = getComputedStyle(grid)
    const px = (value: string) => Number.parseFloat(value) || 0
    const width = grid.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
    const height = grid.clientHeight - px(style.paddingTop) - px(style.paddingBottom)
    return {
      width: (width + px(style.columnGap)) / screen.grid.columns,
      height: (height + px(style.rowGap)) / screen.grid.rows,
    }
  }

  function start(event: PointerEvent, index: number, mode: 'move' | 'resize') {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    onselect(index)
    const { x, y, w, h } = screen.widgets[index]
    const el = mode === 'move' ? (event.currentTarget as HTMLElement).closest<HTMLElement>('.cell') : null
    drag = { index, mode, x: event.clientX, y: event.clientY, from: { x, y, w, h }, el }
    dragging = true
    moving = mode === 'move'
    held = moving ? index : null
    frozen = $state.snapshot(fields) as Fields
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent) {
    if (!drag) return
    if (drag.el) {
      offset = { dx: event.clientX - drag.x, dy: event.clientY - drag.y }
      frame ||= requestAnimationFrame(paint)
    }
    const d = cellDelta(event.clientX - drag.x, event.clientY - drag.y, cellSize())
    const f = drag.from
    const raw = drag.mode === 'move' ? { ...f, x: f.x + d.dx, y: f.y + d.dy } : { ...f, w: f.w + d.dx, h: f.h + d.dy }
    const box = clampBox(screen, raw, drag.mode)
    if (preview && sameBox(preview.box, box)) return
    if (sameBox(box, f)) {
      preview = null
      return
    }
    const next = drag.mode === 'move' ? moveTo(screen, drag.index, box) : place(screen, drag.index, box)
    preview = { index: drag.index, box, next: next === screen ? null : next }
  }

  /** Moves the lifted widget to the pointer: one style write per frame, nothing else redrawn. */
  function paint() {
    frame = 0
    if (drag?.el && offset) drag.el.style.transform = `translate3d(${offset.dx}px, ${offset.dy}px, 0)`
  }

  function end() {
    if (!drag) return
    const p = preview
    cancelAnimationFrame(frame)
    frame = 0
    offset = null
    drag.el?.style.removeProperty('transform')
    drag = null
    dragging = false
    moving = false
    held = null
    frozen = null
    preview = null
    if (p?.next) onedit(p.next)
  }

  /** A drag from the pencil moves the widget; a tap on it opens the window. */
  function pencilDrag(index: number): PencilDrag {
    return {
      down: (event) => start(event, index, 'move'),
      move,
      up: () => {
        const moved = preview?.next != null
        end()
        return moved
      },
    }
  }

  function sameBox(a: Box, b: Box): boolean {
    return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
  }

  function area(box: Box): string {
    return `${box.y + 1} / ${box.x + 1} / span ${box.h} / span ${box.w}`
  }

  /** Where a widget is drawn: the lifted one stays in its cells (it is shifted by a transform). */
  function boxOf(index: number): Box {
    const lifted = held === index
    const { x, y, w, h } = (lifted ? undefined : preview?.next?.widgets[index]) ?? screen.widgets[index]
    return { x, y, w, h }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['canvas', { dragging }]}
  bind:this={grid}
  style="{themeStyle(screen.theme)}; --columns: {screen.grid.columns}; --rows: {screen.grid.rows}"
  onclick={() => onselect(null)}
  data-testid="canvas"
>
  {#each cells as cell (cell)}
    <div class="slot" style:grid-area="{Math.floor(cell / screen.grid.columns) + 1} / {(cell % screen.grid.columns) + 1}"></div>
  {/each}
  {#if preview && !preview.next}
    <div class="target blocked" style:grid-area={area(preview.box)} data-testid="blocked">{t('editor.canvas.occupied')}</div>
  {:else if preview && moving}
    <div class="target" style:grid-area={area(preview.box)} data-testid="target"></div>
  {/if}
  {#each screen.widgets as widget, i (i)}
    <div
      class={["cell", { selected: selected === i, held: held === i }]}
      style:grid-area={area(boxOf(i))}
      data-widget={widget.type}
    >
      <WhenBadge when={widget.when} whenMode={widget.whenMode} type={widget.type} />
      <div class="content" inert>
        {#if widget.title}
          <Panel title={widget.title} tone={widget.tone} icon={widget.icon} header={!widget.hideHeader}>
            <WidgetHost {widget} fields={shown} {port} />
          </Panel>
        {:else}
          <WidgetHost {widget} fields={shown} {port} />
        {/if}
      </div>
      <div
        class="frame"
        role="button"
        tabindex="-1"
        aria-label={t('editor.canvas.move', { name: presetLabel(widget.type) })}
        onpointerdown={(e) => start(e, i, 'move')}
        onpointermove={move}
        onpointerup={end}
        onpointercancel={end}
        onclick={(e) => e.stopPropagation()}
      >
        <span class="tag">{presetLabel(widget.type)}</span>
      </div>
      {#if selected === i && onopen}
        <div class={["pencil", { away: dragging }]}>
          <EditButton name={presetLabel(widget.type)} onopen={() => onopen(i)} drag={pencilDrag(i)} />
        </div>
      {/if}
      {#if selected === i}
        <div
          class="resize"
          role="button"
          tabindex="-1"
          aria-label={t('editor.canvas.resize')}
          onpointerdown={(e) => start(e, i, 'resize')}
          onpointermove={move}
          onpointerup={end}
          onpointercancel={end}
          onclick={(e) => e.stopPropagation()}
        ></div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .canvas {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
    gap: var(--sd-gap);
    height: 100%;
    min-height: 0;
    padding: 12px 14px 14px;
    color: var(--sd-fg);
    background: var(--sd-bg);
    user-select: none;
  }

  .slot {
    border: 1px dashed color-mix(in srgb, var(--sd-line) 70%, transparent);
    border-radius: 4px;
  }

  .cell {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .content > :global(.panel) {
    flex: 1;
  }

  .frame {
    position: absolute;
    inset: 0;
    border: 1px solid transparent;
    border-radius: 6px;
    cursor: move;
    touch-action: none;
  }

  .pencil.away {
    opacity: 0;
  }

  .dragging,
  .dragging .frame {
    cursor: grabbing;
  }

  .held {
    z-index: 3;
    will-change: transform;
    opacity: 0.92;
    filter: drop-shadow(0 8px 18px rgb(0 0 0 / 45%));
  }

  .target {
    z-index: 1;
    border: 2px dashed var(--sd-accent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--sd-accent) 10%, transparent);
    pointer-events: none;
  }

  .target.blocked {
    z-index: 2;
    display: grid;
    place-items: center;
    border: 2px dashed var(--sd-danger);
    border-radius: 6px;
    background: color-mix(in srgb, var(--sd-danger) 14%, transparent);
    color: var(--sd-danger);
    font-size: 0.8rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    pointer-events: none;
  }

  .cell:hover .frame {
    border-color: color-mix(in srgb, var(--sd-accent) 55%, transparent);
  }

  .selected .frame {
    border: 2px solid var(--sd-accent);
    background: color-mix(in srgb, var(--sd-accent) 8%, transparent);
    box-shadow: 0 0 12px color-mix(in srgb, var(--sd-accent) 40%, transparent);
  }

  .tag {
    position: absolute;
    top: 4px;
    right: 6px;
    padding: 1px 6px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--sd-bg) 85%, transparent);
    color: var(--sd-dim);
    font-size: 0.7rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    opacity: 0;
  }

  .cell:hover .tag,
  .selected .tag {
    opacity: 1;
  }

  .resize {
    position: absolute;
    right: -4px;
    bottom: -4px;
    width: 16px;
    height: 16px;
    border: 2px solid var(--sd-bg);
    border-radius: 3px;
    background: var(--sd-accent);
    cursor: nwse-resize;
    touch-action: none;
  }
</style>
