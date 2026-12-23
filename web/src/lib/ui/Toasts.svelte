<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { dismiss, toasts } from './toast.svelte'

  /**
   * The app's short messages (ticket 511), over the page at the bottom, in the middle: they never
   * push the content nor hide the toolbars' « Enregistrer » and « Annuler » at the top. Read out by
   * screen readers: politely, errors at once.
   */
</script>

<div class="toasts" data-testid="toasts">
  <div class="live" role="status" aria-live="polite">
    {#each toasts.list.filter((x) => x.tone !== 'error') as item (item.id)}
      <p class="toast" data-tone={item.tone} data-testid="toast">
        <span>{item.text}</span>
        {#if item.action}
          <button
            type="button"
            data-testid="toast-action"
            onclick={() => {
              item.action?.run()
              dismiss(item.id)
            }}>{item.action.label}</button
          >
        {/if}
        <button type="button" class="close" aria-label={t('ui.close')} onclick={() => dismiss(item.id)}>×</button>
      </p>
    {/each}
  </div>
  <div class="live" role="alert" aria-live="assertive">
    {#each toasts.list.filter((x) => x.tone === 'error') as item (item.id)}
      <p class="toast" data-tone="error" data-testid="toast">
        <span>{item.text}</span>
        <button type="button" class="close" aria-label={t('ui.close')} onclick={() => dismiss(item.id)}>×</button>
      </p>
    {/each}
  </div>
</div>

<style>
  .toasts {
    position: fixed;
    left: 50%;
    bottom: 28px;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: min(560px, calc(100vw - 24px));
    transform: translateX(-50%);
    /* Clicks pass between the messages to the page. */
    pointer-events: none;
  }

  .live {
    display: contents;
  }

  .toast {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 100%;
    margin: 0;
    padding: 6px 8px 6px 14px;
    border: 1px solid var(--sd-ok);
    border-radius: 6px;
    background: color-mix(in srgb, var(--sd-bg, #050b14) 92%, var(--sd-ok));
    color: var(--sd-fg);
    font-size: 0.85rem;
    box-shadow: 0 4px 16px rgb(0 0 0 / 50%);
    pointer-events: auto;
  }

  .toast[data-tone='info'] {
    border-color: var(--sd-accent);
    background: color-mix(in srgb, var(--sd-bg, #050b14) 92%, var(--sd-accent));
  }

  .toast[data-tone='error'] {
    border-color: var(--sd-danger);
    background: color-mix(in srgb, var(--sd-bg, #050b14) 88%, var(--sd-danger));
  }

  .toast span {
    flex: 1;
    overflow-wrap: anywhere;
  }

  .toast button {
    min-height: 36px;
    padding: 0 12px;
  }

  .close {
    min-width: 36px;
    border: none;
    background: none;
    color: var(--sd-dim);
    font-size: 1.1rem;
    cursor: pointer;
  }
</style>
