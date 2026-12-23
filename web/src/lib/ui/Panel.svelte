<script lang="ts">
  import type { Snippet } from 'svelte'
  import { panelTitle } from '../widgets/titles'
  import Icon from './Icon.svelte'
  import type { IconName } from './icons'

  /** A titled MFD panel: the frame every widget group sits in. */
  interface Props {
    title: string
    /** Color of the title mark: a CSS color or variable. */
    tone?: 'accent' | 'ok' | 'warn' | 'danger'
    /** Icon before the title. */
    icon?: IconName | null
    /** Content on the right of the title (counter, button). */
    actions?: Snippet
    /** `false`: no title line, the content takes its room (the frame stays). */
    header?: boolean
    /** `true`: no background nor border, only the content (with a light shadow to stay readable). */
    bare?: boolean
    children: Snippet
  }

  let { title, tone = 'accent', icon = null, actions, header = true, bare = false, children }: Props = $props()
  // A title line only when it has something to show: an empty one would take room for nothing.
  const showHeader = $derived(header && (title.trim() !== '' || actions !== undefined))
</script>

<!-- Without its header line, the panel keeps its name for screen readers. -->
<section class="panel" data-tone={tone} data-header={showHeader} data-bare={bare} aria-label={!showHeader && title.trim() !== '' ? title : undefined}>
  {#if showHeader}
  <header>
    {#if icon}<span class="icon"><Icon name={icon} size={15} /></span>{:else}<span class="mark" aria-hidden="true"></span>{/if}
    <h2>{panelTitle(title)}</h2>
    {@render actions?.()}
  </header>
  {/if}
  <div class="body">
    {@render children()}
  </div>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: linear-gradient(180deg, var(--sd-panel-top), var(--sd-panel-bottom));
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius);
    box-shadow: inset 0 1px 0 rgb(120 180 255 / 6%);
  }

  /* No frame: transparent, the text and drawings keep a light dark outline on a bright scene. */
  .panel[data-bare='true'] {
    background: none;
    border-color: transparent;
    box-shadow: none;
    text-shadow:
      -1px 0 0 rgb(0 0 0 / 75%),
      1px 0 0 rgb(0 0 0 / 75%),
      0 -1px 0 rgb(0 0 0 / 75%),
      0 1px 0 rgb(0 0 0 / 75%),
      0 0 4px rgb(0 0 0 / 90%);
  }

  .panel[data-bare='true'] :global(svg),
  .panel[data-bare='true'] :global(.track),
  .panel[data-bare='true'] :global(.fill) {
    filter: drop-shadow(0 0 1px rgb(0 0 0 / 90%)) drop-shadow(0 0 3px rgb(0 0 0 / 60%));
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px 0;
  }

  .mark {
    flex: none;
    width: 3px;
    height: 12px;
    border-radius: 1px;
    background: var(--sd-accent);
  }

  .icon {
    display: flex;
    color: var(--sd-accent);
  }

  [data-tone='ok'] .icon {
    color: var(--sd-ok);
  }

  [data-tone='warn'] .icon {
    color: var(--sd-warn);
  }

  [data-tone='danger'] .icon {
    color: var(--sd-danger);
  }

  [data-tone='ok'] .mark {
    background: var(--sd-ok);
  }

  [data-tone='warn'] .mark {
    background: var(--sd-warn);
  }

  [data-tone='danger'] .mark {
    background: var(--sd-danger);
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--sd-label);
  }

  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 10px 12px;
  }
</style>
