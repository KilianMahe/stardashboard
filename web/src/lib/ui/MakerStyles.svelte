<script lang="ts">
  import { locale, t } from '../i18n/index.svelte'
  import { STYLES } from '../styles'
  import { MAX_MAKERS, sameMaker, type Appearance, type MakerStyle } from '../styles/appearance.svelte'

  /**
   * The style of each manufacturer (ticket 645): off by default, the player's own list (no name is
   * shipped), with the current ship's manufacturer offered to add.
   */
  let {
    value,
    current,
    disabled = false,
    onchange,
  }: { value: Appearance; current: string | undefined; disabled?: boolean; onchange: (value: Appearance) => void } = $props()

  const makers = $derived(value.makers ?? [])
  let name = $state('')
  let style = $state(STYLES[1]?.id ?? STYLES[0]!.id)
  const trimmed = $derived(name.trim())
  const known = $derived(makers.some((entry) => sameMaker(entry.maker, trimmed)))
  const canAdd = $derived(trimmed !== '' && trimmed.length <= 64 && !/[<>]/.test(trimmed) && !known && makers.length < MAX_MAKERS)
  const currentListed = $derived(current !== undefined && makers.some((entry) => sameMaker(entry.maker, current)))

  function save(list: MakerStyle[], byMaker = value.byMaker === true) {
    const { byMaker: _, makers: __, ...rest } = value
    onchange({ ...rest, ...(byMaker ? { byMaker } : {}), ...(list.length > 0 ? { makers: list } : {}) })
  }

  function add(event: SubmitEvent) {
    event.preventDefault()
    if (!canAdd) return
    save([...makers, { maker: trimmed, style }])
    name = ''
  }

  function rename(index: number, text: string) {
    const next = text.trim()
    if (next === '' || next.length > 64 || /[<>]/.test(next) || makers.some((entry, i) => i !== index && sameMaker(entry.maker, next))) return
    save(makers.map((entry, i) => (i === index ? { ...entry, maker: next } : entry)))
  }
</script>

<div class="makers" data-testid="maker-styles">
  <label class="switch">
    <input type="checkbox" {disabled} checked={value.byMaker === true} onchange={(e) => save(makers, e.currentTarget.checked)} data-testid="maker-styles-on" />
    <span>{t('styles.makers.on')}</span>
  </label>
  <p class="hint">{t('styles.makers.hint')}</p>

  {#if makers.length === 0}
    <p class="hint">{t('styles.makers.empty')}</p>
  {:else}
    <ul>
      {#each makers as entry, i (entry.maker)}
        <li data-testid="maker-style">
          <input
            type="text"
            aria-label={t('styles.makers.name')}
            maxlength="64"
            {disabled}
            value={entry.maker}
            onchange={(e) => {
              rename(i, e.currentTarget.value)
              e.currentTarget.value = makers[i]?.maker ?? ''
            }}
          />
          <select
            aria-label={t('styles.makers.style')}
            {disabled}
            value={entry.style}
            onchange={(e) => save(makers.map((m, j) => (j === i ? { ...m, style: e.currentTarget.value } : m)))}
          >
            {#each STYLES as s (s.id)}<option value={s.id}>{s.name[locale.lang]}</option>{/each}
          </select>
          <button type="button" class="remove" {disabled} aria-label={t('styles.makers.remove', { maker: entry.maker })} onclick={() => save(makers.filter((_, j) => j !== i))}>×</button>
        </li>
      {/each}
    </ul>
  {/if}

  <form class="add" onsubmit={add}>
    <input type="text" maxlength="64" placeholder={t('styles.makers.name')} aria-label={t('styles.makers.name')} {disabled} bind:value={name} data-testid="maker-name" />
    <select aria-label={t('styles.makers.style')} {disabled} bind:value={style} data-testid="maker-style-choice">
      {#each STYLES as s (s.id)}<option value={s.id}>{s.name[locale.lang]}</option>{/each}
    </select>
    <button type="submit" disabled={disabled || !canAdd} data-testid="maker-add">{t('styles.makers.add')}</button>
  </form>
  {#if makers.length >= MAX_MAKERS}
    <p class="hint">{t('styles.makers.full', { max: MAX_MAKERS })}</p>
  {/if}
  {#if current !== undefined && !currentListed}
    <p class="current">
      {t('styles.makers.current', { maker: current })}
      <button type="button" {disabled} onclick={() => (name = current)} data-testid="maker-use-current">{t('styles.makers.useCurrent')}</button>
    </p>
  {/if}
</div>

<style>
  .makers {
    display: grid;
    gap: 8px;
  }

  .switch {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li,
  .add {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 10rem) auto;
    gap: 6px;
    align-items: center;
  }

  .remove {
    min-width: 32px;
  }

  .hint {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--sd-dim);
  }

  .current {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin: 0;
    color: var(--sd-dim);
  }
</style>
