<script lang="ts" module>
  /** Drags that start on the pencil move the widget: on a small widget it covers most of it. */
  export interface PencilDrag {
    down: (event: PointerEvent) => void
    move: (event: PointerEvent) => void
    /** Ends the drag; `true` when the widget moved. */
    up: () => boolean
  }
</script>

<script lang="ts">
  import Pencil from '@lucide/svelte/icons/pencil'
  import { t } from '../i18n/index.svelte'

  /**
   * The pencil on the selected widget of an editor: a tap opens its settings window, a drag moves
   * the widget as from anywhere else on it. Big enough for a finger, and reached with Tab (Enter
   * or Space opens the window).
   */
  let { name, onopen, drag }: { name: string; onopen: () => void; drag?: PencilDrag } = $props()
</script>

<button
  type="button"
  class="edit"
  data-testid="widget-edit"
  aria-label={t('editor.dialog.open', { name })}
  title={t('editor.dialog.open', { name })}
  onpointerdown={(e) => {
    e.stopPropagation()
    if (e.button === 0) drag?.down(e)
  }}
  onpointermove={(e) => drag?.move(e)}
  onpointerup={(e) => {
    e.stopPropagation()
    if (!drag) return
    if (!drag.up()) onopen()
  }}
  onpointercancel={() => drag?.up()}
  onclick={(e) => {
    e.stopPropagation()
    // A pointer opens the window on release (above); a click from the keyboard has no detail.
    if (!drag || e.detail === 0) onopen()
  }}
>
  <Pencil size={18} aria-hidden="true" />
</button>

<style>
  .edit {
    /* A finger's size, whatever the zoom that fits the page to a small screen. */
    zoom: calc(1 / var(--zoom, 1));
    position: absolute;
    top: 6px;
    left: 6px;
    z-index: 4;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 1px solid var(--sd-accent);
    border-radius: 50%;
    background: color-mix(in srgb, var(--sd-accent) 30%, var(--sd-bg, #050b14));
    color: var(--sd-fg);
    cursor: pointer;
    touch-action: none;
    box-shadow: 0 2px 8px rgb(0 0 0 / 45%);
  }

  .edit:hover,
  .edit:focus-visible {
    background: var(--sd-accent);
    color: var(--sd-bg, #050b14);
  }

  .edit:focus-visible {
    outline: 2px solid var(--sd-fg);
    outline-offset: 2px;
  }
</style>
