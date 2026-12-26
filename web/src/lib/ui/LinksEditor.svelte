<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { MAX_LINKS, validLink, type Link } from '../settings'

  /** The list of links, edited in place: rename, change the address, move, remove, add. */
  let { links = $bindable(), disabled = false }: { links: Link[]; disabled?: boolean } = $props()

  function move(index: number, by: number): void {
    const next = [...links]
    const [link] = next.splice(index, 1)
    next.splice(index + by, 0, link)
    links = next
  }
</script>

<ol class="links" aria-label={t('settings.links')}>
  {#each links as link, index (index)}
    <li data-invalid={!validLink(link)}>
      <input type="text" aria-label={t('ui.links.name', { n: index + 1 })} maxlength="40" bind:value={link.name} {disabled} />
      <input type="url" aria-label={t('ui.links.url', { n: index + 1 })} placeholder="https://" maxlength="300" bind:value={link.url} {disabled} />
      <button type="button" title={t('ui.links.up')} aria-label={t('ui.links.upN', { n: index + 1 })} disabled={disabled || index === 0} onclick={() => move(index, -1)}>↑</button>
      <button
        type="button"
        title={t('ui.links.down')}
        aria-label={t('ui.links.downN', { n: index + 1 })}
        disabled={disabled || index === links.length - 1}
        onclick={() => move(index, 1)}>↓</button
      >
      <button type="button" title={t('ui.links.remove')} aria-label={t('ui.links.removeN', { n: index + 1 })} {disabled} onclick={() => (links = links.filter((_, i) => i !== index))}
        >✕</button
      >
    </li>
  {/each}
</ol>
<button type="button" class="add" disabled={disabled || links.length >= MAX_LINKS} onclick={() => (links = [...links, { name: '', url: 'https://' }])}>
  {t('ui.links.add')}
</button>

<style>
  .links {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto auto auto;
    gap: 6px;
  }

  li[data-invalid='true'] input {
    border-color: var(--sd-danger);
  }

  input {
    min-width: 0;
    padding: 5px 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-bg);
    color: var(--sd-fg);
  }

  button {
    padding: 4px 9px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .add {
    align-self: flex-start;
  }
</style>
