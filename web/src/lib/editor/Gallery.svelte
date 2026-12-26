<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { THEMES, fold, themeName, type ThemeId } from '../dataPicker'
  import WidgetHost from '../screens/WidgetHost.svelte'
  import type { Widget } from '../screens/schema'
  import Panel from '../ui/Panel.svelte'
  import type { ActionPort } from '../widgets/action'
  import { modelDescription, modelName, modelSettings, type WidgetModel } from './gallery'

  /**
   * The ready-made widgets, in a window: by theme, with a search, a live preview and a short
   * description. « Ajouter » puts the model in the editor as a normal widget; the window stays open
   * to add more.
   */
  interface Props {
    models: readonly WidgetModel[]
    fields: Fields
    onadd: (model: WidgetModel) => void
    onclose: () => void
  }

  let { models, fields, onadd, onclose }: Props = $props()

  /** The preview never acts on the game. */
  const NO_ACTIONS: ActionPort = { canTrigger: () => false, trigger: () => Promise.resolve('not_allowed') }

  let query = $state('')
  let theme = $state<ThemeId | 'all' | 'alerts'>('all')
  let dialog: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (dialog && !dialog.open) dialog.showModal()
  })

  const themes = $derived(THEMES.filter((id) => models.some((m) => m.theme === id)))
  const shown = $derived(
    models.filter((model) => {
      if (theme === 'alerts' && !model.alert) return false
      if (theme !== 'all' && theme !== 'alerts' && model.theme !== theme) return false
      const words = fold(query).split(/\s+/).filter(Boolean)
      const text = fold([modelName(model), modelDescription(model), themeName(model.theme)].join(' '))
      return words.every((word) => text.includes(word))
    }),
  )

  function widgetOf(model: WidgetModel): Widget {
    // In the preview the widget always shows, like in the editors.
    return { ...modelSettings(model), x: 0, y: 0, w: model.w, h: model.h } as Widget
  }

  function cancel(event: Event) {
    event.preventDefault()
    onclose()
  }
</script>

<dialog bind:this={dialog} class="gallery" aria-labelledby="gallery-title" data-testid="gallery" oncancel={cancel}>
  <header>
    <h2 id="gallery-title">{t('gallery.title')}</h2>
    <input type="search" placeholder={t('gallery.search')} aria-label={t('gallery.search')} bind:value={query} data-testid="gallery-search" />
  </header>
  <div class="themes" role="group" aria-label={t('gallery.title')}>
    <button type="button" aria-pressed={theme === 'all'} onclick={() => (theme = 'all')}>{t('gallery.all')}</button>
    <button type="button" aria-pressed={theme === 'alerts'} onclick={() => (theme = 'alerts')} data-testid="gallery-alerts">{t('gallery.alerts')}</button>
    {#each themes as id (id)}
      <button type="button" aria-pressed={theme === id} onclick={() => (theme = id)}>{themeName(id)}</button>
    {/each}
  </div>
  <ul class="cards">
    {#each shown as model (model.id)}
      {const widget = $derived(widgetOf(model))}
      <li class="card" data-testid="gallery-model" data-model={model.id}>
        <div class="head">
          <strong>{modelName(model)}</strong>
          {#if model.alert}<span class="badge">{t('gallery.alert')}</span>{/if}
        </div>
        <div class="preview" inert>
          {#if widget.title}
            <Panel title={widget.title} tone={widget.tone} header>
              <WidgetHost {widget} {fields} port={NO_ACTIONS} />
            </Panel>
          {:else}
            <WidgetHost {widget} {fields} port={NO_ACTIONS} />
          {/if}
        </div>
        <p>{modelDescription(model)}</p>
        <button type="button" class="primary" data-testid="gallery-add" onclick={() => onadd(model)}>{t('gallery.add')}</button>
      </li>
    {:else}
      <li class="none">{t('gallery.none')}</li>
    {/each}
  </ul>
  <footer>
    <button type="button" data-testid="gallery-close" onclick={onclose}>{t('gallery.close')}</button>
  </footer>
</dialog>

<style>
  .gallery {
    /* At its real size, whatever the zoom that fits the page to a small screen. */
    zoom: calc(1 / var(--zoom, 1));
    display: flex;
    flex-direction: column;
    width: min(1100px, 96vw);
    max-width: 96vw;
    height: min(760px, 92vh);
    max-height: 92vh;
    padding: 0;
    border: 1px solid var(--sd-accent);
    border-radius: 8px;
    background: var(--sd-bg, #050b14);
    color: var(--sd-fg);
    overflow: hidden;
  }

  .gallery::backdrop {
    background: rgb(0 0 0 / 60%);
  }

  header,
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
  }

  header {
    border-bottom: 1px solid var(--sd-line);
  }

  header input {
    flex: 1;
    min-width: 160px;
    min-height: 40px;
    padding: 0 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-fg);
    font: inherit;
    font-size: 0.9rem;
  }

  header input::placeholder {
    color: var(--sd-dim);
  }

  footer {
    justify-content: flex-end;
    border-top: 1px solid var(--sd-line);
  }

  h2 {
    margin: 0;
    color: var(--sd-label);
    font-size: 0.95rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .themes {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 8px 14px;
  }

  .themes button[aria-pressed='true'] {
    border-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-fg));
    background: color-mix(in srgb, var(--sd-accent) 18%, var(--sd-control, #0a1626));
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  /* The same buttons as the widget's settings window. */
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

  .cards {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    grid-auto-rows: min-content;
    gap: 10px;
    min-height: 0;
    margin: 0;
    padding: 4px 14px 12px;
    overflow: auto;
    list-style: none;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 6px;
    clip-path: var(--sd-control-clip, none);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .badge {
    padding: 1px 6px;
    border: 1px solid var(--sd-warn);
    border-radius: 4px;
    color: var(--sd-warn);
    font-size: 0.7rem;
    text-transform: uppercase;
  }

  .preview {
    display: flex;
    flex-direction: column;
    height: 96px;
    overflow: hidden;
  }

  .preview > :global(*) {
    flex: 1;
  }

  .card p {
    flex: 1;
    margin: 0;
    color: var(--sd-dim);
    font-size: 0.8rem;
  }

  .none {
    color: var(--sd-dim);
  }
</style>
