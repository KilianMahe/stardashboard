<script lang="ts">
  import { sampleFields } from '../editor/sample'
  import { locale, t } from '../i18n/index.svelte'
  import { STYLES, styleCss } from '../styles'
  import BarGauge from '../widgets/BarGauge.svelte'
  import Readout from '../widgets/Readout.svelte'
  import RingGauge from '../widgets/RingGauge.svelte'
  import Panel from './Panel.svelte'

  /**
   * The styles, each with a small preview drawn in it (example values, one of them in alert): the
   * player picks one. `inherit`: a first choice that keeps the style of the whole app.
   */
  interface Props {
    /** The chosen style's id; `undefined`: the first choice (`inherit`, else the default style). */
    value: string | undefined
    onchange: (id: string | undefined) => void
    /** The label of a first choice "as the app" (with the app's style); none when left out. */
    inherit?: string
    /** Name of the radio group (several pickers on a page). */
    name?: string
    /** Draws the previews in the overlay's lighter version. */
    overlay?: boolean
    disabled?: boolean
  }

  let { value, onchange, inherit, name = 'style', overlay = false, disabled = false }: Props = $props()

  // Example values: a gauge part full, the quantum fuel low (in alert, with its sign in the styles
  // that have one).
  const fields = { ...sampleFields(), qt_fuel: { value: { current: 12, max: 100 }, text: '' } }
  const chosen = $derived(value ?? (inherit === undefined ? STYLES[0].id : undefined))
</script>

<div class="picker" role="radiogroup" aria-label={t('styles.label')} data-testid="style-picker">
  {#if inherit !== undefined}
    <label class="choice inherit" data-style="">
      <input type="radio" {name} checked={chosen === undefined} {disabled} onchange={() => onchange(undefined)} />
      <span class="name">{inherit}</span>
    </label>
  {/if}
  {#each STYLES as style (style.id)}
    <label class="choice" data-style={style.id}>
      <input type="radio" {name} checked={chosen === style.id} {disabled} onchange={() => onchange(style.id)} />
      <span class="name">{style.name[locale.lang]}</span>
      <span class="description">{style.description[locale.lang]}</span>
      <!-- The preview: real widgets in that style, with example values. -->
      <div class="preview sd-styled" style={styleCss(style, overlay)} aria-hidden="true" inert>
        <Panel title={t('styles.preview')} icon="gauge">
          <div class="widgets">
            <div class="bars">
              <BarGauge {fields} field="shields" />
              <BarGauge {fields} field="qt_fuel" low={{ warning: 20 }} />
            </div>
            <RingGauge {fields} field="hull" size={64} />
            <Readout {fields} field="health" size="sm" />
          </div>
        </Panel>
      </div>
    </label>
  {/each}
</div>

<style>
  .picker {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 10px;
  }

  .choice {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 4px 8px;
    padding: 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    cursor: pointer;
  }

  .choice:has(input:checked) {
    border-color: var(--sd-accent);
    background: color-mix(in srgb, var(--sd-accent) 8%, transparent);
  }

  .choice.inherit {
    align-self: start;
  }

  .name {
    font-weight: 600;
  }

  .description {
    grid-column: 1 / -1;
    font-size: 13px;
    color: var(--sd-dim);
  }

  .preview {
    grid-column: 1 / -1;
    display: flex;
    /* Grows with the wider fonts of a style rather than letting the value spill out. */
    min-height: 150px;
    padding: 8px;
    background: var(--sd-bg);
    pointer-events: none;
  }

  .preview > :global(.panel) {
    flex: 1;
  }

  .widgets {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-rows: auto auto;
    gap: 6px 12px;
    align-items: center;
  }

  .bars {
    display: flex;
    flex-direction: column;
    gap: 8px;
    grid-row: 1 / span 2;
  }
</style>
