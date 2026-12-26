<script lang="ts">
  import type { Snippet } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import type { InspectorSection } from './Inspector.svelte'

  /**
   * A widget's settings in a window, opened by its pencil in the editors: a tab for what it shows,
   * how it looks and when it shows, beside a live preview. The changes apply to the editor at once
   * (the preview and the canvas follow); « Annuler » gives back the state from before the window,
   * « Valider » keeps them. Escape cancels too.
   */
  interface Props {
    /** The widget's name, in the title bar. */
    title: string
    /** The settings of one part. */
    settings: Snippet<[InspectorSection]>
    /** The widget as it is now, on live data. */
    preview: Snippet
    onapply: () => void
    oncancel: () => void
    /** Shown with the conditions tab: how many the widget has. */
    conditions?: number
    /** Quick actions on the widget (duplicate, delete…), at the start of the bottom bar. */
    tools?: Snippet
  }

  let { title, settings, preview, onapply, oncancel, conditions = 0, tools }: Props = $props()

  const TABS: [InspectorSection, 'editor.dialog.data' | 'editor.dialog.look' | 'editor.dialog.when'][] = [
    ['data', 'editor.dialog.data'],
    ['look', 'editor.dialog.look'],
    ['when', 'editor.dialog.when'],
  ]
  let tab = $state<InspectorSection>('data')
  let dialog: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (dialog && !dialog.open) dialog.showModal()
  })

  function oncancelEvent(event: Event) {
    event.preventDefault()
    oncancel()
  }

  function onTabKey(event: KeyboardEvent) {
    const i = TABS.findIndex(([id]) => id === tab)
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (by === 0) return
    event.preventDefault()
    tab = TABS[(i + by + TABS.length) % TABS.length]![0]
    dialog?.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.focus()
  }
</script>

<dialog bind:this={dialog} class="widget-dialog" aria-labelledby="widget-dialog-title" data-testid="widget-dialog" oncancel={oncancelEvent}>
  <header>
    <h2 id="widget-dialog-title">{t('editor.dialog.title', { name: title })}</h2>
  </header>
  <div class="tabs" role="tablist" aria-label={t('editor.dialog.tabs')}>
    {#each TABS as [id, label] (id)}
      <button
        type="button"
        role="tab"
        id="widget-tab-{id}"
        data-tab={id}
        aria-selected={tab === id}
        aria-controls="widget-panel"
        tabindex={tab === id ? 0 : -1}
        onclick={() => (tab = id)}
        onkeydown={onTabKey}
      >
        {t(label)}{#if id === 'when' && conditions > 0}<span class="count">{conditions}</span>{/if}
      </button>
    {/each}
  </div>
  <div class="body">
    <figure class="preview" aria-label={t('editor.dialog.preview')}>
      <figcaption>{t('editor.dialog.preview')}</figcaption>
      <div class="frame">{@render preview()}</div>
    </figure>
    <div class="settings" id="widget-panel" role="tabpanel" aria-labelledby="widget-tab-{tab}" data-testid="widget-dialog-{tab}">
      {@render settings(tab)}
    </div>
  </div>
  <footer>
    {#if tools}<div class="tools">{@render tools()}</div>{/if}
    <button type="button" data-testid="widget-dialog-cancel" onclick={oncancel}>{t('editor.cancel')}</button>
    <button type="button" class="primary" data-testid="widget-dialog-apply" onclick={onapply}>{t('editor.dialog.apply')}</button>
  </footer>
</dialog>

<style>
  .widget-dialog {
    /* At its real size, whatever the zoom that fits the page to a small screen. */
    zoom: calc(1 / var(--zoom, 1));
    display: flex;
    flex-direction: column;
    width: min(960px, 96vw);
    max-width: 96vw;
    height: min(720px, 92vh);
    max-height: 92vh;
    padding: 0;
    border: 1px solid var(--sd-accent);
    border-radius: 8px;
    background: var(--sd-bg, #050b14);
    color: var(--sd-fg);
    overflow: hidden;
  }

  .widget-dialog::backdrop {
    background: rgb(0 0 0 / 60%);
  }

  header,
  footer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
  }

  header {
    border-bottom: 1px solid var(--sd-line);
  }

  footer {
    flex-wrap: wrap;
    justify-content: flex-end;
    border-top: 1px solid var(--sd-line);
  }

  footer button {
    min-height: 40px;
  }

  /* Away from « Annuler » and « Valider »: at the other end of the bar. */
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-right: auto;
  }

  .tools :global(button) {
    min-height: 40px;
  }

  .tools :global(.danger) {
    min-width: 96px;
    border-color: var(--sd-danger);
    color: var(--sd-danger);
  }

  h2 {
    margin: 0;
    color: var(--sd-label);
    font-size: 0.95rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .tabs {
    display: flex;
    gap: 4px;
    padding: 8px 14px 0;
  }

  .tabs button[aria-selected='true'] {
    border-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-fg));
    background: color-mix(in srgb, var(--sd-accent) 18%, var(--sd-control, #0a1626));
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  .count {
    display: inline-grid;
    place-items: center;
    min-width: 18px;
    height: 18px;
    margin-left: 6px;
    border-radius: 9px;
    background: var(--sd-accent);
    color: var(--sd-bg, #050b14);
    font-size: 0.7rem;
  }

  .body {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
    gap: 12px;
    min-height: 0;
    padding: 10px 14px;
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    margin: 0;
  }

  figcaption {
    color: var(--sd-dim);
    font-size: 0.72rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .preview .frame {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 160px;
    padding: 10px;
    border: 1px dashed var(--sd-line);
    border-radius: 6px;
    background: var(--sd-bg);
    overflow: hidden;
  }

  .preview .frame > :global(*) {
    flex: 1;
  }

  .settings {
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding-right: 4px;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    padding: 0 16px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-label);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  button.primary {
    border-color: var(--sd-accent);
    color: var(--sd-fg);
    background: color-mix(in srgb, var(--sd-accent) 18%, var(--sd-control, #0a1626));
  }

  @media (max-width: 720px), (max-height: 520px) {
    .body {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(120px, 30%) minmax(0, 1fr);
    }

    .preview .frame {
      min-height: 100px;
    }
  }
</style>
