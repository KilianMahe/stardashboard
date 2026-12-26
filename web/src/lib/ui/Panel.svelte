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
    /* The style's look (lib/styles): cut corners with their two diagonal lines, a texture over the
       color, the frame's shadow. With the classic style: no cut, no texture. */
    background:
      linear-gradient(135deg, transparent calc(50% - 0.8px), var(--sd-line) 50%, transparent calc(50% + 0.8px)) 0 0 / var(--sd-cut, 0px) var(--sd-cut, 0px) no-repeat,
      linear-gradient(135deg, transparent calc(50% - 0.8px), var(--sd-line) 50%, transparent calc(50% + 0.8px)) 100% 100% / var(--sd-cut, 0px) var(--sd-cut, 0px) no-repeat,
      var(--sd-panel-texture, none),
      linear-gradient(180deg, var(--sd-panel-top), var(--sd-panel-bottom));
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius);
    box-shadow: var(--sd-panel-shadow, inset 0 1px 0 rgb(120 180 255 / 6%));
    clip-path: var(--sd-cut-clip, none);
  }

  /* No frame: transparent, the text and drawings keep a light dark outline on a bright scene. */
  .panel[data-bare='true'] {
    background: none;
    border-color: transparent;
    box-shadow: none;
    clip-path: none;
    /* The values take it too, in place of the style's glow. */
    --sd-value-glow:
      -1px 0 0 rgb(0 0 0 / 75%),
      1px 0 0 rgb(0 0 0 / 75%),
      0 -1px 0 rgb(0 0 0 / 75%),
      0 1px 0 rgb(0 0 0 / 75%),
      0 0 4px rgb(0 0 0 / 90%);
    text-shadow: var(--sd-value-glow);
  }

  .panel[data-bare='true'] :global(svg),
  .panel[data-bare='true'] :global(.track),
  .panel[data-bare='true'] :global(.fill) {
    filter: drop-shadow(0 0 1px rgb(0 0 0 / 90%)) drop-shadow(0 0 3px rgb(0 0 0 / 60%));
  }

  /* The title line: on the panel, or on a band (hatched, in reverse video…) set by the style. */
  header {
    --tone: var(--sd-accent);
    display: flex;
    align-items: center;
    gap: 8px;
    padding: var(--sd-head-pad, 8px 12px 0);
    background: var(--sd-head-band, none);
    clip-path: var(--sd-head-clip, none);
  }

  /* Without a band, the panel's padding keeps the room above the title. */
  .panel[data-bare='true'] header {
    background: none;
  }

  .mark {
    flex: none;
    width: var(--sd-head-mark, 3px);
    height: 12px;
    border-radius: 1px;
    background: var(--sd-head-ink, var(--tone));
  }

  .icon {
    display: flex;
    color: var(--sd-head-ink, var(--tone));
  }

  [data-tone='ok'] header {
    --tone: var(--sd-ok);
  }

  [data-tone='warn'] header {
    --tone: var(--sd-warn);
  }

  [data-tone='danger'] header {
    --tone: var(--sd-danger);
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: calc(13px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.12em * var(--sd-tracking, 1));
    text-transform: uppercase;
    color: var(--sd-head-ink, var(--sd-label));
  }

  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 10px 12px;
  }
</style>
